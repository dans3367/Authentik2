import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { customerEmailSender } from "../../shared/customerEmailSender";

interface AccountEmail {
  senderName: string;
  to: string;
  subject: string;
  html?: string;
  text: string;
  tags: { name: string; value: string }[];
}

// Resend signs for zendwise.com. Retrying through the unaligned SES identity
// would bring back the DMARC warning on account and signup messages.
export async function sendAccountEmail(runId: string, { senderName, ...message }: AccountEmail) {
  const { data, error } = await sendVerifiedEmail(
    { ...message, from: customerEmailSender("account", senderName).from },
    `account-email/${runId}`,
  );
  if (error) throw new Error(`Resend: ${error.message}`);
  return data.id;
}
