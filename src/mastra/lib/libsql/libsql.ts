import { QueryResult } from '@mastra/core';

import { libSQLClient, vectorStorage } from '../../infrastructure/storage';

export async function createIndex(index: string, dimension: number) {
  await vectorStorage.deleteIndex({
    indexName: index,
  });

  await vectorStorage.createIndex({
    indexName: index,
    dimension: dimension,
  });
}

export async function saveEmbeddings(
  index: string,
  embeddings: number[][],
  metadata?: Record<string, string | number>[]
) {
  const sources = [...new Set(metadata?.map((data) => data.source))];
  const sourcesPlaceholder = sources.map(() => '?').join(', ');
  const query = `
  DELETE FROM ${index}
  WHERE json_extract(metadata, '$.source') = ${sourcesPlaceholder}
`;

  libSQLClient.execute(query, sources);

  await vectorStorage.upsert({
    indexName: index,
    vectors: embeddings,
    metadata: metadata,
  });
}

export async function getEmbeddings(index: string, queryEmbedding: number[]): Promise<QueryResult[]> {
  return await vectorStorage.query({
    indexName: index,
    queryVector: queryEmbedding,
    topK: 3,
  });
}
