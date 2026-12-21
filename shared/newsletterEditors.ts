/** The newsletter editors a new newsletter can be created with. */
export const NEWSLETTER_EDITORS = ['v2', 'v1', 'notion'] as const;
export type NewsletterEditorType = (typeof NEWSLETTER_EDITORS)[number];

/** Used for new newsletters when no editor is picked. */
export const DEFAULT_NEWSLETTER_EDITOR: NewsletterEditorType = 'v1';
