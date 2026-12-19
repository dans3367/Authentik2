import { runs } from "@trigger.dev/sdk/v3";
import { Resend } from "resend";
import type { BirthdayTestStatus } from "../../shared/birthdayTest";

interface TestRun {
  taskIdentifier: string;
  status: string;
  payload?: { metadata?: Record<string, unknown> };
  output?: { success?: boolean; provider?: string; emailId?: string };
}

export async function resolveBirthdayTestStatus(
  run: TestRun,
  tenantId: string,
  userId: string,
  readEvent: (id: string) => Promise<string | undefined>,
): Promise<BirthdayTestStatus | null> {
  const meta = run.payload?.metadata;
  if (run.taskIdentifier !== "send-email" || meta?.test !== true ||
      meta.tenantId !== tenantId || meta.userId !== userId ||
      (meta.type !== "birthday-card-test" && meta.type !== "birthday-promotion-test")) {
    return null;
  }

  switch (run.status) {
    case "DELAYED": case "PENDING_VERSION": case "QUEUED": return "queued";
    case "DEQUEUED": case "EXECUTING": case "WAITING": return "sending";
    case "EXPIRED": return "expired";
    case "COMPLETED": break;
    default: return "failed";
  }

  // The task can complete with success=false if both providers reject the send.
  const output = run.output;
  if (!output?.success || !output.emailId) return "failed";
  if (output.provider !== "resend") return "sent";

  // A send-only API key can confirm acceptance but cannot read delivery events.
  const event = await readEvent(output.emailId).catch(() => undefined);
  switch (event) {
    case "delivered": case "opened": case "clicked": return "delivered";
    case "delivery_delayed": return "delayed";
    case "bounced": return "bounced";
    case "suppressed": return "suppressed";
    case "failed": case "canceled": case "complained": return "failed";
    default: return "sent";
  }
}

export async function getBirthdayTestStatus(runId: string, tenantId: string, userId: string) {
  if (!/^run_[a-zA-Z0-9_-]{1,100}$/.test(runId)) return null;
  const run = await runs.retrieve(runId);
  return resolveBirthdayTestStatus(run, tenantId, userId, async (id) => {
    if (!process.env.RESEND_API_KEY) return;
    const { data } = await new Resend(process.env.RESEND_API_KEY).emails.get(id);
    return data?.last_event;
  });
}
