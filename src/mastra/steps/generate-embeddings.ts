import { createStep } from '@mastra/core/workflows';
import { z } from 'zod';

import { embedDocuments } from '../lib/xenova-embeddings';
import { embeddingOptionsSchema } from '../schemas/embedding-options-schema';

export const generateEmbeddings = createStep({
  id: 'generate-embeddings',
  description: 'Create embeddings from a text content',
  inputSchema: embeddingOptionsSchema.extend({
    textChunks: z
      .array(
        z.object({
          text: z.string(),
          metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
        })
      )
      .describe('List of texts chunks to be embed'),
  }),
  outputSchema: z.object({
    vectors: z.array(z.array(z.number())).describe('Embeddings of the provided documents'),
    dimension: z.number().int().positive().optional().describe('Embedding dimensionality'),
    metadata: z.array(z.record(z.string(), z.any())).describe('documents metadata'),
  }),
  execute: async ({ inputData }) => {
    const {
      textChunks,
      model = 'Xenova/all-MiniLM-L6-v2',
      pooling = 'mean',
      normalize = true,
      quantize,
      precision,
    } = inputData;

    const vectors = await embedDocuments(
      textChunks.map((chunk) => chunk.text),
      {
        model,
        pooling,
        normalize,
        quantize,
        precision,
      }
    );

    const dimension = vectors.length > 0 ? vectors[0].length : undefined;
    const metadata = textChunks.map((chunk) => ({ chunkText: chunk.text, ...chunk.metadata }));

    return { vectors, dimension, metadata };
  },
});
