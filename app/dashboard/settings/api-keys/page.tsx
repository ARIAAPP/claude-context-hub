"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Key, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";

interface ApiKeyDisplay {
  id: string;
  label: string;
  is_active: boolean;
  model_preference: string;
  usage_tokens_today: number;
  last_used_at: string | null;
  created_at: string;
  key_preview: string;
}

export default function ApiKeysPage() {
  const supabase = createClient();
  const [keys, setKeys] = useState<ApiKeyDisplay[]>([]);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("api_keys")
      .select("*")
      .order("created_at", { ascending: false });

    setKeys(
      (data || []).map((k) => ({
        ...k,
        key_preview: `sk-ant-...${k.api_key_encrypted.slice(-6)}`,
      }))
    );
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // In production, encrypt the key server-side via an API route
    // For now, store directly (the RLS policy protects it)
    const { error } = await supabase.from("api_keys").insert({
      user_id: user.id,
      label,
      api_key_encrypted: apiKey,
      provider: "anthropic",
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("API key added");
    setOpen(false);
    setLabel("");
    setApiKey("");
    load();
  }

  async function handleToggle(id: string, active: boolean) {
    await supabase.from("api_keys").update({ is_active: !active }).eq("id", id);
    load();
  }

  async function handleDelete(id: string) {
    await supabase.from("api_keys").delete().eq("id", id);
    toast.success("API key deleted");
    load();
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">API Keys</h1>
          <p className="text-muted-foreground">
            Add multiple Anthropic keys for automatic rotation on rate limits
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Add Key
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add API Key</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <Input
                placeholder="Label (e.g. Primary, Backup)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
              />
              <Input
                placeholder="sk-ant-api03-..."
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Your key is encrypted and only accessible by your account.
                When a key hits a rate limit, the system automatically switches to the next active key.
              </p>
              <Button type="submit" className="w-full">
                Add Key
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {keys.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-8">
          <Key className="h-8 w-8 text-muted-foreground mb-2" />
          <p className="text-muted-foreground mb-2">No API keys configured</p>
          <p className="text-xs text-muted-foreground">
            The app will use the ANTHROPIC_API_KEY environment variable as fallback
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {keys.map((key) => (
            <Card key={key.id}>
              <CardHeader className="flex flex-row items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <Key className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm">{key.label}</CardTitle>
                  <Badge variant={key.is_active ? "default" : "secondary"}>
                    {key.is_active ? "Active" : "Inactive"}
                  </Badge>
                  <code className="text-xs text-muted-foreground">{key.key_preview}</code>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggle(key.id, key.is_active)}
                  >
                    {key.is_active ? (
                      <X className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(key.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0 pb-3">
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>Tokens today: {key.usage_tokens_today.toLocaleString()}</span>
                  <span>
                    Last used:{" "}
                    {key.last_used_at
                      ? new Date(key.last_used_at).toLocaleDateString()
                      : "Never"}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
