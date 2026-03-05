import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "./prompts.js";
import { toolDefinitions, handleToolCall } from "./tools.js";
import { saveConversation } from "./memory.js";
import { parseCitations, formatCitationsFooter } from "./citations.js";
import { AgentConfig, Message, ToolResultBlockParam } from "./types.js";

const DEFAULT_CONFIG: AgentConfig = {
  maxToolCalls: 20,
  maxTokens: 50000,
  model: "claude-sonnet-4-20250514",
};

const client = new Anthropic();

/**
 * Run the agentic loop: send a question to Claude, handle tool calls,
 * and continue until Claude produces a final answer.
 */
export async function runAgent(
  question: string,
  config: Partial<AgentConfig> = {}
): Promise<string> {
  const opts = { ...DEFAULT_CONFIG, ...config };
  let toolCallCount = 0;

  const messages: Message[] = [{ role: "user", content: question }];

  console.log("\n\x1b[36m━━━ Agent Loop Started ━━━\x1b[0m\n");

  while (true) {
    const response = await client.messages.create({
      model: opts.model,
      max_tokens: 8096,
      system: SYSTEM_PROMPT,
      tools: toolDefinitions,
      messages,
    });

    // Collect text and tool use blocks
    const textBlocks = response.content.filter((b) => b.type === "text");
    const toolBlocks = response.content.filter((b) => b.type === "tool_use");

    // If no tool calls, we have the final answer
    if (response.stop_reason === "end_turn" || toolBlocks.length === 0) {
      const answer = textBlocks.map((b) => b.text).join("\n");
      const citations = parseCitations(answer);
      const footer = formatCitationsFooter(citations);

      // Save to conversation memory
      const topic = extractTopic(question);
      saveConversation(question, answer, topic);

      console.log("\x1b[36m━━━ Agent Loop Complete ━━━\x1b[0m\n");
      return answer + footer;
    }

    // Process tool calls
    messages.push({ role: "assistant", content: response.content });

    const toolResults: ToolResultBlockParam[] = [];

    for (const block of toolBlocks) {
      if (block.type !== "tool_use") continue;

      toolCallCount++;
      console.log(
        `  \x1b[33m[${toolCallCount}/${opts.maxToolCalls}]\x1b[0m Tool: \x1b[1m${block.name}\x1b[0m`
      );

      if (toolCallCount > opts.maxToolCalls) {
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content:
            "Maximum tool calls reached. Please provide your best answer with the information gathered so far.",
        });
        continue;
      }

      const result = await handleToolCall(
        block.name,
        block.input as Record<string, unknown>
      );

      toolResults.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: result,
      });
    }

    messages.push({ role: "user", content: toolResults });

    // Safety: if we've exceeded budget, inject a wrap-up message
    if (toolCallCount >= opts.maxToolCalls) {
      messages.push({
        role: "user",
        content:
          "You have used all available tool calls. Please provide your final answer now based on the information you have gathered.",
      });
    }
  }
}

/**
 * Extract a rough topic from the question for memory tagging.
 */
function extractTopic(question: string): string {
  // Simple heuristic: take the first few meaningful words
  const words = question
    .toLowerCase()
    .replace(/[?!.,;:]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));
  return words.slice(0, 3).join(" ");
}

const STOP_WORDS = new Set([
  "what",
  "when",
  "where",
  "which",
  "while",
  "with",
  "about",
  "after",
  "before",
  "between",
  "does",
  "from",
  "have",
  "here",
  "into",
  "just",
  "like",
  "make",
  "many",
  "more",
  "most",
  "much",
  "must",
  "need",
  "only",
  "other",
  "over",
  "same",
  "should",
  "some",
  "such",
  "take",
  "tell",
  "than",
  "that",
  "the",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "under",
  "very",
  "want",
  "well",
  "were",
  "will",
  "your",
  "also",
  "been",
  "being",
  "both",
  "could",
  "each",
  "even",
  "first",
  "getting",
  "going",
  "gonna",
  "help",
  "keep",
  "know",
  "really",
  "would",
]);
