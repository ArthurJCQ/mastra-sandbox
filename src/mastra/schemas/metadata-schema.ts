import z from 'zod';

export const metadataSchema = z
  .object({
    source: z.string().optional(),
    chunkText: z.string().optional(),
    slug: z.string().optional(),
    contentType: z.string().optional(),
    lang: z.string().optional(),
    date: z.string().optional(),
  })
  .describe('Metadata of a document chunk');
