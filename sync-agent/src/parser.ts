import * as fs from "fs";
import * as path from "path";

export interface ParsedMessage {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  sessionId: string;
  messageIndex: number;
  metadata: Record<string, unknown>;
}

export interface ParsedConversation {
  sessionId: string;
  messages: ParsedMessage[];
  firstMessageAt: string | null;
  lastMessageAt: string | null;
}

function extractContent(message: Record<string, unknown>): string {
  const msg = message.message as Record<string, unknown> | undefined;
  if (!msg) return "";

  const content = msg.content;

  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .filter((block: Record<string, unknown>) => block.type === "text")
      .map((block: Record<string, unknown>) => block.text || "")
      .join("\n");
  }

  return "";
}

export function parseJsonlFile(filePath: string): ParsedConversation | null {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n").filter((line) => line.trim());

    const sessionId = path.basename(filePath, ".jsonl");
    const messages: ParsedMessage[] = [];

    for (let i = 0; i < lines.length; i++) {
      try {
        const entry = JSON.parse(lines[i]);

        // Skip tool-related entries
        if (entry.type === "tool_use" || entry.type === "tool_result") continue;

        let role: "user" | "assistant" | "system" = "user";
        if (entry.type === "assistant" || entry.message?.role === "assistant") {
          role = "assistant";
        } else if (entry.type === "system" || entry.message?.role === "system") {
          role = "system";
        }

        const text = extractContent(entry);
        if (!text.trim()) continue;

        const timestamp =
          entry.timestamp ||
          entry.message?.timestamp ||
          new Date().toISOString();

        messages.push({
          role,
          content: text,
          timestamp,
          sessionId: entry.sessionId || sessionId,
          messageIndex: messages.length,
          metadata: {
            uuid: entry.uuid,
            type: entry.type,
            model: entry.model,
          },
        });
      } catch {
        // Skip unparseable lines
        continue;
      }
    }

    if (messages.length === 0) return null;

    return {
      sessionId,
      messages,
      firstMessageAt: messages[0]?.timestamp || null,
      lastMessageAt: messages[messages.length - 1]?.timestamp || null,
    };
  } catch (error) {
    console.error(`Error parsing ${filePath}:`, error);
    return null;
  }
}

export function findJsonlFiles(claudeDir: string): string[] {
  const files: string[] = [];

  function walk(dir: string) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.name.endsWith(".jsonl")) {
          files.push(fullPath);
        }
      }
    } catch {
      // Skip inaccessible directories
    }
  }

  walk(claudeDir);
  return files;
}
