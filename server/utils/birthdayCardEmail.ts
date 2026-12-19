import { defaultThemeImages, renderCardEmail, type CardEmail } from "@shared/cardEmail";

type BirthdayOptions = Omit<CardEmail, "title" | "message" | "unsubscribeUrl"> & {
  message?: string;
  customThemeData?: unknown;
  unsubscribeToken?: string;
};

type SavedTheme = Partial<CardEmail> & { hideCover?: boolean };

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
    return theme;
  } catch {
    return {};
  }
}

export function renderBirthdayTemplate(template: string, params: BirthdayOptions): string {
  const theme = readTheme(params.customThemeData, template);
  const defaultImage =
    template === "custom"
      ? undefined
      : template === "balloons" || template === "confetti"
        ? defaultThemeImages[template]
        : defaultThemeImages.default;
  const base = (process.env.APP_URL || "http://localhost:5002").replace(/\/$/, "");
  const unsubscribeUrl = params.unsubscribeToken
    ? `${base}/api/email/unsubscribe?token=${encodeURIComponent(params.unsubscribeToken)}&type=customer_engagement`
    : undefined;
  return renderCardEmail({
    ...params,
    title: theme.title || `Happy Birthday${params.recipientName ? ", " + params.recipientName : ""}!`,
    message: theme.message || params.message || "Wishing you a wonderful day!",
    signature: theme.signature,
    imageUrl: theme.hideCover ? null : theme.imageUrl || defaultImage,
    backgroundGradient: theme.backgroundGradient || "purple-haze",
    unsubscribeUrl,
  });
}
