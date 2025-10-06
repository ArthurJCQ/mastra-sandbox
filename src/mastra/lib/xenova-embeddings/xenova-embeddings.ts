import { pipeline, FeatureExtractionPipeline } from '@xenova/transformers';

import { EmbeddingOptions } from './types';

let embeddingPipelinePromise: Promise<FeatureExtractionPipeline> | null = null;

export async function getEmbeddingPipeline(model = 'Xenova/all-MiniLM-L6-v2'): Promise<FeatureExtractionPipeline> {
  if (!embeddingPipelinePromise) {
    embeddingPipelinePromise = pipeline<'feature-extraction'>('feature-extraction', model);
  }
  return embeddingPipelinePromise;
}

export async function embedDocuments(
  texts: string[],
  { model, pooling = 'mean', normalize = true, ...options }: EmbeddingOptions
): Promise<number[][]> {
  const extractor = await getEmbeddingPipeline(model);
  const vectors: number[][] = [];
  for (const text of texts) {
    const output = await extractor(text, { ...options, pooling, normalize });
    const array = Array.from(output.data as Float32Array);
    vectors.push(array);
  }
  return vectors;
}

export async function embedQuery(text: string, options: EmbeddingOptions = {}): Promise<number[]> {
  const [vector] = await embedDocuments([text], options);
  return vector;
}
