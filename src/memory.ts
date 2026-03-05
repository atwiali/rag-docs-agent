import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { ConversationEntry } from "./types.js";

let db: Database.Database;

/**
 * Initialize the SQLite database for conversation memory.
 */
export function initMemory(dbPath?: string) {
  const resolvedPath = dbPath || path.join(process.cwd(), "data", "memory.db");
  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(resolvedPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      topic TEXT NOT NULL DEFAULT '',
      timestamp TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Full-text search index for fast retrieval
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS conversations_fts USING fts5(
      question, answer, topic,
      content='conversations',
      content_rowid='id'
    )
  `);

  // Triggers to keep FTS in sync
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS conversations_ai AFTER INSERT ON conversations BEGIN
      INSERT INTO conversations_fts(rowid, question, answer, topic)
      VALUES (new.id, new.question, new.answer, new.topic);
    END
  `);

  db.exec(`
    CREATE TRIGGER IF NOT EXISTS conversations_ad AFTER DELETE ON conversations BEGIN
      INSERT INTO conversations_fts(conversations_fts, rowid, question, answer, topic)
      VALUES ('delete', old.id, old.question, old.answer, old.topic);
    END
  `);
}

/**
 * Save a Q&A pair to the conversation store.
 */
export function saveConversation(
  question: string,
  answer: string,
  topic: string = ""
): void {
  const stmt = db.prepare(
    "INSERT INTO conversations (question, answer, topic) VALUES (?, ?, ?)"
  );
  stmt.run(question, answer, topic);
}

/**
 * Search past conversations using full-text search.
 */
export function searchConversations(
  query: string,
  limit: number = 5
): ConversationEntry[] {
  const stmt = db.prepare(`
    SELECT c.id, c.question, c.answer, c.topic, c.timestamp
    FROM conversations_fts fts
    JOIN conversations c ON c.id = fts.rowid
    WHERE conversations_fts MATCH ?
    ORDER BY rank
    LIMIT ?
  `);

  return stmt.all(query, limit) as ConversationEntry[];
}

/**
 * Get the most recent conversations.
 */
export function getRecentConversations(
  limit: number = 10
): ConversationEntry[] {
  const stmt = db.prepare(
    "SELECT * FROM conversations ORDER BY timestamp DESC LIMIT ?"
  );
  return stmt.all(limit) as ConversationEntry[];
}
