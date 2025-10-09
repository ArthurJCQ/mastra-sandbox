/* =================================
 * Enums
 * =============================== */
export const CONTENT_LANGUAGES = {
  FR: 'fr',
  EN: 'en',
} as const;

export const CONTENT_TYPES = {
  ARTICLE: 'article',
  TUTORIAL: 'tutorial',
} as const;

/* =================================
 * Types
 * =============================== */
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[keyof typeof CONTENT_LANGUAGES];
export type ContentType = (typeof CONTENT_TYPES)[keyof typeof CONTENT_TYPES];
