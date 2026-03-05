import Anthropic from "@anthropic-ai/sdk";

// --- Document & Chunking ---

export interface DocumentChunk {
  id: string;
  content: string;
  metadata: ChunkMetadata;
}

export interface ChunkMetadata {
  source: string; // file path
  section: string; // heading or section title
  chunkIndex: number; // position within the document
  totalChunks: number;
  tokenCount: number;
}

// --- Vector DB ---

export interface VectorRecord {
  id: string;
  values: number[];
  metadata: ChunkMetadata;
}

export interface SearchResult {
  id: string;
  score: number;
  content: string;
  metadata: ChunkMetadata;
}

// --- Conversation Memory ---

export interface ConversationEntry {
  id: number;
  question: string;
  answer: string;
  topic: string;
  timestamp: string;
}

// --- Citations ---

export interface Citation {
  source: string;
  section: string;
  chunkIndex: number;
  excerpt: string;
}

// --- Tool Definitions ---

export type ToolName = "search_docs" | "recall_conversations" | "update_doc";

export interface ToolInput {
  search_docs: { query: string; top_k?: number };
  recall_conversations: { query: string; limit?: number };
  update_doc: { file_path: string; section: string; new_content: string };
}

// --- Agent ---

export interface AgentConfig {
  maxToolCalls: number;
  maxTokens: number;
  model: string;
}

export type Message = Anthropic.MessageParam;
export type Tool = Anthropic.Tool;
export type ContentBlock = Anthropic.ContentBlock;
export type ToolResultBlockParam = Anthropic.ToolResultBlockParam;
