import { createStep } from '@mastra/core/workflows';
import { z } from 'zod';

import { embedDocuments } from '../lib/xenova-embeddings';
import { chunkSchema } from '../schemas/chunk-schema';
import { embeddingOptionsSchema } from '../schemas/embedding-options-schema';
import { metadataSchema } from '../schemas/metadata-schema';

export const generateEmbeddings = createStep({
  id: 'generate-embeddings',
  description: 'Create embeddings from a text content',
  inputSchema: embeddingOptionsSchema.extend({
    chunkedDocuments: z.array(
      z.array(chunkSchema
      ))
      .describe('List of chunked documents to be embed'),
  }),
  outputSchema: z.object({
    embeddings: z.array(
      z.object({
        vectors: z.array(z.array(z.number())).describe('Embedding of the provided document'),
        dimension: z.number().int().positive().optional().describe('Embedding dimensionality'),
        metadata: z.array(metadataSchema),
      })
    ).describe('An array of embeddings'),
  }),
  execute: async ({ inputData }) => {
    const {
      chunkedDocuments,
      model = 'Xenova/all-MiniLM-L6-v2',
      pooling = 'mean',
      normalize = true,
      quantize,
      precision,
    } = inputData;
    let embeddings = [];

    for (const chunks of chunkedDocuments) {
      const vectors = await embedDocuments(
        chunks.map((chunk) => chunk.text),
        {
          model,
          pooling,
          normalize,
          quantize,
          precision,
        }
      );

      const dimension = vectors.length > 0 ? vectors[0].length : undefined;
      const metadata = chunks.map((chunk) => ({ ...chunk.metadata, chunkText: chunk.text }));

      embeddings.push({ vectors, dimension, metadata });
    }

    return { embeddings };
  },
});
