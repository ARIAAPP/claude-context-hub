import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getGitHubOAuthUrl } from "@/lib/github";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "GitHub OAuth not configured" }, { status: 500 });
  }

  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/github/callback`;
  const url = getGitHubOAuthUrl(clientId, redirectUri);

  return NextResponse.redirect(url);
}
