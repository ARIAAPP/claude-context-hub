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
import { Plus, FileText, Trash2 } from "lucide-react";
import type { Document, Project } from "@/lib/types";

export default function DocumentsPage() {
  const params = useParams();
  const slug = params.slug as string;
  const supabase = createClient();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [fileType, setFileType] = useState("md");

  const load = useCallback(async () => {
    const { data: proj } = await supabase
      .from("projects")
      .select("*")
      .eq("slug", slug)
      .single();
    if (!proj) return;
    setProject(proj);

    const { data: docs } = await supabase
      .from("documents")
      .select("*")
      .eq("project_id", proj.id)
      .order("created_at", { ascending: false });
    setDocuments(docs || []);
  }, [slug, supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;

    await supabase.from("documents").insert({
      project_id: project.id,
      name,
      description,
      content,
      file_type: fileType,
      file_size: new Blob([content]).size,
    });

    setOpen(false);
    setName("");
    setDescription("");
    setContent("");
    load();
  }

  async function handleDelete(id: string) {
    await supabase.from("documents").delete().eq("id", id);
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Add Document
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add Document</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <Input
                placeholder="Document name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="flex gap-2">
                {["md", "txt", "json", "yaml", "sql"].map((t) => (
                  <Badge
                    key={t}
                    variant={fileType === t ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setFileType(t)}
                  >
                    .{t}
                  </Badge>
                ))}
              </div>
              <Textarea
                placeholder="Paste document content here..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={12}
                className="font-mono text-sm"
                required
              />
              <Button type="submit" className="w-full">
                Save Document
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {documents.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-8">
          <FileText className="h-8 w-8 text-muted-foreground mb-2" />
          <p className="text-muted-foreground">
            No documents yet. Add specs, architecture docs, or any reference files.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {documents.map((doc) => (
            <Card key={doc.id}>
              <CardHeader className="flex flex-row items-center justify-between py-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm">{doc.name}</CardTitle>
                  <Badge variant="outline" className="text-xs">.{doc.file_type}</Badge>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(doc.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </CardHeader>
              {doc.description && (
                <CardContent className="py-0 pb-3">
                  <p className="text-xs text-muted-foreground">{doc.description}</p>
                </CardContent>
              )}
              <CardContent className="pt-0 pb-3">
                <p className="text-xs text-muted-foreground">
                  {(doc.file_size / 1024).toFixed(1)} KB &middot;{" "}
                  {new Date(doc.created_at).toLocaleDateString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
