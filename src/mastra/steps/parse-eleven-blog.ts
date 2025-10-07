import { createStep } from '@mastra/core';
import { ChunkParams, ChunkStrategy, MDocument } from '@mastra/rag';
import z from 'zod';
import { githubClient } from '../lib/github-client';
import { CONTENT_LANGUAGES } from '../lib/github/constants';
import { BlogContentMeta, BlogContentMetaExtended } from '../lib/github/schemas';

export const parseElevenBlog = createStep({
  id: 'parse-eleven-blog',
  description: 'Parse and chunks content from Eleven Labs blog',
  inputSchema: z.object({
    chunkSize: z.number().default(2000).describe('The maxSize of the chunks to generate'),
    overlap: z.number().default(200).describe('The overlap between the chunks'),
    strategy: z.enum(['recursive', 'character', 'token', 'markdown', 'semantic-markdown', 'html', 'json', 'latex', 'sentence'])
      .optional()
      .default('recursive').describe('The strategy to use to chunk the document')
  }),
  outputSchema: z.object({
    chunkedDocuments: z.array(
      z.array(
        z.object({
          text: z.string(),
          metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
        })
      ))
      .describe('The array of chunks'),
  }),
  execute: async ({ inputData, mastra }) => {
    const { chunkSize, overlap, strategy } = inputData;
    let blogItems: BlogContentMeta[]|null = null;
    let documents = [];

    try {
      blogItems = await githubClient.listContents(CONTENT_LANGUAGES.FR);
    } catch (error) {
      mastra.getLogger().error(`Error: ${error.message ?? 'erreur'}`);
      throw error;
    }

    if (!blogItems) {
      return { chunkedDocuments: [] };
    }

    for (const item of blogItems) {
      const document = await githubClient.getContentWithMetaData(item.path);
      const { slug, contentType, lang, date } = document.metaData;

      const doc = MDocument.fromMarkdown(document.content, { source: item.path, slug, contentType, lang, date });
      const chunks = await doc.chunk({
        strategy: strategy,
        maxSize: chunkSize,
        overlap,
      } as ChunkParams);
      documents.push(chunks);
    }

    return { chunkedDocuments: documents };
  },
});
