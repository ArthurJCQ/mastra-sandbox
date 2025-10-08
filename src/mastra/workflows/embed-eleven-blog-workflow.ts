import { createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

import { generateEmbeddings } from '../steps/generate-embeddings';
import { parseElevenBlog } from '../steps/parse-eleven-blog';
import { saveEmbeddingsInStore } from '../steps/save-embeddings-in-store';

export const embedElevenBlogWorkflow = createWorkflow({
  id: 'embed-eleven-blog-worflow',
  inputSchema: z.object({
    index: z.string().default('eleven_blog').describe('The database vector index'),
    chunkSize: z.number().default(2000).describe('The maxSize of the chunks to generate'),
    overlap: z.number().default(200).describe('The overlap between the chunks'),
    strategy: z
      .enum(['recursive', 'character', 'token', 'markdown', 'semantic-markdown', 'html', 'json', 'latex', 'sentence'])
      .optional()
      .default('markdown')
      .describe('The strategy to use to chunk the document'),
  }),
  outputSchema: z.object({
    result: z.string(),
  }),
})
  .then(parseElevenBlog)
  .then(generateEmbeddings)
  .then(saveEmbeddingsInStore)
  .commit();
