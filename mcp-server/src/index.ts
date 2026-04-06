#!/usr/bin/env node

/**
 * Claude Context Hub — MCP Server
 *
 * This MCP server connects Claude Code to your Context Hub.
 * Claude Code can search conversations, read documents, access memory,
 * and get the project context brief — all from your Hub database.
 *
 * Setup in Claude Code settings (~/.claude/settings.json):
 * {
 *   "mcpServers": {
 *     "context-hub": {
 *       "command": "node",
 *       "args": ["path/to/mcp-server/dist/index.js"],
 *       "env": {
 *         "SUPABASE_URL": "https://xxx.supabase.co",
 *         "SUPABASE_KEY": "your-service-role-key",
 *         "HUB_PROJECT_ID": "your-project-uuid"
 *       }
 *     }
 *   }
 * }
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import * as dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_KEY!;
const projectId = process.env.HUB_PROJECT_ID!;

let supabase: SupabaseClient;

const server = new McpServer({
  name: "Claude Context Hub",
  version: "1.0.0",
});

// ==========================================
// TOOL: Get Project Context Brief
// ==========================================
server.tool(
  "get_context_brief",
  "Get the full project context brief, including description, memory, and recent summaries",
  {},
  async () => {
    const { data: project } = await supabase
      .from("projects")
      .select("name, description, context_brief")
      .eq("id", projectId)
      .single();

    const { data: memories } = await supabase
      .from("memory_entries")
      .select("category, title, content")
      .eq("project_id", projectId)
      .order("updated_at", { ascending: false });

    let result = `# Project: ${project?.name || "Unknown"}\n`;
    result += `${project?.description || ""}\n\n`;
    result += `## Context Brief\n${project?.context_brief || "No brief generated yet."}\n\n`;

    if (memories && memories.length > 0) {
      result += `## Memory Entries\n`;
      for (const m of memories) {
        result += `### [${m.category}] ${m.title}\n${m.content}\n\n`;
      }
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// TOOL: Search Conversations
// ==========================================
server.tool(
  "search_conversations",
  "Search through past Claude Code conversations by keyword",
  {
    query: z.string().describe("Search query to find in conversation messages"),
    limit: z.number().optional().default(10).describe("Max results to return"),
  },
  async ({ query, limit }) => {
    // Full-text search in messages
    const { data: messages } = await supabase
      .from("messages")
      .select(`
        content,
        role,
        timestamp,
        conversation_id,
        conversations!inner(title, session_id, project_id)
      `)
      .textSearch("content", query)
      .eq("conversations.project_id", projectId)
      .limit(limit);

    if (!messages || messages.length === 0) {
      return { content: [{ type: "text" as const, text: `No results found for "${query}"` }] };
    }

    let result = `Found ${messages.length} results for "${query}":\n\n`;
    for (const msg of messages) {
      const convo = msg.conversations as unknown as { title: string; session_id: string };
      result += `--- [${msg.role}] in "${convo.title || convo.session_id}" (${new Date(msg.timestamp).toLocaleDateString()}) ---\n`;
      result += `${msg.content.slice(0, 500)}\n\n`;
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// TOOL: List Conversations
// ==========================================
server.tool(
  "list_conversations",
  "List recent conversations from the Hub",
  {
    limit: z.number().optional().default(20).describe("Max conversations to list"),
  },
  async ({ limit }) => {
    const { data: conversations } = await supabase
      .from("conversations")
      .select("id, title, session_id, message_count, last_message_at, source, tags, summary")
      .eq("project_id", projectId)
      .order("last_message_at", { ascending: false })
      .limit(limit);

    if (!conversations || conversations.length === 0) {
      return { content: [{ type: "text" as const, text: "No conversations found" }] };
    }

    let result = `${conversations.length} conversations:\n\n`;
    for (const c of conversations) {
      const date = c.last_message_at ? new Date(c.last_message_at).toLocaleDateString() : "?";
      result += `- **${c.title || c.session_id}** (${date}) — ${c.message_count} messages [${c.source}]`;
      if (c.tags.length > 0) result += ` [${c.tags.join(", ")}]`;
      result += "\n";
      if (c.summary) result += `  Summary: ${c.summary.slice(0, 200)}\n`;
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// TOOL: Read Document
// ==========================================
server.tool(
  "read_document",
  "Read a project document from the Hub by name",
  {
    name: z.string().describe("Document name (or partial match)"),
  },
  async ({ name }) => {
    const { data: docs } = await supabase
      .from("documents")
      .select("name, description, content, file_type")
      .eq("project_id", projectId)
      .ilike("name", `%${name}%`);

    if (!docs || docs.length === 0) {
      return { content: [{ type: "text" as const, text: `No document found matching "${name}"` }] };
    }

    let result = "";
    for (const doc of docs) {
      result += `# ${doc.name} (.${doc.file_type})\n`;
      if (doc.description) result += `> ${doc.description}\n\n`;
      result += doc.content + "\n\n";
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// TOOL: List Documents
// ==========================================
server.tool(
  "list_documents",
  "List all project documents in the Hub",
  {},
  async () => {
    const { data: docs } = await supabase
      .from("documents")
      .select("name, description, file_type, file_size, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (!docs || docs.length === 0) {
      return { content: [{ type: "text" as const, text: "No documents found" }] };
    }

    let result = `${docs.length} documents:\n\n`;
    for (const d of docs) {
      result += `- **${d.name}** (.${d.file_type}, ${(d.file_size / 1024).toFixed(1)}KB) — ${d.description || "No description"}\n`;
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// TOOL: Get Memory
// ==========================================
server.tool(
  "get_memory",
  "Get all memory entries or filter by category (user, feedback, project, reference)",
  {
    category: z.string().optional().describe("Filter by category: user, feedback, project, reference"),
  },
  async ({ category }) => {
    let query = supabase
      .from("memory_entries")
      .select("category, title, content, updated_at")
      .eq("project_id", projectId)
      .order("updated_at", { ascending: false });

    if (category) {
      query = query.eq("category", category);
    }

    const { data: memories } = await query;

    if (!memories || memories.length === 0) {
      return { content: [{ type: "text" as const, text: "No memory entries found" }] };
    }

    let result = `${memories.length} memory entries:\n\n`;
    for (const m of memories) {
      result += `### [${m.category}] ${m.title}\n${m.content}\n\n`;
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// TOOL: Read Conversation
// ==========================================
server.tool(
  "read_conversation",
  "Read the full messages of a specific conversation by title or session ID",
  {
    search: z.string().describe("Conversation title or session ID to search for"),
    limit: z.number().optional().default(50).describe("Max messages to return"),
  },
  async ({ search, limit }) => {
    const { data: convos } = await supabase
      .from("conversations")
      .select("id, title, session_id")
      .eq("project_id", projectId)
      .or(`title.ilike.%${search}%,session_id.ilike.%${search}%`)
      .limit(1);

    if (!convos || convos.length === 0) {
      return { content: [{ type: "text" as const, text: `No conversation found matching "${search}"` }] };
    }

    const convo = convos[0];
    const { data: messages } = await supabase
      .from("messages")
      .select("role, content, timestamp")
      .eq("conversation_id", convo.id)
      .order("message_index", { ascending: true })
      .limit(limit);

    let result = `# Conversation: ${convo.title || convo.session_id}\n\n`;
    for (const msg of messages || []) {
      const time = new Date(msg.timestamp).toLocaleTimeString();
      result += `**[${msg.role}]** (${time})\n${msg.content.slice(0, 1000)}\n\n`;
    }

    return { content: [{ type: "text" as const, text: result }] };
  }
);

// ==========================================
// Start server
// ==========================================
async function main() {
  if (!supabaseUrl || !supabaseKey || !projectId) {
    console.error("Missing required env vars: SUPABASE_URL, SUPABASE_KEY, HUB_PROJECT_ID");
    process.exit(1);
  }

  supabase = createClient(supabaseUrl, supabaseKey);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
