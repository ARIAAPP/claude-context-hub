"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GitBranch, Cloud, Server, Database, Check, ExternalLink } from "lucide-react";

interface Service {
  id: string;
  service_type: string;
  service_name: string;
  is_active: boolean;
  metadata: Record<string, string>;
  updated_at: string;
}

const INTEGRATIONS = [
  {
    type: "github",
    name: "GitHub",
    description: "Connect repos, browse code, create commits, trigger deploys",
    icon: GitBranch,
    available: true,
  },
  {
    type: "vercel",
    name: "Vercel",
    description: "Auto-deploy your projects",
    icon: Cloud,
    available: false,
  },
  {
    type: "cloudflare",
    name: "Cloudflare",
    description: "CDN, DNS, and edge deployment",
    icon: Cloud,
    available: false,
  },
  {
    type: "hetzner",
    name: "Hetzner",
    description: "Self-hosted server management",
    icon: Server,
    available: false,
  },
  {
    type: "supabase",
    name: "Supabase",
    description: "Database and auth management",
    icon: Database,
    available: false,
  },
];

export default function IntegrationsPage() {
  const supabase = createClient();
  const [services, setServices] = useState<Service[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("connected_services")
      .select("*")
      .eq("is_active", true);
    setServices(data || []);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  function getConnected(type: string): Service | undefined {
    return services.find((s) => s.service_type === type);
  }

  async function handleDisconnect(id: string) {
    await supabase.from("connected_services").delete().eq("id", id);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Integrations</h1>
        <p className="text-muted-foreground">
          Connect external services to enhance your workflow
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {INTEGRATIONS.map((integration) => {
          const connected = getConnected(integration.type);
          return (
            <Card key={integration.type}>
              <CardHeader className="flex flex-row items-center gap-3">
                <integration.icon className="h-8 w-8 text-muted-foreground" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg">{integration.name}</CardTitle>
                    {connected && (
                      <Badge className="gap-1">
                        <Check className="h-3 w-3" />
                        Connected
                      </Badge>
                    )}
                    {!integration.available && (
                      <Badge variant="outline">Coming Soon</Badge>
                    )}
                  </div>
                  <CardDescription>{integration.description}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {connected ? (
                  <div className="space-y-2">
                    <p className="text-sm">
                      Connected as <span className="font-medium">{connected.service_name}</span>
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDisconnect(connected.id)}
                      >
                        Disconnect
                      </Button>
                    </div>
                  </div>
                ) : integration.available ? (
                  <a href="/api/github/auth">
                    <Button className="gap-2">
                      <ExternalLink className="h-4 w-4" />
                      Connect {integration.name}
                    </Button>
                  </a>
                ) : (
                  <Button disabled variant="outline">
                    Coming Soon
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
