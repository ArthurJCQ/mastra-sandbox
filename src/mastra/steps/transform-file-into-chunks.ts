import { createStep } from '@mastra/core';
import { ChunkParams, MDocument } from '@mastra/rag';
import { promises as fs } from 'fs';
import path from 'path';
import z from 'zod';

import { chunkSchema } from '../schemas/chunk-schema';

export const transformFileIntoChunks = createStep({
  id: 'transform-file-into-chunks',
  description: 'Transform a file into chunks, given a file path',
  inputSchema: z.object({
    fileName: z.string().describe('The name of the file to chunk'),
    chunkSize: z.number().default(2000).describe('The maxSize of the chunks to generate'),
    overlap: z.number().default(200).describe('The overlap between the chunks'),
    strategy: z
      .enum(['recursive', 'character', 'token', 'markdown', 'semantic-markdown', 'html', 'json', 'latex', 'sentence'])
      .optional()
      .default('recursive')
      .describe('The strategy to use to chunk the document'),
    index: z.string().default('capitals').describe('The database vector index'),
  }),
  outputSchema: z.object({
    chunkedDocuments: z.array(z.array(chunkSchema)).describe('The array of chunks'),
    index: z.string().describe('The database vector index'),
  }),
  execute: async ({ inputData, mastra }) => {
    const { fileName, chunkSize, overlap, strategy, index } = inputData;
    let fileContent = '';
    const rootDir = process.env.MASTRA_ROOT || process.cwd();
    const filePath = path.join(rootDir, 'public', fileName);
    mastra.getLogger().info(filePath);

    try {
      fileContent = await fs.readFile(filePath, 'utf-8');
    } catch (error) {
      mastra.getLogger().error(`Error reading ${filePath}: ${error.message ?? 'erreur'}`);
      throw error;
    }

    const doc = MDocument.fromMarkdown(fileContent, { source: fileName });
    const chunks = await doc.chunk({
      strategy: strategy,
      maxSize: chunkSize,
      overlap,
    } as ChunkParams);

    const textChunks = chunks.map((chunk: z.infer<typeof chunkSchema>) => ({
      text: chunk.text,
      metadata: {
        source: chunk.metadata.source ?? 'unknown',
      },
    }));

    return { chunkedDocuments: [textChunks], index };
  },
});
