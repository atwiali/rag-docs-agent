import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

/**
 * Generate an embedding vector for the given text using Anthropic's API.
 * Falls back to a simple hash-based embedding if the API doesn't support embeddings,
 * allowing you to swap in OpenAI or another provider.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  // Anthropic doesn't have a native embeddings endpoint yet.
  // Use Voyage AI (Anthropic's recommended provider) via their API,
  // or fall back to a local hashing approach for development.
  //
  // To use Voyage AI, set VOYAGE_API_KEY in .env and uncomment the block below.
  // For production, replace this with your preferred embedding provider.

  if (process.env.VOYAGE_API_KEY) {
    return voyageEmbed(text);
  }

  // Development fallback: deterministic hash-based embedding (1536 dimensions)
  return hashEmbed(text, 1536);
}

/**
 * Generate embeddings for multiple texts in a single batch.
 */
export async function generateEmbeddings(
  texts: string[]
): Promise<number[][]> {
  if (process.env.VOYAGE_API_KEY) {
    return voyageEmbedBatch(texts);
  }
  return texts.map((t) => hashEmbed(t, 1536));
}

// --- Voyage AI Integration ---

async function voyageEmbed(text: string): Promise<number[]> {
  const results = await voyageEmbedBatch([text]);
  return results[0];
}

async function voyageEmbedBatch(texts: string[]): Promise<number[][]> {
  const response = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.VOYAGE_API_KEY}`,
    },
    body: JSON.stringify({
      input: texts,
      model: "voyage-2",
    }),
  });

  if (!response.ok) {
    throw new Error(`Voyage AI API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as {
    data: { embedding: number[] }[];
  };
  return data.data.map((d) => d.embedding);
}

// --- Development Fallback ---

function hashEmbed(text: string, dimensions: number): number[] {
  const vector = new Array(dimensions).fill(0);
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const idx = (charCode * (i + 1)) % dimensions;
    vector[idx] += Math.sin(charCode * (i + 1)) * 0.1;
  }
  // Normalize
  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  if (magnitude > 0) {
    for (let i = 0; i < dimensions; i++) {
      vector[i] /= magnitude;
    }
  }
  return vector;
}
