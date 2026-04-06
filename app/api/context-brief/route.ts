import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateContextBrief } from "@/lib/summarizer";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { projectId } = await request.json();

  const { data: project } = await supabase
    .from("projects")
    .select("name")
    .eq("id", projectId)
    .single();

  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  // Get conversation summaries
  const { data: convos } = await supabase
    .from("conversations")
    .select("summary")
    .eq("project_id", projectId)
    .not("summary", "eq", "")
    .order("last_message_at", { ascending: false })
    .limit(10);

  // Get memory entries
  const { data: memories } = await supabase
    .from("memory_entries")
    .select("category, title, content")
    .eq("project_id", projectId);

  // Get document names
  const { data: docs } = await supabase
    .from("documents")
    .select("name")
    .eq("project_id", projectId);

  const brief = await generateContextBrief(
    project.name,
    (convos || []).map((c) => c.summary).filter(Boolean),
    memories || [],
    (docs || []).map((d) => d.name)
  );

  // Save brief to project
  await supabase
    .from("projects")
    .update({ context_brief: brief, updated_at: new Date().toISOString() })
    .eq("id", projectId);

  return NextResponse.json({ brief });
}
