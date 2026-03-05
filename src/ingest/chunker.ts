import { DocumentChunk, ChunkMetadata } from "../types.js";
import { RawDocument } from "./readers.js";

interface ChunkerOptions {
  maxTokens: number; // target chunk size in tokens
  overlap: number; // overlap between chunks in tokens
}

const DEFAULT_OPTIONS: ChunkerOptions = {
  maxTokens: 800,
  overlap: 100,
};

/**
 * Split a document into overlapping chunks, preserving section boundaries.
 */
export function chunkDocument(
  doc: RawDocument,
  options: Partial<ChunkerOptions> = {}
): DocumentChunk[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const chunks: DocumentChunk[] = [];
  let globalIndex = 0;

  for (const section of doc.sections) {
    const sectionChunks = chunkText(section.content, opts);

    for (const text of sectionChunks) {
      chunks.push({
        id: `${doc.filePath}::${section.title}::${globalIndex}`,
        content: text,
        metadata: {
          source: doc.filePath,
          section: section.title,
          chunkIndex: globalIndex,
          totalChunks: 0, // filled in after all chunks are created
          tokenCount: estimateTokens(text),
        },
      });
      globalIndex++;
    }
  }

  // Fill in totalChunks
  for (const chunk of chunks) {
    chunk.metadata.totalChunks = chunks.length;
  }

  return chunks;
}

/**
 * Split text into overlapping chunks by approximate token count.
 */
function chunkText(text: string, opts: ChunkerOptions): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];

  const chunks: string[] = [];
  // Approximate: 1 token ≈ 0.75 words (conservative)
  const wordsPerChunk = Math.floor(opts.maxTokens * 0.75);
  const overlapWords = Math.floor(opts.overlap * 0.75);
  let start = 0;

  while (start < words.length) {
    const end = Math.min(start + wordsPerChunk, words.length);
    const chunk = words.slice(start, end).join(" ");

    if (chunk.trim().length > 0) {
      chunks.push(chunk.trim());
    }

    // Advance with overlap
    start = end - overlapWords;
    if (start >= end) break; // prevent infinite loop on tiny texts
  }

  return chunks;
}

/**
 * Rough token estimation: ~4 chars per token for English text.
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
