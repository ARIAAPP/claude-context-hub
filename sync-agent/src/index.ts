#!/usr/bin/env node

import { Command } from "commander";
import * as path from "path";
import * as os from "os";
import * as dotenv from "dotenv";
import { findJsonlFiles, parseJsonlFile } from "./parser";
import { Uploader } from "./uploader";
import { watchForChanges } from "./watcher";
import { ContextPuller } from "./context-pull";

dotenv.config();

const program = new Command();

program
  .name("claude-context-sync")
  .description("Bidirectional sync between Claude Code and Claude Context Hub")
  .version("1.0.0");

// ==========================================
// PUSH: Local conversations → Hub (Supabase)
// ==========================================
program
  .command("push")
  .description("Push local Claude Code conversations to the Hub")
  .requiredOption("--project-id <id>", "Hub project ID (UUID)")
  .option(
    "--claude-dir <path>",
    "Claude Code data directory",
    path.join(os.homedir(), ".claude", "projects")
  )
  .option("--supabase-url <url>", "Supabase URL", process.env.SUPABASE_URL)
  .option("--supabase-key <key>", "Supabase service role key", process.env.SUPABASE_KEY)
  .action(async (options) => {
    const { projectId, claudeDir, supabaseUrl, supabaseKey } = options;
    validateSupabase(supabaseUrl, supabaseKey);

    console.log("⬆ Pushing conversations to Hub...");
    console.log(`  Source: ${claudeDir}`);

    const uploader = new Uploader(supabaseUrl, supabaseKey, projectId);
    const files = findJsonlFiles(claudeDir);
    console.log(`  Found ${files.length} .jsonl files`);

    for (const file of files) {
      const conversation = parseJsonlFile(file);
      if (conversation) {
        await uploader.uploadConversation(conversation);
      }
    }

    console.log("Push complete!");
  });

// ==========================================
// PULL: Hub (Supabase) → Local CLAUDE.md + memory/
// ==========================================
program
  .command("pull")
  .description("Pull context from Hub and write to local Claude Code files (CLAUDE.md + memory/)")
  .requiredOption("--project-id <id>", "Hub project ID (UUID)")
  .option("--target-dir <path>", "Target directory for CLAUDE.md and memory/ (auto-detected if omitted)")
  .option("--supabase-url <url>", "Supabase URL", process.env.SUPABASE_URL)
  .option("--supabase-key <key>", "Supabase service role key", process.env.SUPABASE_KEY)
  .action(async (options) => {
    const { projectId, targetDir, supabaseUrl, supabaseKey } = options;
    validateSupabase(supabaseUrl, supabaseKey);

    console.log("⬇ Pulling context from Hub...");

    const puller = new ContextPuller(supabaseUrl, supabaseKey, projectId);
    await puller.pull(targetDir);
  });

// ==========================================
// SYNC: Full bidirectional sync (push + pull)
// ==========================================
program
  .command("sync")
  .description("Full bidirectional sync: push conversations to Hub, then pull context back")
  .requiredOption("--project-id <id>", "Hub project ID (UUID)")
  .option(
    "--claude-dir <path>",
    "Claude Code data directory",
    path.join(os.homedir(), ".claude", "projects")
  )
  .option("--target-dir <path>", "Target directory for CLAUDE.md (auto-detected if omitted)")
  .option("--supabase-url <url>", "Supabase URL", process.env.SUPABASE_URL)
  .option("--supabase-key <key>", "Supabase service role key", process.env.SUPABASE_KEY)
  .action(async (options) => {
    const { projectId, claudeDir, targetDir, supabaseUrl, supabaseKey } = options;
    validateSupabase(supabaseUrl, supabaseKey);

    // Step 1: Push
    console.log("⬆ Step 1/2: Pushing conversations to Hub...");
    const uploader = new Uploader(supabaseUrl, supabaseKey, projectId);
    const files = findJsonlFiles(claudeDir);
    console.log(`  Found ${files.length} .jsonl files`);

    for (const file of files) {
      const conversation = parseJsonlFile(file);
      if (conversation) {
        await uploader.uploadConversation(conversation);
      }
    }

    // Step 2: Pull
    console.log("⬇ Step 2/2: Pulling context from Hub...");
    const puller = new ContextPuller(supabaseUrl, supabaseKey, projectId);
    await puller.pull(targetDir);

    console.log("Full sync complete!");
  });

// ==========================================
// WATCH: Real-time bidirectional sync
// ==========================================
program
  .command("watch")
  .description("Watch for changes and sync in real-time (push + periodic pull)")
  .requiredOption("--project-id <id>", "Hub project ID (UUID)")
  .option(
    "--claude-dir <path>",
    "Claude Code data directory",
    path.join(os.homedir(), ".claude", "projects")
  )
  .option("--target-dir <path>", "Target directory for CLAUDE.md (auto-detected if omitted)")
  .option("--pull-interval <minutes>", "How often to pull context from Hub", "5")
  .option("--supabase-url <url>", "Supabase URL", process.env.SUPABASE_URL)
  .option("--supabase-key <key>", "Supabase service role key", process.env.SUPABASE_KEY)
  .action(async (options) => {
    const { projectId, claudeDir, targetDir, pullInterval, supabaseUrl, supabaseKey } = options;
    validateSupabase(supabaseUrl, supabaseKey);

    const uploader = new Uploader(supabaseUrl, supabaseKey, projectId);
    const puller = new ContextPuller(supabaseUrl, supabaseKey, projectId);
    const intervalMs = parseInt(pullInterval) * 60 * 1000;

    // Initial full sync
    console.log("Performing initial full sync...");

    // Push
    const files = findJsonlFiles(claudeDir);
    console.log(`  Found ${files.length} .jsonl files`);
    for (const file of files) {
      const conversation = parseJsonlFile(file);
      if (conversation) {
        await uploader.uploadConversation(conversation);
      }
    }

    // Pull
    await puller.pull(targetDir);
    console.log("Initial sync complete.\n");

    // Start watching for new conversations (push)
    watchForChanges(claudeDir, uploader);

    // Periodic pull (every N minutes)
    console.log(`Context pull scheduled every ${pullInterval} minutes`);
    setInterval(async () => {
      console.log(`\n⬇ Periodic context pull...`);
      await puller.pull(targetDir);
    }, intervalMs);
  });

function validateSupabase(url?: string, key?: string): void {
  if (!url || !key) {
    console.error("Error: SUPABASE_URL and SUPABASE_KEY must be set (env vars or CLI flags)");
    process.exit(1);
  }
}

program.parse();
