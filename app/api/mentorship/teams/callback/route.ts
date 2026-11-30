import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin/auth";
import {
  delegatedSettings,
  decodeOAuthAttempt,
  requestMicrosoftToken,
  storeConnection,
  verifyOrganiser,
} from "@/lib/mentorship/meetings/connection";
import { graphRequest, MeetingError } from "@/lib/mentorship/meetings/graph";

export async function GET(request: NextRequest) {
  const admin = await requireAdminUser();
  const respond = (result: string) => {
    const response = new NextResponse(null, {
      status: 303,
      headers: {
        Location: `/admin/mentorship/teams?result=${encodeURIComponent(result)}`,
        "Cache-Control": "no-store",
      },
    });
    response.cookies.set("dune-teams-oauth", "", {
      path: "/api/mentorship/teams/callback",
      maxAge: 0,
    });
    return response;
  };
  let attempt: ReturnType<typeof decodeOAuthAttempt>;
  try {
    attempt = decodeOAuthAttempt(
      request.cookies.get("dune-teams-oauth")?.value,
    );
  } catch {
    return respond("credential_key_missing");
  }
  const { user, state: expected, verifier } = attempt ?? {};
  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  if (
    user !== admin.id ||
    !expected ||
    !verifier ||
    !state ||
    !code ||
    Buffer.byteLength(state) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(state), Buffer.from(expected))
  ) {
    return respond("invalid_oauth");
  }
  try {
    const settings = delegatedSettings();
    const token = await requestMicrosoftToken(settings.tenant, {
      client_id: settings.id,
      client_secret: settings.secret,
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      redirect_uri: settings.redirectUri,
      scope: settings.scope,
    });
    if (!token.refresh_token) throw new MeetingError("refresh_token_missing");
    const account = z
      .object({ id: z.uuid(), userPrincipalName: z.string() })
      .parse(
        await graphRequest(
          token.access_token,
          "/me?$select=id,userPrincipalName",
        ),
      );
    await verifyOrganiser(token.access_token, "/me");
    await storeConnection(
      { mode: "delegated", refreshToken: token.refresh_token },
      account.id,
      account.userPrincipalName,
    );
    return respond("connected");
  } catch (error) {
    return respond(
      error instanceof MeetingError ? error.code : "provider_unavailable",
    );
  }
}
