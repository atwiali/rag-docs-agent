import dotenv from "dotenv";
import readline from "readline";
import { initVectorDB } from "./vectordb.js";
import { initMemory } from "./memory.js";
import { ingestPath } from "./ingest/pipeline.js";
import { runAgent } from "./agent.js";

dotenv.config();

// --- Validation ---

function validateEnv() {
  const required = ["ANTHROPIC_API_KEY", "PINECONE_API_KEY", "PINECONE_INDEX"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(
      `\x1b[31mMissing environment variables: ${missing.join(", ")}\x1b[0m`
    );
    console.error("Copy .env.example to .env and fill in your keys.");
    process.exit(1);
  }
}

// --- CLI Commands ---

async function commandIngest(inputPath: string) {
  console.log(`\n\x1b[36mIngesting documents from: ${inputPath}\x1b[0m\n`);
  const result = await ingestPath(inputPath);
  console.log(
    `\n\x1b[32mDone! Processed ${result.filesProcessed} files → ${result.chunksCreated} chunks\x1b[0m\n`
  );
}

async function commandAsk(question: string) {
  const answer = await runAgent(question);
  console.log(`\n\x1b[37m${answer}\x1b[0m\n`);
}

async function commandChat() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("\n\x1b[36m━━━ RAG Docs Agent ━━━\x1b[0m");
  console.log("Ask questions about your documentation. Type 'exit' to quit.\n");

  const prompt = () => {
    rl.question("\x1b[33mYou: \x1b[0m", async (input) => {
      const trimmed = input.trim();
      if (!trimmed || trimmed.toLowerCase() === "exit") {
        console.log("\nGoodbye!\n");
        rl.close();
        return;
      }

      try {
        const answer = await runAgent(trimmed);
        console.log(`\n\x1b[37m${answer}\x1b[0m\n`);
      } catch (err) {
        console.error(
          `\n\x1b[31mError: ${err instanceof Error ? err.message : err}\x1b[0m\n`
        );
      }

      prompt();
    });
  };

  prompt();
}

async function commandUpdateDocs(docsPath: string) {
  const question = `Review the documentation in ${docsPath} and identify any sections that are outdated, incomplete, or could be improved. For each issue found, use the update_doc tool to propose specific changes.`;
  const answer = await runAgent(question);
  console.log(`\n\x1b[37m${answer}\x1b[0m\n`);
}

// --- Main ---

async function main() {
  const [command, ...args] = process.argv.slice(2);

  if (!command) {
    printUsage();
    process.exit(1);
  }

  validateEnv();
  initVectorDB();
  initMemory();

  switch (command) {
    case "ingest":
      if (!args[0]) {
        console.error("Usage: npm run ingest -- <path>");
        process.exit(1);
      }
      await commandIngest(args[0]);
      break;

    case "ask":
      if (!args[0]) {
        console.error("Usage: npm run ask -- <question>");
        process.exit(1);
      }
      await commandAsk(args.join(" "));
      break;

    case "chat":
      await commandChat();
      break;

    case "update-docs":
      if (!args[0]) {
        console.error("Usage: npm run update-docs -- <docs-path>");
        process.exit(1);
      }
      await commandUpdateDocs(args[0]);
      break;

    default:
      console.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
  }
}

function printUsage() {
  console.log(`
\x1b[36mRAG Docs Agent\x1b[0m — Documentation assistant with memory and citations

\x1b[1mUsage:\x1b[0m
  npm run ingest -- <path>         Ingest documents from a file or directory
  npm run chat                     Start interactive chat mode
  npm run ask -- "<question>"      Ask a single question
  npm run update-docs -- <path>    Review and propose documentation updates

\x1b[1mExamples:\x1b[0m
  npm run ingest -- ./docs
  npm run ask -- "How do I configure authentication?"
  npm run chat
  npm run update-docs -- ./docs
`);
}

main().catch((err) => {
  console.error(`\x1b[31mFatal error: ${err.message}\x1b[0m`);
  process.exit(1);
});
