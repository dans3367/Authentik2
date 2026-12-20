/** The newsletter editors a tenant can pick as their default in Management > Blog Design. */
export const NEWSLETTER_EDITORS = ['v2', 'v1', 'notion'] as const;
export type NewsletterEditorType = (typeof NEWSLETTER_EDITORS)[number];

/** Used for new newsletters when no (or a retired) editor is set. */
export const DEFAULT_NEWSLETTER_EDITOR: NewsletterEditorType = 'v1';

/**
 * Read a stored editor preference. The Classic (Puck) editor was retired, so
 * tenants whose setting is still 'classic' get the default instead.
 */
export function resolveNewsletterEditor(value: unknown): NewsletterEditorType {
  return NEWSLETTER_EDITORS.includes(value as NewsletterEditorType)
    ? (value as NewsletterEditorType)
    : DEFAULT_NEWSLETTER_EDITOR;
}
