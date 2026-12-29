import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { formatEmailSender } from "../../shared/customerEmailSender";

interface AccountEmail {
  senderName: string;
  to: string;
  subject: string;
  html?: string;
  text: string;
  tags: { name: string; value: string }[];
}

// Account messages always use the platform identity.
export async function sendAccountEmail(runId: string, { senderName, ...message }: AccountEmail) {
  const { data, error } = await sendVerifiedEmail(
    { ...message, from: formatEmailSender(senderName, "noreply@zendwise.com").from },
    `account-email/${runId}`,
  );
  if (error) throw new Error(error.message);
  return data.id;
}
