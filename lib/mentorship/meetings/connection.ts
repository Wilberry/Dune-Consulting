import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { graphRequest, MeetingError } from "./graph";

const credentialsSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("delegated"), refreshToken: z.string().min(1) }),
  z.object({
    mode: z.literal("application"),
    tenantId: z.uuid(),
    clientId: z.uuid(),
    clientSecret: z.string().min(1),
  }),
]);
export type Credentials = z.infer<typeof credentialsSchema>;

const delegatedScope = "openid offline_access User.Read Calendars.ReadWrite";

export function delegatedSettings() {
  const settings = z
    .object({
      tenant: z.uuid(),
      id: z.uuid(),
      secret: z.string().min(1),
      site: z.url({ protocol: /^https?$/ }),
    })
    .safeParse({
      tenant: process.env.MICROSOFT_TENANT_ID,
      id: process.env.MICROSOFT_CLIENT_ID,
      secret: process.env.MICROSOFT_CLIENT_SECRET,
      site: process.env.NEXT_PUBLIC_SITE_URL,
    });
  if (!settings.success)
    throw new MeetingError("delegated_configuration_missing");
  return {
    ...settings.data,
    redirectUri: new URL("/api/mentorship/teams/callback", settings.data.site)
      .href,
    scope: delegatedScope,
  };
}

function key() {
  const value = Buffer.from(
    process.env.MENTORSHIP_CREDENTIAL_KEY ?? "",
    "base64",
  );
  if (value.length !== 32) throw new MeetingError("credential_key_missing");
  return value;
}

export function encodeOAuthAttempt(
  user: string,
  state: string,
  verifier: string,
) {
  const payload = `${user}.${state}.${verifier}.${Date.now()}`;
  const signature = createHmac("sha256", key())
    .update(`mentorship-oauth:${payload}`)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function decodeOAuthAttempt(value: string | undefined) {
  if (!value || value.length > 300) return null;
  const [user, state, verifier, timestamp, signature, extra] = value.split(".");
  const age = Date.now() - Number(timestamp);
  if (
    extra ||
    !user ||
    !state ||
    !verifier ||
    !signature ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > 600_000
  )
    return null;
  const expected = createHmac("sha256", key())
    .update(`mentorship-oauth:${user}.${state}.${verifier}.${timestamp}`)
    .digest("base64url");
  const provided = Buffer.from(signature);
  if (
    provided.length !== Buffer.byteLength(expected) ||
    !timingSafeEqual(provided, Buffer.from(expected))
  )
    return null;
  return { user, state, verifier };
}

function encrypt(credentials: Credentials) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(credentials), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString(
    "base64",
  );
}

function decrypt(value: string) {
  try {
    const bytes = Buffer.from(value, "base64");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key(),
      bytes.subarray(0, 12),
    );
    decipher.setAuthTag(bytes.subarray(12, 28));
    return credentialsSchema.parse(
      JSON.parse(
        Buffer.concat([
          decipher.update(bytes.subarray(28)),
          decipher.final(),
        ]).toString("utf8"),
      ),
    );
  } catch {
    throw new MeetingError("credential_decryption_failed");
  }
}

export async function requestMicrosoftToken(
  tenant: string,
  form: Record<string, string>,
) {
  const response = await fetch(
    `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,
    {
      method: "POST",
      body: new URLSearchParams(form),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!response.ok) throw new MeetingError(`token_${response.status}`);
  return z
    .object({ access_token: z.string(), refresh_token: z.string().optional() })
    .parse(await response.json());
}

export async function getApplicationToken(
  credentials: Extract<Credentials, { mode: "application" }>,
) {
  return requestMicrosoftToken(credentials.tenantId, {
    client_id: credentials.clientId,
    client_secret: credentials.clientSecret,
    grant_type: "client_credentials",
    scope: "https://graph.microsoft.com/.default",
  });
}

export async function verifyOrganiser(token: string, path: string) {
  const calendar = z
    .object({ allowedOnlineMeetingProviders: z.array(z.string()) })
    .safeParse(
      await graphRequest(
        token,
        `${path}/calendar?$select=allowedOnlineMeetingProviders`,
      ),
    );
  if (
    !calendar.success ||
    !calendar.data.allowedOnlineMeetingProviders.includes("teamsForBusiness")
  ) {
    throw new MeetingError("organiser_teams_unavailable");
  }
}

export async function getConnection() {
  const { data, error } = await createAdminClient()
    .from("mentorship_meeting_connection")
    .select("mode,organiser_id,organiser_label,connected_at")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new MeetingError("connection_read_failed");
  return data;
}

export async function storeConnection(
  credentials: Credentials,
  organiserId: string,
  organiserLabel: string,
) {
  const { error } = await createAdminClient().rpc(
    "store_mentorship_meeting_connection",
    {
      connection_mode: credentials.mode,
      organiser: organiserId,
      label: organiserLabel,
      credentials: encrypt(credentials),
    },
  );
  if (error) throw new MeetingError("connection_change_blocked");
}

export async function getMeetingSession() {
  const db = createAdminClient();
  const { data, error } = await db
    .from("mentorship_meeting_connection")
    .select("*")
    .eq("id", true)
    .maybeSingle();
  if (error || !data) throw new MeetingError("connection_unavailable");
  const credentials = decrypt(data.encrypted_credentials);
  if (credentials.mode === "application") {
    const token = await getApplicationToken(credentials);
    return {
      token: token.access_token,
      path: `/users/${data.organiser_id}`,
      organiserId: data.organiser_id as string,
    };
  }
  const settings = delegatedSettings();
  const token = await requestMicrosoftToken(settings.tenant, {
    client_id: settings.id,
    client_secret: settings.secret,
    grant_type: "refresh_token",
    refresh_token: credentials.refreshToken,
    scope: settings.scope,
  });
  if (token.refresh_token) {
    const { error: updateError } = await db
      .from("mentorship_meeting_connection")
      .update({
        encrypted_credentials: encrypt({
          mode: "delegated",
          refreshToken: token.refresh_token,
        }),
      })
      .eq("id", true)
      .eq("encrypted_credentials", data.encrypted_credentials);
    if (updateError) throw new MeetingError("refresh_persistence_failed");
  }
  return {
    token: token.access_token,
    path: "/me",
    organiserId: data.organiser_id as string,
  };
}
