import { createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

import { generateEmbeddings } from '../steps/generate-embeddings';
import { saveEmbeddingsInStore } from '../steps/save-embeddings-in-store';
import { transformFileIntoChunks } from '../steps/transform-file-into-chunks';

export const embedDocumentWorflow = createWorkflow({
  id: 'embed-document-worflow',
  inputSchema: z.object({
    index: z.string().default('capitals').describe('The database vector index'),
    chunkSize: z.number().default(512).describe('The maxSize of the chunks to generate'),
    overlap: z.number().default(50).describe('The overlap between the chunks'),
    strategy: z
      .enum(['recursive', 'character', 'token', 'markdown', 'semantic-markdown', 'html', 'json', 'latex', 'sentence'])
      .optional()
      .default('recursive')
      .describe('The strategy to use to chunk the document'),
    fileName: z.string().describe('The document file name to embed'),
  }),
  outputSchema: z.object({
    result: z.string(),
  }),
})
  .then(transformFileIntoChunks)
  .then(generateEmbeddings)
  .then(saveEmbeddingsInStore)
  .commit();
