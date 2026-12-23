import { z } from "zod";

export const platforms = ["instagram", "facebook", "linkedin", "twitter", "youtube", "tiktok", "pinterest", "threads"] as const;
export type Platform = typeof platforms[number];
export const platformNames: Record<Platform, string> = {
  instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn", twitter: "X",
  youtube: "YouTube", tiktok: "TikTok", pinterest: "Pinterest", threads: "Threads",
};

export function socialIcon(platform: Platform) {
  return `/images/social/${platform}.png`;
}

const platform = z.enum(platforms);
const message = "Enter a complete http:// or https:// URL.";
export const socialUrl = z.string().trim().max(2048).url(message).regex(/^https?:\/\/[^\s/\\?#]+[^\s\\]*$/i, message);
const draftUrl = socialUrl.or(z.literal(""));

// The company stores one optional URL per platform. Each newsletter owns its
// ordered copy and can keep blank fields while the author works on a draft.
export type ProfileLinks = Partial<Record<Platform, string>>;
export const profileLinksSchema = z.record(platform, draftUrl.optional()).transform((values): ProfileLinks =>
  Object.fromEntries(Object.entries(values).filter(([, href]) => !!href)));
export const socialLinksSchema = z.array(z.object({ platform, href: draftUrl })).max(platforms.length)
  .refine(links => new Set(links.map(link => link.platform)).size === links.length, "Duplicate social platform");
export type SocialLink = z.infer<typeof socialLinksSchema>[number];

export function profileLinks(profile?: ProfileLinks | null): SocialLink[] {
  return platforms.flatMap(platform => {
    const href = profile?.[platform];
    return href && socialUrl.safeParse(href).success ? [{ platform, href }] : [];
  });
}
