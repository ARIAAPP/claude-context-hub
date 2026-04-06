import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ClaudeClient, type ClaudeMessage } from "@/lib/claude";
import { buildSystemPrompt } from "@/lib/context-builder";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = await request.json();
  const {
    messages,
    projectId,
    chatSessionId,
    contextConfig,
  } = body as {
    messages: ClaudeMessage[];
    projectId: string;
    chatSessionId?: string;
    contextConfig?: {
      conversationIds?: string[];
      documentIds?: string[];
      memoryIds?: string[];
      includeBrief?: boolean;
    };
  };

  // Get user's API keys for multi-key support
  const { data: apiKeys } = await supabase
    .from("api_keys")
    .select("api_key_encrypted, label")
    .eq("user_id", user.id)
    .eq("is_active", true);

  const keys = apiKeys && apiKeys.length > 0
    ? apiKeys.map((k) => ({ key: k.api_key_encrypted, label: k.label }))
    : undefined; // Falls back to env var

  const client = new ClaudeClient(keys);

  // Build system prompt with context
  const systemPrompt = await buildSystemPrompt({
    projectId,
    ...contextConfig,
  });

  // Stream response
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        let fullResponse = "";

        for await (const chunk of client.streamChat(messages, systemPrompt)) {
          fullResponse += chunk;
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ text: chunk })}\n\n`)
          );
        }

        // Save assistant message to DB if we have a chat session
        if (chatSessionId) {
          const lastUserMsg = messages[messages.length - 1];

          // Save user message
          await supabase.from("chat_messages").insert({
            chat_session_id: chatSessionId,
            role: "user",
            content: lastUserMsg.content,
            token_count: Math.ceil(lastUserMsg.content.length / 4),
          });

          // Save assistant response
          await supabase.from("chat_messages").insert({
            chat_session_id: chatSessionId,
            role: "assistant",
            content: fullResponse,
            token_count: Math.ceil(fullResponse.length / 4),
          });

          // Update session
          await supabase
            .from("chat_sessions")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", chatSessionId);
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`)
        );
        controller.close();
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : "Unknown error";
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ error: errMsg })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
