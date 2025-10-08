import { createStep } from '@mastra/core';
import { ChunkParams, MDocument } from '@mastra/rag';
import z from 'zod';

import { githubClient } from '../lib/github-client';
import { CONTENT_LANGUAGES } from '../lib/github/constants';
import { BlogContentMeta } from '../lib/github/schemas';
import { metadataSchema } from '../schemas/metadata-schema';

export const parseElevenBlog = createStep({
  id: 'parse-eleven-blog',
  description: 'Parse and chunks content from Eleven Labs blog',
  inputSchema: z.object({
    chunkSize: z.number().default(2000).describe('The maxSize of the chunks to generate'),
    overlap: z.number().default(200).describe('The overlap between the chunks'),
    strategy: z
      .enum(['recursive', 'character', 'token', 'markdown', 'semantic-markdown', 'html', 'json', 'latex', 'sentence'])
      .optional()
      .default('recursive')
      .describe('The strategy to use to chunk the document'),
    index: z.string().default('eleven_blog').describe('The database vector index'),
  }),
  outputSchema: z.object({
    chunkedDocuments: z
      .array(
        z.array(
          z.object({
            text: z.string(),
            metadata: metadataSchema,
          })
        )
      )
      .describe('The array of chunks'),
    index: z.string().describe('The database vector index'),
  }),
  execute: async ({ inputData, mastra }) => {
    const { chunkSize, overlap, strategy, index } = inputData;
    let blogItems: BlogContentMeta[] | null = null;
    const documents = [];

    try {
      blogItems = await githubClient.listContents({ lang: CONTENT_LANGUAGES.EN });
    } catch (error) {
      mastra.getLogger().error(`Error: ${error.message ?? 'erreur'}`);
      throw error;
    }

    if (!blogItems) {
      return { chunkedDocuments: [] };
    }

    for (const item of blogItems) {
      const document = await githubClient.getContentWithMetaData(item.path);

      if (!document) {
        continue;
      }

      const { slug, contentType, lang, date } = document.metaData;

      const doc = MDocument.fromMarkdown(document.content, { source: item.path, slug, contentType, lang, date });
      const chunks = await doc.chunk({
        strategy: strategy,
        maxSize: chunkSize,
        overlap,
      } as ChunkParams);
      documents.push(chunks);
    }

    mastra.getLogger().info(`Parsed ${documents.length} documents`);
    mastra.getLogger().info(`First doc ${documents.length}`);

    return { chunkedDocuments: documents, index };
  },
});
