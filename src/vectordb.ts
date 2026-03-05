import { Pinecone } from "@pinecone-database/pinecone";
import { VectorRecord, SearchResult, ChunkMetadata } from "./types.js";
import { generateEmbedding } from "./embeddings.js";

let pinecone: Pinecone;
let indexName: string;

export function initVectorDB() {
  pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY!,
  });
  indexName = process.env.PINECONE_INDEX!;
}

/**
 * Upsert document chunks with their embeddings into Pinecone.
 */
export async function upsertChunks(
  records: VectorRecord[]
): Promise<void> {
  const index = pinecone.index(indexName);

  // Pinecone accepts batches of up to 100 vectors
  const batchSize = 100;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    await index.upsert(
      batch.map((r) => ({
        id: r.id,
        values: r.values,
        metadata: {
          source: r.metadata.source,
          section: r.metadata.section,
          chunkIndex: r.metadata.chunkIndex,
          totalChunks: r.metadata.totalChunks,
          tokenCount: r.metadata.tokenCount,
          content: "", // stored separately — we reconstruct from metadata
        },
      }))
    );
  }
}

/**
 * Store chunk content alongside vectors. We keep a map of id -> content
 * since Pinecone metadata has size limits. In production, use a separate store.
 */
const contentStore = new Map<string, string>();

export function storeContent(id: string, content: string) {
  contentStore.set(id, content);
}

export function getContent(id: string): string | undefined {
  return contentStore.get(id);
}

/**
 * Query Pinecone for the top-K most similar chunks to the given query.
 */
export async function searchSimilar(
  query: string,
  topK: number = 5
): Promise<SearchResult[]> {
  const queryEmbedding = await generateEmbedding(query);
  const index = pinecone.index(indexName);

  const results = await index.query({
    vector: queryEmbedding,
    topK,
    includeMetadata: true,
  });

  return (results.matches || []).map((match) => {
    const meta = match.metadata as Record<string, unknown>;
    return {
      id: match.id,
      score: match.score || 0,
      content: contentStore.get(match.id) || (meta.content as string) || "",
      metadata: {
        source: meta.source as string,
        section: meta.section as string,
        chunkIndex: meta.chunkIndex as number,
        totalChunks: meta.totalChunks as number,
        tokenCount: meta.tokenCount as number,
      },
    };
  });
}

/**
 * Delete all vectors for a given source file.
 */
export async function deleteBySource(source: string): Promise<void> {
  const index = pinecone.index(indexName);
  // Pinecone supports delete by metadata filter
  await index.deleteMany({ source: { $eq: source } });
}
