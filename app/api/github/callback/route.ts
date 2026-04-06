import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { exchangeCodeForToken } from "@/lib/github";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(
      new URL("/dashboard/settings/integrations?error=no_code", request.url)
    );
  }

  try {
    const token = await exchangeCodeForToken(
      code,
      process.env.GITHUB_CLIENT_ID!,
      process.env.GITHUB_CLIENT_SECRET!
    );

    // Get GitHub user info
    const ghUserRes = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const ghUser = await ghUserRes.json();

    // Store the connection (token stored as-is for now; in production use encryption)
    await supabase.from("connected_services").upsert(
      {
        user_id: user.id,
        service_type: "github",
        service_name: ghUser.login,
        access_token_encrypted: token,
        metadata: {
          username: ghUser.login,
          avatar_url: ghUser.avatar_url,
          name: ghUser.name,
        },
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,service_type" }
    );

    return NextResponse.redirect(
      new URL("/dashboard/settings/integrations?success=github", request.url)
    );
  } catch (error) {
    console.error("GitHub OAuth error:", error);
    return NextResponse.redirect(
      new URL("/dashboard/settings/integrations?error=auth_failed", request.url)
    );
  }
}
