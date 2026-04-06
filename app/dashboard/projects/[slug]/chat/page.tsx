"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useParams } from "next/navigation";
import { ChatInterface } from "@/components/ChatInterface";
import { ContextSelector } from "@/components/ContextSelector";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { Project } from "@/lib/types";

export default function ChatPage() {
  const params = useParams();
  const slug = params.slug as string;
  const supabase = createClient();
  const [project, setProject] = useState<Project | null>(null);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const initialized = useRef(false);
  const [contextConfig, setContextConfig] = useState({
    conversationIds: [] as string[],
    documentIds: [] as string[],
    memoryIds: [] as string[],
    includeBrief: true,
  });

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    async function load() {
      const { data: proj } = await supabase
        .from("projects")
        .select("*")
        .eq("slug", slug)
        .single();

      if (!proj) return;
      setProject(proj);

      // Reuse the most recent chat session if it has no messages yet
      const { data: existing } = await supabase
        .from("chat_sessions")
        .select("id")
        .eq("project_id", proj.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (existing) {
        // Check if it has messages
        const { count } = await supabase
          .from("chat_messages")
          .select("*", { count: "exact", head: true })
          .eq("chat_session_id", existing.id);

        if (count === 0) {
          setChatSessionId(existing.id);
          return;
        }
      }

      // Create a new session only if no empty one exists
      const { data: session } = await supabase
        .from("chat_sessions")
        .insert({
          project_id: proj.id,
          title: "New Chat",
          context_config: {},
        })
        .select()
        .single();

      if (session) setChatSessionId(session.id);
    }
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function handleNewChat() {
    if (!project) return;
    const { data: session } = await supabase
      .from("chat_sessions")
      .insert({
        project_id: project.id,
        title: "New Chat",
        context_config: {},
      })
      .select()
      .single();
    if (session) setChatSessionId(session.id);
  }

  const handleConfigChange = useCallback((config: typeof contextConfig) => {
    setContextConfig(config);
  }, []);

  if (!project) {
    return <p className="text-center text-muted-foreground py-8">Loading...</p>;
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={handleNewChat} className="gap-2">
          <Plus className="h-4 w-4" />
          New Chat
        </Button>
      </div>
      <div className="flex gap-4 h-[calc(100vh-280px)]">
        <div className="w-64 shrink-0">
          <ContextSelector
            projectId={project.id}
            onConfigChange={handleConfigChange}
          />
        </div>
        <div className="flex-1 border rounded-lg overflow-hidden">
          <ChatInterface
            projectId={project.id}
            chatSessionId={chatSessionId || undefined}
            contextConfig={contextConfig}
          />
        </div>
      </div>
    </div>
  );
}
