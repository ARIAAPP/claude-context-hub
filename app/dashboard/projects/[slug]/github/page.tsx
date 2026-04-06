"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GitBranch, Folder, FileCode, ExternalLink, RefreshCw } from "lucide-react";
import Link from "next/link";

interface Repo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  private: boolean;
  updated_at: string;
}

export default function GitHubPage() {
  const supabase = createClient();
  const [repos, setRepos] = useState<Repo[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: service } = await supabase
      .from("connected_services")
      .select("access_token_encrypted")
      .eq("user_id", user.id)
      .eq("service_type", "github")
      .eq("is_active", true)
      .single();

    if (!service) {
      setConnected(false);
      setLoading(false);
      return;
    }

    setConnected(true);

    try {
      const res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=20", {
        headers: { Authorization: `Bearer ${service.access_token_encrypted}` },
      });
      const data = await res.json();
      setRepos(Array.isArray(data) ? data : []);
    } catch {
      console.error("Failed to load repos");
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <p className="text-center text-muted-foreground py-8">Loading...</p>;
  }

  if (!connected) {
    return (
      <Card className="flex flex-col items-center justify-center p-8">
        <GitBranch className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">GitHub not connected</h3>
        <p className="text-muted-foreground mb-4">
          Connect your GitHub account to browse repos and trigger deploys
        </p>
        <Link href="/dashboard/settings/integrations">
          <Button>Connect GitHub</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={load} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {repos.map((repo) => (
          <Card key={repo.id}>
            <CardHeader className="py-3">
              <div className="flex items-center gap-2">
                <Folder className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm">{repo.name}</CardTitle>
                <Badge variant={repo.private ? "secondary" : "outline"} className="text-xs">
                  {repo.private ? "Private" : "Public"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-0 pb-3 space-y-2">
              {repo.description && (
                <p className="text-xs text-muted-foreground">{repo.description}</p>
              )}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <FileCode className="h-3 w-3" />
                {repo.default_branch}
              </div>
              <a
                href={repo.html_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="gap-1 text-xs">
                  <ExternalLink className="h-3 w-3" />
                  Open on GitHub
                </Button>
              </a>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
