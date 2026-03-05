import fs from "fs";
import path from "path";
import pdfParse from "pdf-parse";

export interface RawDocument {
  filePath: string;
  content: string;
  sections: { title: string; content: string }[];
}

/**
 * Read a file and extract its text content with section structure.
 * Supports: .md, .txt, .pdf
 */
export async function readDocument(filePath: string): Promise<RawDocument> {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case ".md":
      return readMarkdown(filePath);
    case ".pdf":
      return readPDF(filePath);
    case ".txt":
      return readPlainText(filePath);
    default:
      return readPlainText(filePath);
  }
}

/**
 * Read all supported documents from a directory (recursive).
 */
export async function readDocumentsFromDir(
  dirPath: string
): Promise<RawDocument[]> {
  const docs: RawDocument[] = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subDocs = await readDocumentsFromDir(fullPath);
      docs.push(...subDocs);
    } else if (isSupportedFile(entry.name)) {
      docs.push(await readDocument(fullPath));
    }
  }

  return docs;
}

function isSupportedFile(filename: string): boolean {
  const ext = path.extname(filename).toLowerCase();
  return [".md", ".txt", ".pdf"].includes(ext);
}

// --- Readers ---

function readMarkdown(filePath: string): RawDocument {
  const raw = fs.readFileSync(filePath, "utf-8");
  const sections = parseMarkdownSections(raw);
  return { filePath, content: raw, sections };
}

function parseMarkdownSections(
  content: string
): { title: string; content: string }[] {
  const lines = content.split("\n");
  const sections: { title: string; content: string }[] = [];
  let currentTitle = "Introduction";
  let currentContent: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,6}\s+(.+)/);
    if (headingMatch) {
      // Save previous section
      if (currentContent.length > 0) {
        sections.push({
          title: currentTitle,
          content: currentContent.join("\n").trim(),
        });
      }
      currentTitle = headingMatch[1].trim();
      currentContent = [];
    } else {
      currentContent.push(line);
    }
  }

  // Save last section
  if (currentContent.length > 0) {
    sections.push({
      title: currentTitle,
      content: currentContent.join("\n").trim(),
    });
  }

  return sections;
}

async function readPDF(filePath: string): Promise<RawDocument> {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return {
    filePath,
    content: data.text,
    sections: [{ title: "Document", content: data.text }],
  };
}

function readPlainText(filePath: string): RawDocument {
  const content = fs.readFileSync(filePath, "utf-8");
  return {
    filePath,
    content,
    sections: [{ title: "Document", content }],
  };
}
