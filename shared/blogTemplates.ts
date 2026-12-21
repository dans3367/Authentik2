/** Stable IDs used by the design editor, saved tenant settings and public pages. */
export const BLOG_TEMPLATES = ["grid", "journal"] as const;
export type BlogTemplate = (typeof BLOG_TEMPLATES)[number];
export const DEFAULT_BLOG_TEMPLATE: BlogTemplate = "grid";

export function isBlogTemplate(value: unknown): value is BlogTemplate {
  return BLOG_TEMPLATES.some((id) => id === value);
}

export function resolveBlogTemplate(value: unknown): BlogTemplate {
  return isBlogTemplate(value) ? value : DEFAULT_BLOG_TEMPLATE;
}
