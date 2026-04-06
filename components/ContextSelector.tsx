"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { MessageSquare, FileText, Brain, Check } from "lucide-react";
import type { Conversation, Document, MemoryEntry } from "@/lib/types";

interface ContextSelectorProps {
  projectId: string;
  onConfigChange: (config: {
    conversationIds: string[];
    documentIds: string[];
    memoryIds: string[];
    includeBrief: boolean;
  }) => void;
}

export function ContextSelector({ projectId, onConfigChange }: ContextSelectorProps) {
  const supabase = createClient();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [selectedConvos, setSelectedConvos] = useState<Set<string>>(new Set());
  const [selectedDocs, setSelectedDocs] = useState<Set<string>>(new Set());
  const [selectedMemory, setSelectedMemory] = useState<Set<string>>(new Set());
  const [includeBrief, setIncludeBrief] = useState(true);

  useEffect(() => {
    async function load() {
      const [convosRes, docsRes, memRes] = await Promise.all([
        supabase
          .from("conversations")
          .select("*")
          .eq("project_id", projectId)
          .order("last_message_at", { ascending: false })
          .limit(20),
        supabase
          .from("documents")
          .select("*")
          .eq("project_id", projectId)
          .order("created_at", { ascending: false }),
        supabase
          .from("memory_entries")
          .select("*")
          .eq("project_id", projectId)
          .order("updated_at", { ascending: false }),
      ]);

      setConversations(convosRes.data || []);
      setDocuments(docsRes.data || []);
      setMemories(memRes.data || []);

      // Auto-select all memories by default
      const allMemoryIds = new Set((memRes.data || []).map((m) => m.id));
      setSelectedMemory(allMemoryIds);
    }
    load();
  }, [projectId, supabase]);

  useEffect(() => {
    onConfigChange({
      conversationIds: Array.from(selectedConvos),
      documentIds: Array.from(selectedDocs),
      memoryIds: Array.from(selectedMemory),
      includeBrief,
    });
  }, [selectedConvos, selectedDocs, selectedMemory, includeBrief, onConfigChange]);

  function toggle(set: Set<string>, setFn: (s: Set<string>) => void, id: string) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setFn(next);
  }

  return (
    <Card className="h-full">
      <CardHeader className="py-3">
        <CardTitle className="text-sm">Context</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[calc(100vh-400px)]">
          <div className="p-3 space-y-4">
            {/* Brief toggle */}
            <div
              className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-accent"
              onClick={() => setIncludeBrief(!includeBrief)}
            >
              <div className={`h-4 w-4 rounded border flex items-center justify-center ${includeBrief ? "bg-primary border-primary" : ""}`}>
                {includeBrief && <Check className="h-3 w-3 text-primary-foreground" />}
              </div>
              <span className="text-sm font-medium">Project Brief</span>
            </div>

            <Separator />

            {/* Conversations */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                Conversations ({conversations.length})
              </p>
              <div className="space-y-1">
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-accent text-xs"
                    onClick={() => toggle(selectedConvos, setSelectedConvos, c.id)}
                  >
                    <div className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${selectedConvos.has(c.id) ? "bg-primary border-primary" : ""}`}>
                      {selectedConvos.has(c.id) && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
                    </div>
                    <span className="truncate">
                      {c.title || `Session ${c.session_id.slice(0, 8)}`}
                    </span>
                    <Badge variant="outline" className="text-[10px] ml-auto shrink-0">
                      {c.message_count}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Documents */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <FileText className="h-3 w-3" />
                Documents ({documents.length})
              </p>
              <div className="space-y-1">
                {documents.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-accent text-xs"
                    onClick={() => toggle(selectedDocs, setSelectedDocs, d.id)}
                  >
                    <div className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${selectedDocs.has(d.id) ? "bg-primary border-primary" : ""}`}>
                      {selectedDocs.has(d.id) && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
                    </div>
                    <span className="truncate">{d.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Memory */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <Brain className="h-3 w-3" />
                Memory ({memories.length})
              </p>
              <div className="space-y-1">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-accent text-xs"
                    onClick={() => toggle(selectedMemory, setSelectedMemory, m.id)}
                  >
                    <div className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${selectedMemory.has(m.id) ? "bg-primary border-primary" : ""}`}>
                      {selectedMemory.has(m.id) && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
                    </div>
                    <span className="truncate">{m.title}</span>
                    <Badge variant="outline" className="text-[10px] ml-auto shrink-0 capitalize">
                      {m.category}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
