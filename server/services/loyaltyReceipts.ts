import { and, eq, lt, lte, sql } from "drizzle-orm";
import { bouncedEmails, companies, emailContacts, loyaltyEvents as events, loyaltyMembers, loyaltyPrograms, tenants } from "@shared/schema";
import { accountAppName } from "@shared/taskyEmail";
import { sendAccountEmail } from "../../src/trigger/accountEmail";
import { db } from "../db";

function cardLink(id: string) {
  const origin = process.env.LOYALTY_CARD_ORIGIN || process.env.APP_URL || process.env.BASE_URL;
  if (!origin) return "";
  const url = URL.parse("/rewards/" + id, origin);
  return url?.protocol === "https:" ? "\n\n" + url.href : "";
}

// The event is the durable queue entry. Claim it before delivery so checkout
// and the retry worker cannot send it simultaneously. Retries reuse its ID.
const due = and(eq(events.action, "stamp"), lte(events.receiptDue, sql`now()`));
export async function deliverStampReceipt(id: string) {
  const [event] = await db.update(events).set({
    receiptAttempts: sql`${events.receiptAttempts} + 1`,
    receiptDue: sql`now() + interval '5 minutes'`,
  }).where(and(eq(events.id, id), due)).returning();
  if (!event) return;
  const finish = (receiptStatus: string) => db.update(events).set({ receiptStatus, receiptDue: null })
    .where(and(eq(events.id, id), eq(events.receiptAttempts, event.receiptAttempts)));
  try {
    const [card] = await db.select({
      email: loyaltyMembers.email, language: loyaltyMembers.language, programId: loyaltyPrograms.id,
      business: sql<string>`coalesce(${companies.name}, ${tenants.name})`,
      suppressed: sql<boolean>`exists (select 1 from ${bouncedEmails}
        where ${bouncedEmails.isActive} and lower(trim(${bouncedEmails.email})) = ${loyaltyMembers.email}
          and (${bouncedEmails.bounceType} != 'complaint' or ${bouncedEmails.sourceTenantId} = ${tenants.id}))
        or exists (select 1 from ${emailContacts} where ${emailContacts.tenantId} = ${tenants.id}
          and lower(trim(${emailContacts.email})) = ${loyaltyMembers.email}
          and (${emailContacts.prefTransactional} = false or ${emailContacts.status} in ('bounced', 'suppressed')))`,
    }).from(loyaltyMembers)
      .innerJoin(loyaltyPrograms, eq(loyaltyPrograms.id, loyaltyMembers.programId))
      .innerJoin(tenants, eq(tenants.id, loyaltyPrograms.tenantId))
      .leftJoin(companies, eq(companies.tenantId, tenants.id))
      .where(and(eq(loyaltyMembers.id, event.memberId), eq(tenants.isActive, true), sql`${tenants.deletionScheduledAt} is null`));
    if (!card || card.suppressed) {
      await finish("skipped");
      return;
    }
    const es = card.language === "es";
    const progress = `${event.stampsAfter || event.goal} / ${event.goal}`;
    const name = card.business.replace(/[\r\n]+/g, " ");
    const earned = event.stampsAfter === 0
      ? (es ? " ¡Has ganado un premio!" : " You earned a reward!") : "";
    const text = es
      ? `${name} añadió un sello a tu tarjeta.${earned}\n\n${progress} sellos para «${event.reward}». Premios disponibles al recibir el sello: ${event.rewardsAfter}.\n\nVerifica tu correo para ver tu tarjeta o canjear un premio. Si no reconoces esta visita, contacta con el negocio.`
      : `${name} added one stamp to your card.${earned}\n\n${progress} stamps toward “${event.reward}”. Rewards available after this visit: ${event.rewardsAfter}.\n\nVerify your email to view your card or redeem a reward. If you don’t recognize this visit, contact the business.`;
    await sendAccountEmail("loyalty-stamp/" + id, {
      senderName: accountAppName(), to: card.email, text: text + cardLink(card.programId),
      subject: es ? `Nuevo sello de ${name}` : `New stamp from ${name}`,
      tags: [{ name: "type", value: "loyalty-stamp" }],
    });
    await finish("sent");
  } catch {
    if (event.receiptAttempts >= 5) await finish("failed");
    console.warn("Loyalty stamp receipt delivery failed", { eventId: id, attempt: event.receiptAttempts });
  }
}

export async function retryStampReceipts() {
  const rows = await db.select({ id: events.id }).from(events)
    .where(and(due, lt(events.receiptAttempts, 5))).orderBy(events.receiptDue).limit(20);
  for (const { id } of rows) await deliverStampReceipt(id);
}
