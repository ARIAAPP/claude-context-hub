"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Brain, Trash2, Edit } from "lucide-react";
import type { MemoryEntry, Project } from "@/lib/types";

const CATEGORIES = ["user", "feedback", "project", "reference"] as const;

export default function MemoryPage() {
  const params = useParams();
  const slug = params.slug as string;
  const supabase = createClient();
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<typeof CATEGORIES[number]>("project");

  const load = useCallback(async () => {
    const { data: proj } = await supabase
      .from("projects")
      .select("*")
      .eq("slug", slug)
      .single();
    if (!proj) return;
    setProject(proj);

    const { data } = await supabase
      .from("memory_entries")
      .select("*")
      .eq("project_id", proj.id)
      .order("updated_at", { ascending: false });
    setEntries(data || []);
  }, [slug, supabase]);

  useEffect(() => {
    load();
  }, [load]);

  function openEdit(entry: MemoryEntry) {
    setEditId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
    setCategory(entry.category);
    setOpen(true);
  }

  function resetForm() {
    setEditId(null);
    setTitle("");
    setContent("");
    setCategory("project");
    setOpen(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;

    if (editId) {
      await supabase
        .from("memory_entries")
        .update({ title, content, category, updated_at: new Date().toISOString() })
        .eq("id", editId);
    } else {
      await supabase.from("memory_entries").insert({
        project_id: project.id,
        title,
        content,
        category,
      });
    }

    resetForm();
    load();
  }

  async function handleDelete(id: string) {
    await supabase.from("memory_entries").delete().eq("id", id);
    load();
  }

  const grouped = CATEGORIES.reduce((acc, cat) => {
    acc[cat] = entries.filter((e) => e.category === cat);
    return acc;
  }, {} as Record<string, MemoryEntry[]>);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); else setOpen(true); }}>
          <DialogTrigger className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Add Memory
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editId ? "Edit" : "Add"} Memory Entry</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex gap-2">
                {CATEGORIES.map((cat) => (
                  <Badge
                    key={cat}
                    variant={category === cat ? "default" : "outline"}
                    className="cursor-pointer capitalize"
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </Badge>
                ))}
              </div>
              <Input
                placeholder="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Textarea
                placeholder="Memory content..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={6}
                required
              />
              <Button type="submit" className="w-full">
                {editId ? "Update" : "Save"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All ({entries.length})</TabsTrigger>
          {CATEGORIES.map((cat) => (
            <TabsTrigger key={cat} value={cat} className="capitalize">
              {cat} ({grouped[cat]?.length || 0})
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="all" className="space-y-2 mt-4">
          {entries.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-8">
              <Brain className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-muted-foreground">No memory entries yet</p>
            </Card>
          ) : (
            entries.map((entry) => (
              <MemoryCard
                key={entry.id}
                entry={entry}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))
          )}
        </TabsContent>

        {CATEGORIES.map((cat) => (
          <TabsContent key={cat} value={cat} className="space-y-2 mt-4">
            {(grouped[cat] || []).map((entry) => (
              <MemoryCard
                key={entry.id}
                entry={entry}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function MemoryCard({
  entry,
  onEdit,
  onDelete,
}: {
  entry: MemoryEntry;
  onEdit: (e: MemoryEntry) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between py-3">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm">{entry.title}</CardTitle>
          <Badge variant="outline" className="text-xs capitalize">
            {entry.category}
          </Badge>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(entry)}>
            <Edit className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onDelete(entry.id)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0 pb-3">
        <p className="text-sm whitespace-pre-wrap">{entry.content}</p>
        <p className="text-xs text-muted-foreground mt-2">
          Updated {new Date(entry.updated_at).toLocaleDateString()}
        </p>
      </CardContent>
    </Card>
  );
}
