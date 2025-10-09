import { createStep } from '@mastra/core';
import z from 'zod';

import { DATABASE_VECTOR_INDEX } from '../constants/vector-config';
import { saveEmbeddings, createIndex } from '../lib/libsql';
import { embeddingsSchema } from '../schemas/embeddings-schema';

export const saveEmbeddingsInStore = createStep({
  id: 'save-embeddings-in-store',
  description: 'Save the given embedded vectors in store',
  inputSchema: embeddingsSchema,
  outputSchema: z.object({
    result: z.string(),
  }),
  execute: async ({ inputData: embeddings, mastra }) => {
    const logger = mastra.getLogger();

    logger.info(`Dimensions: ${embeddings[0].dimension} `);

    const indexDimension = embeddings[0].dimension;

    logger.info(`INDEX: ${DATABASE_VECTOR_INDEX}`);
    await createIndex(DATABASE_VECTOR_INDEX, indexDimension ?? 0);

    logger.info(`(Re)created the index ${DATABASE_VECTOR_INDEX} of dimension ${indexDimension}`);

    let count = 0;

    for (const embedding of embeddings) {
      const { vectors, metadata } = embedding;
      await saveEmbeddings(DATABASE_VECTOR_INDEX, vectors, metadata);
      count++;

      if (count % 50 === 0) {
        logger.info(`Processed ${count} embeddings...`);
      }
    }

    return { result: 'OK' };
  },
});
