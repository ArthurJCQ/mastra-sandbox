import { z } from 'zod';

import { metadataSchema } from './metadata-schema';

export const embeddingsSchema = z
  .array(
    z.object({
      vectors: z.array(z.array(z.number())).describe('Embedding of the provided document'),
      dimension: z.number().int().positive().optional().describe('Embedding dimensionality'),
      metadata: z.array(metadataSchema),
    })
  )
  .describe('An array of embeddings');
