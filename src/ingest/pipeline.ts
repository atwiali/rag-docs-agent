import path from "path";
import fs from "fs";
import { readDocument, readDocumentsFromDir, RawDocument } from "./readers.js";
import { chunkDocument } from "./chunker.js";
import { generateEmbeddings } from "../embeddings.js";
import { upsertChunks, storeContent, deleteBySource } from "../vectordb.js";
import { DocumentChunk, VectorRecord } from "../types.js";

/**
 * Ingest a file or directory of documents into the vector database.
 */
export async function ingestPath(inputPath: string): Promise<{
  filesProcessed: number;
  chunksCreated: number;
}> {
  const resolvedPath = path.resolve(inputPath);
  let docs: RawDocument[];

  if (fs.statSync(resolvedPath).isDirectory()) {
    docs = await readDocumentsFromDir(resolvedPath);
  } else {
    docs = [await readDocument(resolvedPath)];
  }

  let totalChunks = 0;

  for (const doc of docs) {
    console.log(`  Processing: ${doc.filePath}`);

    // Remove old vectors for this file before re-ingesting
    await deleteBySource(doc.filePath);

    // Chunk the document
    const chunks = chunkDocument(doc);
    console.log(`    → ${chunks.length} chunks`);

    // Generate embeddings in batches
    const embeddings = await generateEmbeddingsInBatches(
      chunks.map((c) => c.content)
    );

    // Prepare vector records
    const records: VectorRecord[] = chunks.map((chunk, i) => ({
      id: chunk.id,
      values: embeddings[i],
      metadata: chunk.metadata,
    }));

    // Store content in memory for retrieval
    for (const chunk of chunks) {
      storeContent(chunk.id, chunk.content);
    }

    // Upsert to Pinecone
    await upsertChunks(records);
    totalChunks += chunks.length;
  }

  return {
    filesProcessed: docs.length,
    chunksCreated: totalChunks,
  };
}

/**
 * Generate embeddings in batches to avoid API rate limits.
 */
async function generateEmbeddingsInBatches(
  texts: string[],
  batchSize: number = 50
): Promise<number[][]> {
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await generateEmbeddings(batch);
    allEmbeddings.push(...embeddings);
  }

  return allEmbeddings;
}
