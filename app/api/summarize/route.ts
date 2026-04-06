import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { summarizeConversation } from "@/lib/summarizer";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { conversationId } = await request.json();

  // Get messages
  const { data: messages } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("message_index", { ascending: true })
    .limit(100);

  if (!messages || messages.length === 0) {
    return NextResponse.json({ error: "No messages found" }, { status: 404 });
  }

  const summary = await summarizeConversation(messages);

  // Update conversation with summary
  await supabase
    .from("conversations")
    .update({ summary })
    .eq("id", conversationId);

  return NextResponse.json({ summary });
}
