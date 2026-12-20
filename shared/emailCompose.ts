import { z } from "zod";

export const composeAddress = z.string().trim().max(254).email().toLowerCase();
export const attachmentBytes = 10 * 1024 * 1024;

export function parseRecipients(input: string, existing: string[] = []) {
  const addresses = new Set(existing.map((email) => email.trim().toLowerCase()));
  const invalid: string[] = [];
  // Keep display names such as "Smith, Ana" <ana@example.org> together.
  const text = input.replace(/(?:^|[,;\s])(?:"[^"\r\n]*"\s*|[^@,;<>\r\n"]{0,200})<([^<>\r\n]+)>/g, " $1 ");
  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const result = composeAddress.safeParse(part);
    if (result.success) addresses.add(result.data);
    else invalid.push(part);
  }
  return { addresses: Array.from(addresses), invalid };
}

export const audienceSchema = z.object({
  list: z.union([z.literal(""), z.literal("all"), z.string().uuid()]),
  to: z.array(composeAddress),
});

export type AudienceSummary = {
  count: number;
  excluded: number;
  newContacts: number;
  excludedManual: string[];
  revision: string;
};

export type ComposeOptions = {
  lists: { id: string; name: string }[];
  templates: { id: string; name: string; subjectLine: string; body: string }[];
  fromName: string;
  fromEmail: string;
  replyTo: string;
};

export const composeMessageSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(/^[^\r\n]+$/),
  content: z.string().max(500000),
  fromEmail: composeAddress,
  replyTo: z.union([composeAddress, z.literal("")]),
  tags: z.array(z.string().trim().min(1).max(100)).max(50),
});

export const submissionSchema = z.discriminatedUnion("mode", [
  composeMessageSchema.extend({ mode: z.literal("test"), testEmail: composeAddress }),
  composeMessageSchema.merge(audienceSchema).extend({
    mode: z.literal("campaign"),
    revision: z.string().min(1),
    addContacts: z.boolean(),
    requestId: z.string().regex(/^[a-zA-Z0-9_-]{21,36}$/),
    scheduledFor: z.string().datetime().optional(),
  }),
]);
