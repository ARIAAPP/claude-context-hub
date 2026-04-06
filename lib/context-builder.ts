import { createClient } from "@/lib/supabase/server";
import { estimateTokens } from "@/lib/claude";

const MAX_CONTEXT_TOKENS = 150000;
const RESERVED_FOR_CHAT = 30000;

interface ContextConfig {
  projectId: string;
  conversationIds?: string[];
  documentIds?: string[];
  memoryIds?: string[];
  includeBrief?: boolean;
}

export async function buildContext(config: ContextConfig): Promise<string> {
  const supabase = await createClient();
  const parts: string[] = [];
  let tokenBudget = MAX_CONTEXT_TOKENS - RESERVED_FOR_CHAT;

  // 1. Project context brief
  if (config.includeBrief !== false) {
    const { data: project } = await supabase
      .from("projects")
      .select("name, description, context_brief")
      .eq("id", config.projectId)
      .single();

    if (project) {
      const briefSection = `## Project: ${project.name}\n${project.description}\n\n### Context Brief\n${project.context_brief || "No context brief generated yet."}`;
      const tokens = estimateTokens(briefSection);
      if (tokens < tokenBudget) {
        parts.push(briefSection);
        tokenBudget -= tokens;
      }
    }
  }

  // 2. Memory entries
  if (config.memoryIds && config.memoryIds.length > 0) {
    const { data: memories } = await supabase
      .from("memory_entries")
      .select("*")
      .in("id", config.memoryIds);

    if (memories && memories.length > 0) {
      const memorySection = `## Memory\n${memories
        .map((m) => `### [${m.category}] ${m.title}\n${m.content}`)
        .join("\n\n")}`;
      const tokens = estimateTokens(memorySection);
      if (tokens < tokenBudget) {
        parts.push(memorySection);
        tokenBudget -= tokens;
      }
    }
  } else {
    // Include all memory entries if none specified
    const { data: memories } = await supabase
      .from("memory_entries")
      .select("*")
      .eq("project_id", config.projectId)
      .order("updated_at", { ascending: false });

    if (memories && memories.length > 0) {
      const memorySection = `## Memory\n${memories
        .map((m) => `### [${m.category}] ${m.title}\n${m.content}`)
        .join("\n\n")}`;
      const tokens = estimateTokens(memorySection);
      if (tokens < tokenBudget) {
        parts.push(memorySection);
        tokenBudget -= tokens;
      }
    }
  }

  // 3. Document contents
  if (config.documentIds && config.documentIds.length > 0) {
    const { data: docs } = await supabase
      .from("documents")
      .select("*")
      .in("id", config.documentIds);

    if (docs) {
      for (const doc of docs) {
        const docSection = `## Document: ${doc.name}\n${doc.content}`;
        const tokens = estimateTokens(docSection);
        if (tokens < tokenBudget) {
          parts.push(docSection);
          tokenBudget -= tokens;
        }
      }
    }
  }

  // 4. Conversation summaries
  if (config.conversationIds && config.conversationIds.length > 0) {
    const { data: convos } = await supabase
      .from("conversations")
      .select("*")
      .in("id", config.conversationIds);

    if (convos) {
      for (const convo of convos) {
        if (convo.summary) {
          const convoSection = `## Conversation: ${convo.title || convo.session_id}\n${convo.summary}`;
          const tokens = estimateTokens(convoSection);
          if (tokens < tokenBudget) {
            parts.push(convoSection);
            tokenBudget -= tokens;
          }
        }
      }
    }
  }

  return parts.join("\n\n---\n\n");
}

export async function buildSystemPrompt(config: ContextConfig): Promise<string> {
  const context = await buildContext(config);

  return `You are a helpful AI assistant with access to the following project context. Use this context to provide informed and relevant responses.

${context}

---

Instructions:
- Use the project context above to give relevant answers
- Reference specific documents, memory entries, or past conversations when applicable
- If you're not sure about something, say so rather than guessing
- Be concise but thorough`;
}
