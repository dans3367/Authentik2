import { and, eq, sql } from "drizzle-orm";
import { contactGenders, genderField, type ContactGender } from "@shared/contactGender";
import { contactCustomFields as fields, contactCustomFieldValues as values, tenants } from "@shared/schema";
import type { db } from "../db";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Called after inserting or updating the contact in the same transaction. This
// makes the choice available to birthday cards sent immediately upon creation.
export async function saveContactGender(tx: Transaction, tenantId: string, contactId: string, gender: ContactGender | null) {
  const findField = async () => genderField(await tx.select({ id: fields.id, name: fields.name, label: fields.label })
    .from(fields).where(and(eq(fields.tenantId, tenantId),
      sql`(lower(trim(${fields.name})) = 'gender' or lower(trim(${fields.label})) = 'gender')`))
    .orderBy(fields.sortOrder, fields.createdAt));

  let field = await findField();
  if (!field) {
    if (!gender) return;
    // Two first-time saves for the same business must share one definition.
    await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId)).for("no key update");
    field = await findField();
    if (!field) {
      [field] = await tx.insert(fields).values({
        tenantId, name: "gender", label: "Gender", fieldType: "select", options: JSON.stringify(contactGenders),
      }).returning();
    }
  }
  const target = and(eq(values.tenantId, tenantId), eq(values.contactId, contactId), eq(values.fieldId, field.id));
  if (!gender) {
    await tx.delete(values).where(target);
    return;
  }
  const updated = await tx.update(values).set({ value: gender, updatedAt: new Date() }).where(target).returning({ id: values.id });
  if (!updated.length) {
    await tx.insert(values).values({ tenantId, contactId, fieldId: field.id, value: gender });
  }
}
