import { Citation, SearchResult } from "./types.js";

/**
 * Format search results into citation strings that can be injected into context.
 */
export function formatResultsAsCitations(results: SearchResult[]): string {
  return results
    .map((r, i) => {
      const citation = `[Source: ${r.metadata.source}, Section: ${r.metadata.section}, Chunk: ${r.metadata.chunkIndex}]`;
      return `--- Result ${i + 1} (score: ${r.score.toFixed(3)}) ${citation} ---\n${r.content}`;
    })
    .join("\n\n");
}

/**
 * Parse citation references from agent response text.
 * Matches: [Source: path, Section: name, Chunk: N]
 */
export function parseCitations(text: string): Citation[] {
  const pattern =
    /\[Source:\s*([^,]+),\s*Section:\s*([^,]+),\s*Chunk:\s*(\d+)\]/g;
  const citations: Citation[] = [];
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    // Extract a short excerpt around the citation
    const citationEnd = match.index + match[0].length;
    const sentenceStart = text.lastIndexOf(".", match.index - 1) + 1;
    const excerpt = text.slice(sentenceStart, match.index).trim();

    citations.push({
      source: match[1].trim(),
      section: match[2].trim(),
      chunkIndex: parseInt(match[3], 10),
      excerpt,
    });
  }

  return citations;
}

/**
 * Format citations as a references section for display.
 */
export function formatCitationsFooter(citations: Citation[]): string {
  if (citations.length === 0) return "";

  const unique = new Map<string, Citation>();
  for (const c of citations) {
    const key = `${c.source}:${c.section}:${c.chunkIndex}`;
    if (!unique.has(key)) unique.set(key, c);
  }

  const lines = Array.from(unique.values()).map(
    (c, i) =>
      `  [${i + 1}] ${c.source} > ${c.section} (chunk ${c.chunkIndex})`
  );

  return `\n\n--- References ---\n${lines.join("\n")}`;
}
