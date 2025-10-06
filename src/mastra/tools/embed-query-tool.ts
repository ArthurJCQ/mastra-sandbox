import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

import { embedQuery } from '../lib/xenova-embeddings';
import { embeddingOptionsSchema } from '../schemas/embedding-options-schema';

export const embedQueryTool = createTool({
  id: 'embed-query',
  description:
    'Generate a single query embedding using @xenova/transformers with configurable pooling, normalization, and quantization.',
  inputSchema: embeddingOptionsSchema.extend({
    text: z.string().min(1).describe('Query text to embed'),
  }),
  outputSchema: z.object({
    vector: z.array(z.number()).describe('Embedding of the query'),
    dimension: z.number().int().positive().describe('Embedding dimensionality'),
  }),
  execute: async ({ context }) => {
    const {
      text,
      model = 'Xenova/all-MiniLM-L6-v2',
      pooling = 'mean',
      normalize = true,
      quantize,
      precision,
    } = context;

    const vector = await embedQuery(text, {
      model,
      pooling,
      normalize,
      quantize,
      precision,
    });

    return { vector, dimension: vector.length };
  },
});
