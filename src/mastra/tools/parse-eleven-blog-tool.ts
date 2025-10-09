import { createTool } from '@mastra/core';
import { MDocument } from '@mastra/rag';
import z from 'zod';

import { CHUNK_SIZE, OVERLAP } from '../constants/vector-config';
import { githubClient } from '../lib/github-client';
import { contentTypeSchema } from '../lib/github/schemas';
import { metadataSchema } from '../schemas/metadata-schema';

const parseElevenBlogOutputSchema = z
  .array(z.array(z.object({ text: z.string(), metadata: metadataSchema })))
  .describe('The array of chunks');

export const parseElevenBlog = createTool({
  id: 'parse-eleven-blog',
  description: 'Parse and chunk content from Eleven Labs blog',
  inputSchema: z.object({
    contentType: contentTypeSchema.optional(),
    limit: z.number().optional(),
  }),
  outputSchema: parseElevenBlogOutputSchema,
  execute: async ({ mastra, context }) => {
    const logger = mastra?.getLogger();

    try {
      const blogItems = await githubClient.listContents({
        contentType: context.contentType,
        withContent: true,
        limit: context?.limit,
      });

      const chunkGroups = await Promise.all(
        blogItems.map(async (blogItem) => {
          const markdownDocument = MDocument.fromMarkdown(blogItem.content, {
            source: blogItem.metaData.url,
            slug: blogItem.metaData.slug,
            contentType: blogItem.metaData.contentType,
            lang: blogItem.metaData.lang,
            date: blogItem.metaData.date,
            authors: blogItem.metaData.authors,
          });

          return markdownDocument.chunk({
            strategy: 'markdown',
            maxSize: CHUNK_SIZE,
            overlap: OVERLAP,
          });
        })
      );

      const documents: z.infer<typeof parseElevenBlogOutputSchema> = chunkGroups.map((group) =>
        group.map((chunk) => ({
          text: chunk.text,
          metadata: chunk.metadata as z.infer<typeof metadataSchema>,
        }))
      );

      const totalChunks = documents.reduce((sum, group) => sum + group.length, 0);

      logger?.info(`Parsed ${documents.length} documents (${totalChunks} chunks total).`);

      return documents;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger?.error(`Error on parseElevenBlog: ${errorMessage}`);
      throw error;
    }
  },
});
