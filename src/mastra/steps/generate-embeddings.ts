import { createStep } from '@mastra/core/workflows';
import { z } from 'zod';

import { MODEL_EMBEDDING } from '../constants/models';
import { embedDocuments } from '../lib/xenova-embeddings';
import { chunkSchema } from '../schemas/chunk-schema';
import { embeddingsSchema } from '../schemas/embeddings-schema';

export const generateEmbeddings = createStep({
  id: 'generate-embeddings',
  description: 'Create embeddings from a text content',
  inputSchema: z.array(z.array(chunkSchema)).describe('List of chunked documents to be embed'),
  outputSchema: embeddingsSchema,
  execute: async ({ inputData, mastra }) => {
    const logger = mastra.getLogger();
    const chunkedDocuments = inputData;
    const embeddings: z.infer<typeof embeddingsSchema> = [];

    for (const chunks of chunkedDocuments) {
      const vectors = await embedDocuments(
        chunks.map((chunk) => chunk.text),
        {
          model: MODEL_EMBEDDING,
          pooling: 'mean',
          normalize: true,
        }
      );

      const dimension = vectors.length > 0 ? vectors[0].length : undefined;
      const metadata = chunks.map((chunk) => ({ ...chunk.metadata, chunkText: chunk.text }));

      embeddings.push({ vectors, dimension, metadata });
      logger.info(`Generated embeddings for ${chunks.length} chunks`);
    }

    logger.info(`Generated ${embeddings.length} embeddings`);

    return embeddings;
  },
});
