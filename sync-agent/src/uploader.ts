import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ParsedConversation, ParsedMessage } from "./parser";

export class Uploader {
  private supabase: SupabaseClient;
  private projectId: string;

  constructor(supabaseUrl: string, supabaseKey: string, projectId: string) {
    this.supabase = createClient(supabaseUrl, supabaseKey);
    this.projectId = projectId;
  }

  async uploadConversation(conversation: ParsedConversation): Promise<void> {
    // Upsert conversation
    const { data: existing } = await this.supabase
      .from("conversations")
      .select("id, message_count")
      .eq("project_id", this.projectId)
      .eq("session_id", conversation.sessionId)
      .single();

    let conversationId: string;

    if (existing) {
      // Update existing conversation
      const { data } = await this.supabase
        .from("conversations")
        .update({
          message_count: conversation.messages.length,
          last_message_at: conversation.lastMessageAt,
          title:
            conversation.messages[0]?.content.slice(0, 100) ||
            `Session ${conversation.sessionId.slice(0, 8)}`,
        })
        .eq("id", existing.id)
        .select("id")
        .single();

      conversationId = data!.id;

      // Only upload new messages
      if (existing.message_count >= conversation.messages.length) {
        console.log(
          `  Skipping ${conversation.sessionId} (no new messages)`
        );
        return;
      }

      // Upload only new messages (after existing count)
      const newMessages = conversation.messages.slice(existing.message_count);
      if (newMessages.length > 0) {
        await this.batchInsertMessages(conversationId, newMessages);
        console.log(
          `  Updated ${conversation.sessionId}: +${newMessages.length} messages`
        );
      }
    } else {
      // Create new conversation
      const title =
        conversation.messages[0]?.content.slice(0, 100) ||
        `Session ${conversation.sessionId.slice(0, 8)}`;

      const { data } = await this.supabase
        .from("conversations")
        .insert({
          project_id: this.projectId,
          session_id: conversation.sessionId,
          title,
          message_count: conversation.messages.length,
          first_message_at: conversation.firstMessageAt,
          last_message_at: conversation.lastMessageAt,
          source: "claude-code",
        })
        .select("id")
        .single();

      if (!data) {
        console.error(`  Failed to create conversation ${conversation.sessionId}`);
        return;
      }

      conversationId = data.id;
      await this.batchInsertMessages(conversationId, conversation.messages);
      console.log(
        `  Created ${conversation.sessionId}: ${conversation.messages.length} messages`
      );
    }
  }

  private async batchInsertMessages(
    conversationId: string,
    messages: ParsedMessage[]
  ): Promise<void> {
    const BATCH_SIZE = 100;

    for (let i = 0; i < messages.length; i += BATCH_SIZE) {
      const batch = messages.slice(i, i + BATCH_SIZE).map((msg) => ({
        conversation_id: conversationId,
        role: msg.role,
        content: msg.content,
        message_index: msg.messageIndex,
        token_count: Math.ceil(msg.content.length / 4),
        timestamp: msg.timestamp,
        metadata: msg.metadata,
      }));

      const { error } = await this.supabase.from("messages").insert(batch);
      if (error) {
        console.error(`  Error inserting batch: ${error.message}`);
      }
    }
  }
}
