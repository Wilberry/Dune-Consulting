import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAdminUser } from "@/lib/admin/auth";
import {
  delegatedSettings,
  encodeOAuthAttempt,
} from "@/lib/mentorship/meetings/connection";

export async function POST(request: NextRequest) {
  const admin = await requireAdminUser();
  try {
    const settings = delegatedSettings();
    if (
      request.headers.get("origin") !== new URL(settings.redirectUri).origin
    ) {
      return new NextResponse(null, { status: 403 });
    }
    const supabase = await createClient();
    const { data: allowed, error } = await supabase.rpc(
      "reserve_mentorship_attempt",
      { action_kind: "oauth" },
    );
    if (error || !allowed)
      return NextResponse.json({ error: "Retry later" }, { status: 429 });
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const location = new URL(
      `https://login.microsoftonline.com/${settings.tenant}/oauth2/v2.0/authorize`,
    );
    location.search = new URLSearchParams({
      client_id: settings.id,
      response_type: "code",
      response_mode: "query",
      redirect_uri: settings.redirectUri,
      scope: settings.scope,
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    const response = NextResponse.json(
      { location: location.href },
      { headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(
      "dune-teams-oauth",
      encodeOAuthAttempt(admin.id, state, verifier),
      {
        httpOnly: true,
        secure: request.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/api/mentorship/teams/callback",
        maxAge: 600,
      },
    );
    return response;
  } catch {
    return NextResponse.json(
      { error: "Microsoft application configuration is unavailable." },
      { status: 503 },
    );
  }
}
