export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { MessageSquare, FileText, Brain, MessageCircle } from "lucide-react";

export default async function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!project) notFound();

  const { count: conversationCount } = await supabase
    .from("conversations")
    .select("*", { count: "exact", head: true })
    .eq("project_id", project.id);

  const { count: documentCount } = await supabase
    .from("documents")
    .select("*", { count: "exact", head: true })
    .eq("project_id", project.id);

  const { count: memoryCount } = await supabase
    .from("memory_entries")
    .select("*", { count: "exact", head: true })
    .eq("project_id", project.id);

  const { count: chatCount } = await supabase
    .from("chat_sessions")
    .select("*", { count: "exact", head: true })
    .eq("project_id", project.id);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href={`/dashboard/projects/${slug}/conversations`}>
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Conversations</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{conversationCount || 0}</div>
              <p className="text-xs text-muted-foreground">Synced from Claude Code</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/projects/${slug}/documents`}>
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Documents</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{documentCount || 0}</div>
              <p className="text-xs text-muted-foreground">Project files</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/projects/${slug}/memory`}>
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Memory</CardTitle>
              <Brain className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{memoryCount || 0}</div>
              <p className="text-xs text-muted-foreground">Persistent entries</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/dashboard/projects/${slug}/chat`}>
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Chat Sessions</CardTitle>
              <MessageCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{chatCount || 0}</div>
              <p className="text-xs text-muted-foreground">With full context</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {project.context_brief && (
        <Card>
          <CardHeader>
            <CardTitle>Context Brief</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{project.context_brief}</p>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-4">
        <Link href={`/dashboard/projects/${slug}/chat`}>
          <Button className="gap-2">
            <MessageCircle className="h-4 w-4" />
            Start Chat with Context
          </Button>
        </Link>
      </div>
    </div>
  );
}
