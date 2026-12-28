import { readPlacement, type CoverPlacement } from "@shared/cardCover";
import { birthdayArtwork, birthdaySignature, defaultBirthdayBackground, defaultBirthdayMessage, renderCardEmail, type CardEmail } from "@shared/cardEmail";
import type { EmailContactInfo } from "./emailPlaceholders";

export function birthdayRecipient(contact: EmailContactInfo, fallback?: EmailContactInfo) {
  const clean = (value?: string | null) =>
    typeof value === "string" && !value.includes("@") ? value.trim().replace(/\s+/g, " ") : "";
  const firstName = clean(contact.firstName) || clean(fallback?.firstName);
  const lastName = clean(contact.lastName) || clean(fallback?.lastName);
  return { firstName, lastName, recipientName: [firstName, lastName].filter(Boolean).join(" ") };
}

type BirthdayOptions = Omit<CardEmail, "title" | "message" | "unsubscribeUrl"> & {
  message?: string;
  customThemeData?: unknown;
  unsubscribeToken?: string;
};

type SavedTheme = Partial<CardEmail> & { hideCover?: boolean; placement?: CoverPlacement };

function readTheme(value: unknown, template: string): SavedTheme {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!parsed || typeof parsed !== "object") return {};
    const selected = parsed.themes ? parsed.themes[template] : parsed;
    if (!selected || typeof selected !== "object") return {};
    const theme: SavedTheme = { hideCover: selected.hideCover === true };
    for (const field of ["title", "message", "signature", "imageUrl", "backgroundGradient"] as const) {
      if (typeof selected[field] === "string") theme[field] = selected[field];
    }
    theme.placement = readPlacement(selected.imagePosition, selected.imageScale);
    return theme;
  } catch {
    return {};
  }
}

// Resolve the selected artwork once per send, even for a batch of contacts.
export async function prepareBirthdayTheme(tenantId: string, template: string, value: unknown): Promise<SavedTheme> {
  const theme = readTheme(value, template);
  if (theme.hideCover) return theme;
  theme.imageUrl = birthdayArtwork(template, theme.imageUrl);
  if (theme.imageUrl) {
    const { emailCoverUrl } = await import("../lib/cardEmailImage");
    theme.imageUrl = await emailCoverUrl(theme.imageUrl, tenantId, theme.placement);
    delete theme.placement;
    if (!theme.imageUrl) theme.hideCover = true;
  }
  return theme;
}

export function renderBirthdayTemplate(template: string, params: BirthdayOptions): string {
  const theme = readTheme(params.customThemeData, template);
  const cover = birthdayArtwork(template, theme.imageUrl);
  const base = (process.env.APP_URL || "http://localhost:5002").replace(/\/$/, "");
  const unsubscribeUrl = params.unsubscribeToken
    ? `${base}/api/email/unsubscribe?token=${encodeURIComponent(params.unsubscribeToken)}&type=customer_engagement`
    : undefined;
  return renderCardEmail({
    ...params,
    birthday: true,
    title: theme.title || "Happy Birthday, {{first_name}}!",
    message: theme.message || params.message || defaultBirthdayMessage,
    signature: birthdaySignature(theme.signature, params.brandName || params.senderName),
    imageUrl: theme.hideCover ? null : cover,
    backgroundGradient: theme.backgroundGradient || defaultBirthdayBackground,
    unsubscribeUrl,
  });
}
