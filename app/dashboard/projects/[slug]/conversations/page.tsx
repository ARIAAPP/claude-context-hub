"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { Search, MessageSquare, Clock } from "lucide-react";
import type { Conversation, Project } from "@/lib/types";

export default function ConversationsPage() {
  const params = useParams();
  const slug = params.slug as string;
  const supabase = createClient();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: proj } = await supabase
        .from("projects")
        .select("*")
        .eq("slug", slug)
        .single();

      if (!proj) return;
      setProject(proj);

      const { data: convos } = await supabase
        .from("conversations")
        .select("*")
        .eq("project_id", proj.id)
        .order("last_message_at", { ascending: false });

      setConversations(convos || []);
      setLoading(false);
    }
    load();
  }, [slug, supabase]);

  const filtered = conversations.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.session_id.toLowerCase().includes(search.toLowerCase()) ||
      c.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  async function handleSearch(query: string) {
    setSearch(query);
    if (query.length < 3 || !project) return;

    // Full-text search in messages
    const { data } = await supabase
      .from("messages")
      .select("conversation_id")
      .textSearch("content", query)
      .limit(50);

    if (data && data.length > 0) {
      const convoIds = [...new Set(data.map((m) => m.conversation_id))];
      const { data: convos } = await supabase
        .from("conversations")
        .select("*")
        .in("id", convoIds)
        .eq("project_id", project.id)
        .order("last_message_at", { ascending: false });

      if (convos) setConversations(convos);
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <ScrollArea className="h-[calc(100vh-300px)]">
        <div className="space-y-2">
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading...</p>
          ) : filtered.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-8">
              <MessageSquare className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-muted-foreground">
                {search ? "No conversations match your search" : "No conversations yet. Run the sync agent to import from Claude Code."}
              </p>
            </Card>
          ) : (
            filtered.map((convo) => (
              <Link
                key={convo.id}
                href={`/dashboard/projects/${slug}/conversations/${convo.id}`}
              >
                <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
                  <CardHeader className="py-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">
                        {convo.title || `Session ${convo.session_id.slice(0, 8)}`}
                      </CardTitle>
                      <Badge variant="secondary" className="text-xs">
                        {convo.source}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="py-0 pb-3">
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {convo.message_count} messages
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {convo.last_message_at
                          ? new Date(convo.last_message_at).toLocaleDateString()
                          : "Unknown"}
                      </span>
                    </div>
                    {convo.tags.length > 0 && (
                      <div className="flex gap-1 mt-2">
                        {convo.tags.slice(0, 5).map((tag) => (
                          <Badge key={tag} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {convo.summary && (
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                        {convo.summary}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
