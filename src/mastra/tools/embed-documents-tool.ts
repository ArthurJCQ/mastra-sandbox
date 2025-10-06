import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

import { embedDocuments } from '../lib/xenova-embeddings';
import { embeddingOptionsSchema } from '../schemas/embedding-options-schema';

export const embedDocumentsTool = createTool({
  id: 'embed-documents',
  description:
    'Generate embeddings for a batch of documents using @xenova/transformers with configurable pooling, normalization, and quantization.',
  inputSchema: embeddingOptionsSchema.extend({
    texts: z.array(z.string().min(1)).min(1).describe('List of documents to embed'),
  }),
  outputSchema: z.object({
    vectors: z.array(z.array(z.number())).describe('Embeddings of the provided documents'),
    dimension: z.number().int().positive().optional().describe('Embedding dimensionality'),
  }),
  execute: async ({ context }) => {
    const {
      texts,
      model = 'Xenova/all-MiniLM-L6-v2',
      pooling = 'mean',
      normalize = true,
      quantize,
      precision,
    } = context;

    const vectors = await embedDocuments(texts, {
      model,
      pooling,
      normalize,
      quantize,
      precision,
    });

    const dimension = vectors.length > 0 ? vectors[0].length : undefined;
    return { vectors, dimension };
  },
});
