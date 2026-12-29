export type Provider = "resend" | "ses";
export type DnsRecord = {
  purpose: "Ownership" | "DKIM" | "SPF" | "Return path";
  type: "TXT" | "MX" | "CNAME";
  name: string;
  value: string;
  priority?: number;
  status?: "matched" | "missing" | "different" | "unavailable";
};
export type DomainSetup = {
  domain: string;
  address: string;
  scope: string;
  identity?: string;
  records: DnsRecord[];
  providerStatus?: string;
  checkedAt?: string;
  ready: boolean;
  incoming?: { exchanges: string[]; unresolved: string[]; unavailable: boolean };
};
export type SenderSettings = {
  mode: "default" | "alias" | "domain";
  alias: string | null;
  setup: DomainSetup | null;
  platform: string;
  provider: Provider;
  paused?: boolean;
};
export type DeliveryRoute = { address: string | null; scope: string; tenantName?: string };
export type DeliverySender = DeliveryRoute & { address: string; fromName: string; replyTo: string };

export type Mail = {
  from: string;
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string | string[];
  subject: string;
  html?: string;
  text?: string;
  tags?: { name: string; value: string }[];
  headers?: Record<string, string>;
  attachments?: { filename: string; content: string | Buffer; contentType?: string; contentId?: string }[];
};
export type DeliveryResult =
  | { data: { id: string }; error: null }
  | { data: null; error: { name: string; message: string } };

export interface MailBackend {
  name: Provider;
  scope: string;
  // Called only after the tenant proves domain control, or by the operator.
  inspect(
    domain: string,
    id?: string,
  ): Promise<{
    id: string;
    records: DnsRecord[];
    status: string;
    ready: boolean;
  }>;
  verify?(id: string): Promise<void>;
  ensureTenant?(tenantId: string, domain: string): Promise<string>;
  tenantPaused?(tenantId: string): Promise<boolean>;
  releaseDomain?(tenantId: string, domain: string): Promise<void>;
  send(message: Mail, key?: string, apiKey?: string, tenantName?: string): Promise<DeliveryResult>;
  batch?(messages: Mail[], key: string): Promise<{ id: string; error?: string }[]>;
}
