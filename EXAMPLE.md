# Example Walkthrough

A real session showing the RAG Docs Agent ingesting documentation, answering questions with citations, recalling past conversations, and proposing documentation updates.

## Step 1 — Ingest Documents

```
$ npm run ingest -- ./docs

Ingesting documents from: ./docs

  Processing: docs/getting-started.md
    -> 6 chunks
  Processing: docs/authentication.md
    -> 12 chunks
  Processing: docs/api-reference.md
    -> 18 chunks
  Processing: docs/deployment.md
    -> 9 chunks

Done! Processed 4 files -> 45 chunks
```

The pipeline reads each file, splits it into overlapping chunks (500-1000 tokens), generates embeddings, and stores them in Pinecone with metadata.

## Step 2 — Ask a Question

```
$ npm run chat

━━━ RAG Docs Agent ━━━
Ask questions about your documentation. Type 'exit' to quit.

You: How do I configure JWT authentication?

━━━ Agent Loop Started ━━━

  [1/20] Tool: search_docs
  [2/20] Tool: recall_conversations

━━━ Agent Loop Complete ━━━

To configure JWT authentication, you need to:

1. Install the required package:
   ```bash
   npm install jsonwebtoken
   ```
   [Source: docs/authentication.md, Section: Installation, Chunk: 0]

2. Set the following environment variables in your `.env` file:
   ```
   JWT_SECRET=your-secret-key
   JWT_EXPIRES_IN=15m
   ```
   [Source: docs/authentication.md, Section: Configuration, Chunk: 3]

3. Add the auth middleware to your routes:
   ```typescript
   app.use('/api', authMiddleware);
   ```
   [Source: docs/authentication.md, Section: Middleware Setup, Chunk: 5]

For token refresh, see the "Refresh Tokens" section of the auth docs.
[Source: docs/authentication.md, Section: Refresh Tokens, Chunk: 8]

--- References ---
  [1] docs/authentication.md > Installation (chunk 0)
  [2] docs/authentication.md > Configuration (chunk 3)
  [3] docs/authentication.md > Middleware Setup (chunk 5)
  [4] docs/authentication.md > Refresh Tokens (chunk 8)
```

The agent searched the vector database for relevant chunks, found four matching sections, and produced a grounded answer with inline citations.

## Step 3 — Conversation Memory

```
You: What was the JWT expiry we discussed earlier?

━━━ Agent Loop Started ━━━

  [1/20] Tool: recall_conversations
  [2/20] Tool: search_docs

━━━ Agent Loop Complete ━━━

In our previous conversation, we discussed setting JWT expiry to `15m`
(15 minutes) via the `JWT_EXPIRES_IN` environment variable.
[Source: docs/authentication.md, Section: Configuration, Chunk: 3]

If you need longer sessions, the recommended approach is to use short-lived
access tokens (15m) paired with a refresh token strategy (7 days).
[Source: docs/authentication.md, Section: Refresh Tokens, Chunk: 8]
```

The agent recalled the previous Q&A from SQLite, used it as context, and then cross-referenced with fresh document search results.

## Step 4 — Documentation Updates

```
$ npm run update-docs -- ./docs

━━━ Agent Loop Started ━━━

  [1/20] Tool: search_docs
  [2/20] Tool: search_docs
  [3/20] Tool: update_doc

━━━ Agent Loop Complete ━━━

I reviewed the documentation and found one section that needs updating:

**docs/deployment.md > Prerequisites**
The docs reference Node.js v16, but the project requires v18+. I've proposed
an update changing the version requirement to v18+.

Proposed update saved to docs/deployment.proposed.md.
Please review before committing.
```

The agent autonomously identified an outdated section and wrote a proposed fix to a `.proposed.md` file for human review.

## Step 5 — Single Question Mode

```
$ npm run ask -- "What database options are supported?"

━━━ Agent Loop Started ━━━

  [1/20] Tool: search_docs

━━━ Agent Loop Complete ━━━

The project supports the following database options:

- **PostgreSQL** (recommended for production)
  [Source: docs/deployment.md, Section: Database Setup, Chunk: 2]
- **SQLite** (for local development)
  [Source: docs/getting-started.md, Section: Quick Start, Chunk: 1]

PostgreSQL requires setting the `DATABASE_URL` environment variable.
SQLite creates a local file automatically at `data/app.db`.
[Source: docs/deployment.md, Section: Database Setup, Chunk: 3]

--- References ---
  [1] docs/deployment.md > Database Setup (chunk 2)
  [2] docs/getting-started.md > Quick Start (chunk 1)
  [3] docs/deployment.md > Database Setup (chunk 3)
```

## Stats

| Metric | Value |
|---|---|
| Docs ingested | 4 files, 45 chunks |
| Avg. tool calls per question | 2 |
| Typical response time | ~3-5 seconds |
| Embedding dimensions | 1024 (Voyage AI) |
| Memory backend | SQLite with FTS5 |
| Estimated cost per question | ~$0.01 |
