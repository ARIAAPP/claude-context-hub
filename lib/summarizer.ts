import { ClaudeClient, type ClaudeMessage } from "@/lib/claude";

const summarizeClient = new ClaudeClient();

export async function summarizeConversation(
  messages: { role: string; content: string }[]
): Promise<string> {
  if (messages.length === 0) return "";

  const conversationText = messages
    .slice(0, 100) // Limit to first 100 messages for summarization
    .map((m) => `${m.role}: ${m.content.slice(0, 500)}`)
    .join("\n\n");

  const prompt: ClaudeMessage[] = [
    {
      role: "user",
      content: `Summarize the following conversation in 2-4 paragraphs. Focus on:
1. What was discussed/worked on
2. Key decisions made
3. Important outcomes or findings
4. Any unresolved issues

Conversation:
${conversationText}`,
    },
  ];

  return summarizeClient.chat(
    prompt,
    "You are a conversation summarizer. Provide concise, informative summaries.",
    "claude-sonnet-4-5-20250514"
  );
}

export async function generateContextBrief(
  projectName: string,
  conversationSummaries: string[],
  memoryEntries: { category: string; title: string; content: string }[],
  documentNames: string[]
): Promise<string> {
  const parts: string[] = [];

  if (conversationSummaries.length > 0) {
    parts.push(
      `Recent conversation summaries:\n${conversationSummaries.join("\n\n")}`
    );
  }

  if (memoryEntries.length > 0) {
    parts.push(
      `Memory entries:\n${memoryEntries.map((m) => `[${m.category}] ${m.title}: ${m.content}`).join("\n")}`
    );
  }

  if (documentNames.length > 0) {
    parts.push(`Documents: ${documentNames.join(", ")}`);
  }

  const prompt: ClaudeMessage[] = [
    {
      role: "user",
      content: `Generate a concise project context brief for "${projectName}" based on the following information. The brief should give someone new to the project a quick understanding of what it is, its current state, and key details.

${parts.join("\n\n---\n\n")}

Write a 3-5 paragraph context brief.`,
    },
  ];

  return summarizeClient.chat(
    prompt,
    "You generate concise project context briefs. Be factual and informative.",
    "claude-sonnet-4-5-20250514"
  );
}
