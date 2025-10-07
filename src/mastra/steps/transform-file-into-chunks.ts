import { createStep } from '@mastra/core';
import { MDocument } from '@mastra/rag';
import { promises as fs } from 'fs';
import path from 'path';
import z from 'zod';

export const transformFileIntoChunks = createStep({
  id: 'transform-file-into-chunks',
  description: 'Transform a file into chunks, given a file path',
  inputSchema: z.object({
    fileName: z.string().describe('The name of the file to chunk'),
  }),
  outputSchema: z.object({
    textChunks: z
      .array(
        z.object({
          text: z.string(),
          metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
        })
      )
      .describe('The array of chunks'),
  }),
  execute: async ({ inputData, mastra }) => {
    const { fileName } = inputData;
    let fileContent = '';
    const rootDir = process.env.MASTRA_ROOT || process.cwd();
    const filePath = path.join(rootDir, 'public', fileName);
    mastra.getLogger().info(filePath);

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      fileContent = content;
    } catch (error) {
      mastra.getLogger().error(`Error reading ${filePath}: ${error.message ?? 'erreur'}`);
      throw error;
    }

    const doc = MDocument.fromMarkdown(fileContent, { source: fileName });
    const chunks = await doc.chunk({
      strategy: 'recursive',
      maxSize: 2000,
      overlap: 200,
    });

    return { textChunks: chunks };
  },
});
