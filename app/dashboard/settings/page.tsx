"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import Link from "next/link";
import { Key, Plug, User, Terminal, MessageCircle, Cpu, Monitor } from "lucide-react";

export default function SettingsPage() {
  const supabase = createClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setEmail(user.email || "");
        setFullName(user.user_metadata?.full_name || "");
      }
    });
  }, [supabase]);

  async function handleUpdateProfile() {
    setLoading(true);
    const { error } = await supabase.auth.updateUser({
      data: { full_name: fullName },
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Profile updated");
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-5 w-5" />
            <CardTitle>Profile</CardTitle>
          </div>
          <CardDescription>Your account information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <Input value={email} disabled />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Full Name</label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <Button onClick={handleUpdateProfile} disabled={loading}>
            {loading ? "Saving..." : "Save"}
          </Button>
        </CardContent>
      </Card>

      <Separator />

      {/* Chat Modes */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Chat Modes</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Choose how you want to interact with Claude. All conversations are synced to the Hub regardless of the mode.
        </p>
        <div className="grid gap-4">
          <Card className="border-primary">
            <CardHeader className="flex flex-row items-center gap-3">
              <Terminal className="h-6 w-6 text-primary" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">Claude Code (Terminal & Desktop App)</CardTitle>
                  <Badge>Active</Badge>
                </div>
                <CardDescription>
                  Continue using Claude Code as usual — from the terminal, VS Code, or the desktop app.
                  The Sync Agent uploads all your conversations to the Hub automatically.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="bg-muted rounded-md p-3 font-mono text-xs">
                <p className="text-muted-foreground mb-1"># Install & run the sync agent:</p>
                <p>cd sync-agent && npm install</p>
                <p>npm run dev -- sync --project-id YOUR_PROJECT_ID</p>
                <p className="text-muted-foreground mt-1"># Or watch mode (real-time sync):</p>
                <p>npm run dev -- watch --project-id YOUR_PROJECT_ID</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center gap-3">
              <Cpu className="h-6 w-6" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">API Key (Direct)</CardTitle>
                  <Badge variant="outline">Available</Badge>
                </div>
                <CardDescription>
                  Chat directly in the Hub using your Anthropic API key.
                  Supports multi-key rotation and streaming. Pay per token.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Link href="/dashboard/settings/api-keys">
                <Button variant="outline" size="sm">Configure API Keys</Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="opacity-75">
            <CardHeader className="flex flex-row items-center gap-3">
              <Monitor className="h-6 w-6 text-muted-foreground" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">Claude Subscription (Pro/Team)</CardTitle>
                  <Badge variant="secondary">Coming Soon</Badge>
                </div>
                <CardDescription>
                  Use your existing Claude Pro or Team subscription to chat.
                  Waiting for Anthropic to open OAuth access for third-party apps.
                </CardDescription>
              </div>
            </CardHeader>
          </Card>
        </div>
      </div>

      <Separator />

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/dashboard/settings/api-keys">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                <CardTitle className="text-lg">API Keys</CardTitle>
              </div>
              <CardDescription>
                Manage your Anthropic API keys for multi-key rotation
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/dashboard/settings/integrations">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Plug className="h-5 w-5" />
                <CardTitle className="text-lg">Integrations</CardTitle>
              </div>
              <CardDescription>
                Connect GitHub, Vercel, and other services
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
