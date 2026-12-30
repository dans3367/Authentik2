import { generateInternalSignature } from "../../server/middleware/internal-service-auth";

export async function validateScheduledContactEmail(data: {
  tenantId: string; contactId: string; to: string; emailTrackingId?: string; category?: 'birthdays';
}): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  const apiUrl = process.env.API_URL || 'http://localhost:5002';
  const secret = process.env.INTERNAL_SERVICE_SECRET;

  if (!secret) {
    throw new Error("INTERNAL_SERVICE_SECRET not configured; refusing to send scheduled contact email without pre-send validation");
  }

  const body: Record<string, any> = {
    tenantId: data.tenantId,
    contactId: data.contactId,
    recipientEmail: data.to,
    emailTrackingId: data.emailTrackingId || null,
    category: data.category,
  };

  const timestamp = Date.now();
  const signature = generateInternalSignature(body, timestamp, secret);
  const response = await fetch(`${apiUrl}/api/internal/validate-scheduled-contact-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-service': 'trigger.dev',
      'x-internal-timestamp': timestamp.toString(),
      'x-internal-signature': signature,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Internal API error validating scheduled contact email: ${response.status}`);
  }

  const result = await response.json() as { allowed?: boolean; reason?: string };
  return {
    allowed: result.allowed === true,
    reason: result.reason,
  };
}
