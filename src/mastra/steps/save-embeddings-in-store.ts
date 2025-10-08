import { createStep } from '@mastra/core';
import z from 'zod';

import { saveEmbeddings, createIndex } from '../lib/libsql';
import { metadataSchema } from '../schemas/metadata-schema';

export const saveEmbeddingsInStore = createStep({
  id: 'save-embeddings-in-store',
  description: 'Save the given embedded vectors in store',
  inputSchema: z.object({
    embeddings: z
      .array(
        z.object({
          vectors: z.array(z.array(z.number())).describe('Embedding of the provided document'),
          dimension: z.number().int().positive().optional().describe('Embedding dimensionality'),
          metadata: z.array(metadataSchema).describe('Documents metadata'),
        })
      )
      .describe('An array of embeddings'),
    index: z.string().describe('The database vector index'),
  }),
  outputSchema: z.object({
    result: z.string(),
  }),
  execute: async ({ inputData, mastra }) => {
    const { embeddings, index } = inputData;

    mastra.getLogger().info(`Dimensions: ${embeddings[0].dimension} `);

    const indexDimension = embeddings[0].dimension;

    mastra.getLogger().info(`INDEX: ${index}`);
    await createIndex(index, indexDimension ?? 0);

    mastra.getLogger().info(`(Re)created the index ${index} of dimension ${indexDimension}`);

    let count = 0;

    for (const embedding of embeddings) {
      const { vectors, metadata } = embedding;
      await saveEmbeddings(index, vectors, metadata);
      count++;

      if (count % 50 === 0) {
        mastra.getLogger().info(`Processed ${count} embeddings...`);
      }
    }

    return { result: 'OK' };
  },
});
