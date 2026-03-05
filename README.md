# rag-docs-agent

An agent that ingests your project docs, stores embeddings in a vector database, answers questions with citations, remembers past conversations, and can autonomously update documentation.

## What It Does

```
Markdown / PDF docs
        |
        v
┌──────────────────────────────────────────────────────┐
│           Document Ingestion Pipeline                │
│                                                      │
│  Read files ──► Chunk (500-1000 tokens) ──► Embed    │
│                                                      │
│              Store in Pinecone                        │
└──────────────────────────────────────────────────────┘

User question
        |
        v
┌──────────────────────────────────────────────────────┐
│                 Agentic Loop                         │
│                                                      │
│  Claude ──► search_docs (retrieve top-K chunks)      │
│    │                                                 │
│    ├──► Answer with citations [doc, section, chunk]  │
│    │                                                 │
│    ├──► recall_conversations (long-term memory)      │
│    │                                                 │
│    └──► update_doc (propose doc changes)             │
│                                                      │
│  Loop continues until stop_reason=end_turn           │
└──────────────────────────────────────────────────────┘
        |
        v
Cited answer + conversation stored in SQLite
```

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | v18+ |
| Anthropic API Key | [Get one here](https://console.anthropic.com/) |
| Pinecone API Key | [Get one here](https://www.pinecone.io/) |

## Setup

```bash
# Install dependencies
npm install

# Copy the env template and fill in your keys
cp .env.example .env

# Build the project
npm run build
```

Edit `.env` with your keys:

```
ANTHROPIC_API_KEY=sk-ant-your_anthropic_key_here
PINECONE_API_KEY=your_pinecone_key_here
PINECONE_INDEX=your_index_name
```

## Usage

### Ingest Documents

```bash
# Ingest a directory of docs
npm run ingest -- ./docs

# Ingest a single file
npm run ingest -- ./docs/getting-started.md
```

### Ask Questions

```bash
# Interactive mode
npm run chat

# Single question
npm run ask -- "How do I configure authentication?"
```

### Update Documentation

```bash
# Let the agent review and propose doc updates
npm run update-docs -- ./docs
```

> See [EXAMPLE.md](EXAMPLE.md) for a full walkthrough with terminal output.

## Project Structure

```
rag-docs-agent/
|-- src/
|   |-- index.ts               # Entry point: CLI commands (ingest, chat, ask, update-docs)
|   |-- agent.ts               # Core agentic loop: sends messages to Claude, handles tool calls
|   |-- tools.ts               # Tool definitions (JSON Schema) for search, recall, and update
|   |-- prompts.ts             # System prompt requiring citations and grounded answers
|   |-- ingest/
|   |   |-- pipeline.ts        # Ingestion orchestrator: read, chunk, embed, store
|   |   |-- chunker.ts         # Text splitter with configurable token window (500-1000)
|   |   |-- readers.ts         # File readers for Markdown, PDF, and plain text
|   |-- embeddings.ts          # Embedding generation via Anthropic / OpenAI
|   |-- vectordb.ts            # Pinecone client: upsert, query, delete operations
|   |-- memory.ts              # SQLite conversation store: save, search past Q&A pairs
|   |-- citations.ts           # Citation parser and formatter (doc, section, chunk refs)
|   |-- types.ts               # Shared TypeScript interfaces
|-- data/
|   |-- memory.db              # SQLite database for conversation history (auto-created)
|-- .env.example                # Environment variable template
|-- package.json
|-- tsconfig.json
```

## Available Tools

| Tool | Parameters | Description |
|---|---|---|
| `search_docs` | `query`, `top_k` (optional) | Embeds the query and retrieves the top-K most similar document chunks from Pinecone |
| `recall_conversations` | `query`, `limit` (optional) | Searches past Q&A pairs in SQLite for relevant conversation history |
| `update_doc` | `file_path`, `section`, `new_content` | Proposes a content update to a specific section of a documentation file |

## How It Works

### RAG Pipeline

1. **Ingest** — Documents are read, split into overlapping chunks (500–1000 tokens), embedded, and stored in Pinecone with metadata (source file, section, position).
2. **Retrieve** — When a question arrives, the agent embeds it and queries Pinecone for the top-K most similar chunks.
3. **Generate** — Claude receives the retrieved chunks as context and generates an answer grounded in the source material.
4. **Cite** — Every claim references its source document, section, and chunk so users can verify.

### Conversation Memory

Past Q&A pairs are stored in SQLite with timestamps and topic tags. Before answering a new question, the agent retrieves relevant past conversations and includes them in the context — giving it long-term memory across sessions.

### Prompt Caching

The system prompt and frequently retrieved chunks are cached using Anthropic's prompt caching. When the same context appears in multiple requests, cached prompts reduce costs by up to 90% and cut latency significantly.

## Key Takeaways

- **RAG** = give Claude the right context at the right time
- **Chunking strategy** matters enormously for retrieval quality
- **Memory** is fundamentally a retrieval problem — same patterns as RAG
- **Prompt caching** can cut costs by 90% for repeated context
- **Citations** keep Claude grounded and let users verify answers

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **AI**: `@anthropic-ai/sdk` (Claude API + embeddings)
- **Vector DB**: Pinecone (`@pinecone-database/pinecone`)
- **Database**: SQLite (`better-sqlite3`) for conversation memory
- **PDF**: `pdf-parse` for document ingestion

## License

ISC
