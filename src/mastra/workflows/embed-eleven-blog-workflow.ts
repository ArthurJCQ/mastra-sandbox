import { createStep } from '@mastra/core';
import { createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

import { contentTypeSchema } from '../lib/github/schemas';
import { generateEmbeddings } from '../steps/generate-embeddings';
import { saveEmbeddingsInStore } from '../steps/save-embeddings-in-store';
import { parseElevenBlog } from '../tools/parse-eleven-blog-tool';

const parseElevenBlogStep = createStep(parseElevenBlog);

export const embedElevenBlogWorkflow = createWorkflow({
  id: 'embed-eleven-blog-worflow',
  inputSchema: z.object({
    contentType: contentTypeSchema.optional(),
    limit: z.number().optional(),
  }),
  outputSchema: z.string(),
})
  .then(parseElevenBlogStep)
  .then(generateEmbeddings)
  .then(saveEmbeddingsInStore)
  .commit();
