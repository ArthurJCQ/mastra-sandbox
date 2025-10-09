import { z } from 'zod';

import { CONTENT_LANGUAGES, CONTENT_TYPES } from './constants';

/* =================================
 * Enums
 * =============================== */
export const contentLanguageSchema = z.enum(Object.values(CONTENT_LANGUAGES)).describe('Language of the content');
export const contentTypeSchema = z.enum(Object.values(CONTENT_TYPES)).describe('Type of the content');

/* =================================
 * Generics
 * =============================== */
const isoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{1,2}-\d{1,2}$/, 'Invalid date format, expected YYYY-M-D')
  .transform((raw): string => {
    const [yearString, monthString, dayString] = raw.split('-');
    const year = Number(yearString);
    const month = Number(monthString);
    const day = Number(dayString);

    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      throw new Error('Invalid date components');
    }

    const date = new Date(Date.UTC(year, month - 1, day));
    const isValidDate = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;

    if (!isValidDate) {
      throw new Error('Invalid calendar date');
    }

    return [
      `${String(year).padStart(4, '0')}`,
      `${String(month).padStart(2, '0')}`,
      `${String(day).padStart(2, '0')}`,
    ].join('-');
  });

/* =================================
 * Schemas
 * =============================== */
export const blogContentMetaSchema = z
  .object({
    contentType: contentTypeSchema,
    lang: contentLanguageSchema,
    path: z.string().describe('Internal path to the content resource'),
    url: z.string().describe('Public URL of the content'),
    slug: z.string().describe('Unique slug identifier for the content'),
    date: isoDateStringSchema.describe('Publication date in YYYY-M-D format'),
    step: z
      .object({
        slug: z.string().describe('Slug identifier of the related step'),
        url: z.string().describe('Public URL of the related step'),
      })
      .nullish()
      .describe('Optional metadata about a related step'),
  })
  .describe('Metadata for a blog content');
export type BlogContentMeta = z.infer<typeof blogContentMetaSchema>;

export const blogFrontMatterSchema = blogContentMetaSchema
  .pick({
    contentType: true,
    lang: true,
    slug: true,
  })
  .extend({
    date: z.coerce.date().describe('Publication date in YYYY-MM-DD format'),
    title: z.string().min(1).describe('Title of the content'),
    excerpt: z.string().min(1).describe('Short summary or introduction of the content'),
    categories: z.array(z.string()).optional().describe('List of categories associated with the content'),
    authors: z.array(z.string().min(1)).nonempty().describe('List of authors of the content'),
    cover: z
      .object({
        path: z
          .string()
          .regex(/^\/[^\s]+$/, "Expected absolute path starting with '/'")
          .describe('Path to the cover image file'),
      })
      .nullish()
      .describe('Cover image metadata'),
    steps: z.array(z.string().min(1)).optional().describe('List of step identifiers (only for tutorials)'),
  })
  .superRefine((data, ctx) => {
    if (data.contentType === 'tutorial' && !data.steps) {
      ctx.addIssue({
        path: ['steps'],
        code: 'custom',
        message: "Steps are required when contentType is 'tutorial'",
      });
    }

    if (data.contentType !== 'tutorial' && data.steps) {
      ctx.addIssue({
        path: ['steps'],
        code: 'custom',
        message: "Steps should only be present if contentType is 'tutorial'",
      });
    }
  })
  .describe('Metadata extended for a blog content');

export const blogContentMetaExtendedSchema = blogContentMetaSchema.extend(blogFrontMatterSchema.shape);

/* =================================
 * Types
 * =============================== */
export type ContentLanguage = z.infer<typeof contentLanguageSchema>;
export type ContentType = z.infer<typeof contentTypeSchema>;
export type BlogFrontMatter = z.infer<typeof blogFrontMatterSchema>;
export type BlogContentMetaExtended = z.infer<typeof blogContentMetaExtendedSchema>;
