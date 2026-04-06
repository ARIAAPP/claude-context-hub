import chokidar from "chokidar";
import { parseJsonlFile } from "./parser";
import { Uploader } from "./uploader";

export function watchForChanges(
  claudeDir: string,
  uploader: Uploader
): void {
  console.log(`Watching for changes in: ${claudeDir}`);

  const watcher = chokidar.watch(`${claudeDir}/**/*.jsonl`, {
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 2000,
      pollInterval: 500,
    },
  });

  watcher.on("add", async (filePath) => {
    console.log(`New file detected: ${filePath}`);
    const conversation = parseJsonlFile(filePath);
    if (conversation) {
      await uploader.uploadConversation(conversation);
    }
  });

  watcher.on("change", async (filePath) => {
    console.log(`File changed: ${filePath}`);
    const conversation = parseJsonlFile(filePath);
    if (conversation) {
      await uploader.uploadConversation(conversation);
    }
  });

  watcher.on("error", (error) => {
    console.error("Watcher error:", error);
  });

  console.log("Watching for changes... (Ctrl+C to stop)");
}
