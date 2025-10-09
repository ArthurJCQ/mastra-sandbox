import z from 'zod';

import { blogContentMetaExtendedSchema } from '../lib/github/schemas';

export const metadataSchema = blogContentMetaExtendedSchema
  .pick({
    contentType: true,
    lang: true,
    slug: true,
    date: true,
  })
  .extend({
    source: z.string().optional(),
    chunkText: z.string().optional(),
  })
  .describe('Metadata of a document chunk');
