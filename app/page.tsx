import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div className="mx-auto max-w-2xl text-center space-y-8 px-4">
        <div className="space-y-4">
          <h1 className="text-5xl font-bold tracking-tight">
            Claude Context Hub
          </h1>
          <p className="text-xl text-muted-foreground">
            Never lose context again. Centralize your Claude Code conversations,
            project memory, and documents in one place.
          </p>
        </div>

        <div className="flex items-center justify-center gap-4">
          <Link href="/signup">
            <Button size="lg">Get Started</Button>
          </Link>
          <Link href="/login">
            <Button variant="outline" size="lg">
              Sign In
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8">
          <div className="space-y-2 rounded-lg border p-4">
            <h3 className="font-semibold">Sync Conversations</h3>
            <p className="text-sm text-muted-foreground">
              Import all your Claude Code sessions automatically
            </p>
          </div>
          <div className="space-y-2 rounded-lg border p-4">
            <h3 className="font-semibold">Chat with Context</h3>
            <p className="text-sm text-muted-foreground">
              Start new chats with full project context pre-loaded
            </p>
          </div>
          <div className="space-y-2 rounded-lg border p-4">
            <h3 className="font-semibold">Access Anywhere</h3>
            <p className="text-sm text-muted-foreground">
              Work from any device with your complete context
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
