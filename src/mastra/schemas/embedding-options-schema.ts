import { z } from 'zod';

const poolingEnum = z.enum(['none', 'mean', 'cls']);
const precisionEnum = z.enum(['binary', 'ubinary']);

export const embeddingOptionsSchema = z.object({
  model: z.string().default('Xenova/all-MiniLM-L6-v2').optional().describe('Embedding model to use'),
  pooling: poolingEnum.default('mean').optional().describe('Pooling strategy'),
  normalize: z.boolean().default(true).optional().describe('Normalize the vector'),
  quantize: z.boolean().optional().describe('Enable quantization'),
  precision: precisionEnum.optional().describe('Quantization precision'),
});
