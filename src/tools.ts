import fs from "fs";
import path from "path";
import { Tool, ToolInput, ToolName } from "./types.js";
import { searchSimilar } from "./vectordb.js";
import { searchConversations } from "./memory.js";
import { formatResultsAsCitations } from "./citations.js";

// --- Tool Definitions (JSON Schema for Claude) ---

export const toolDefinitions: Tool[] = [
  {
    name: "search_docs",
    description:
      "Search the documentation vector database for chunks relevant to a query. Returns the top-K most similar document chunks with metadata (source file, section, chunk index). Always use this tool before answering questions about the documentation.",
    input_schema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description: "The search query to find relevant documentation",
        },
        top_k: {
          type: "number",
          description:
            "Number of results to return (default: 5, max: 20)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "recall_conversations",
    description:
      "Search past conversation history for relevant Q&A pairs. Use this when the user's question might relate to something discussed previously. Returns past questions and answers with timestamps.",
    input_schema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description: "The search query to find relevant past conversations",
        },
        limit: {
          type: "number",
          description: "Maximum number of past conversations to return (default: 5)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "update_doc",
    description:
      "Propose an update to a documentation file. Writes the new content for a specific section. The change is saved locally for human review before being committed.",
    input_schema: {
      type: "object" as const,
      properties: {
        file_path: {
          type: "string",
          description: "Path to the documentation file to update",
        },
        section: {
          type: "string",
          description: "The section heading to update",
        },
        new_content: {
          type: "string",
          description: "The proposed new content for the section",
        },
      },
      required: ["file_path", "section", "new_content"],
    },
  },
];

// --- Tool Handlers ---

export async function handleToolCall(
  name: string,
  input: Record<string, unknown>
): Promise<string> {
  switch (name as ToolName) {
    case "search_docs":
      return handleSearchDocs(input as unknown as ToolInput["search_docs"]);
    case "recall_conversations":
      return handleRecallConversations(
        input as unknown as ToolInput["recall_conversations"]
      );
    case "update_doc":
      return handleUpdateDoc(input as unknown as ToolInput["update_doc"]);
    default:
      return `Unknown tool: ${name}`;
  }
}

async function handleSearchDocs(
  input: ToolInput["search_docs"]
): Promise<string> {
  const topK = Math.min(input.top_k || 5, 20);
  const results = await searchSimilar(input.query, topK);

  if (results.length === 0) {
    return "No relevant documentation found for this query.";
  }

  return formatResultsAsCitations(results);
}

async function handleRecallConversations(
  input: ToolInput["recall_conversations"]
): Promise<string> {
  const limit = input.limit || 5;

  try {
    const conversations = searchConversations(input.query, limit);

    if (conversations.length === 0) {
      return "No relevant past conversations found.";
    }

    return conversations
      .map(
        (c) =>
          `--- Past conversation (${c.timestamp}) ---\nQ: ${c.question}\nA: ${c.answer}`
      )
      .join("\n\n");
  } catch {
    return "No relevant past conversations found.";
  }
}

async function handleUpdateDoc(
  input: ToolInput["update_doc"]
): Promise<string> {
  const { file_path, section, new_content } = input;
  const resolvedPath = path.resolve(file_path);

  if (!fs.existsSync(resolvedPath)) {
    return `File not found: ${file_path}`;
  }

  const content = fs.readFileSync(resolvedPath, "utf-8");
  const lines = content.split("\n");

  // Find the section heading
  let sectionStart = -1;
  let sectionEnd = lines.length;
  const sectionPattern = new RegExp(
    `^#{1,6}\\s+${escapeRegex(section)}\\s*$`,
    "i"
  );

  for (let i = 0; i < lines.length; i++) {
    if (sectionPattern.test(lines[i])) {
      sectionStart = i;
      // Find the end of this section (next heading of same or higher level)
      const level = lines[i].match(/^(#{1,6})/)?.[1].length || 1;
      for (let j = i + 1; j < lines.length; j++) {
        const nextLevel = lines[j].match(/^(#{1,6})\s/)?.[1].length;
        if (nextLevel !== undefined && nextLevel <= level) {
          sectionEnd = j;
          break;
        }
      }
      break;
    }
  }

  if (sectionStart === -1) {
    return `Section "${section}" not found in ${file_path}`;
  }

  // Replace section content (keep heading, replace body)
  const heading = lines[sectionStart];
  const updatedLines = [
    ...lines.slice(0, sectionStart),
    heading,
    new_content,
    ...lines.slice(sectionEnd),
  ];

  // Write to a .proposed file for human review
  const proposedPath = resolvedPath.replace(/(\.\w+)$/, ".proposed$1");
  fs.writeFileSync(proposedPath, updatedLines.join("\n"), "utf-8");

  return `Proposed update saved to ${proposedPath}. Section "${section}" updated with new content. Please review before committing.`;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
