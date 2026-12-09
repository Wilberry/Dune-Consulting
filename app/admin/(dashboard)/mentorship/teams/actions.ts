"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getApplicationToken,
  getMeetingSession,
  storeConnection,
  verifyOrganiser,
} from "@/lib/mentorship/meetings/connection";
import { MeetingError } from "@/lib/mentorship/meetings/graph";

const credentials = z.object({
  tenantId: z.uuid(),
  clientId: z.uuid(),
  clientSecret: z.string().min(1).max(2048),
  organiser: z.uuid(),
});

function result(value: string): never {
  redirect(`/admin/mentorship/teams?result=${encodeURIComponent(value)}`);
}

export async function configureTeams(form: FormData) {
  await requireAdminUser();
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) result("configuration");
  const { organiser, ...fields } = parsed.data;
  const connection = { mode: "application" as const, ...fields };
  try {
    const token = await getApplicationToken(connection);
    await verifyOrganiser(token.access_token, `/users/${organiser}`);
    await storeConnection(connection, organiser, organiser);
  } catch (error) {
    result(error instanceof MeetingError ? error.code : "provider_unavailable");
  }
  result("connected");
}

export async function disconnectTeams() {
  await requireAdminUser();
  const { error } = await createAdminClient().rpc(
    "disconnect_mentorship_meeting_connection",
  );
  result(error ? "connection_change_blocked" : "disconnected");
}

export async function testTeamsConnection() {
  await requireAdminUser();
  try {
    const session = await getMeetingSession();
    await verifyOrganiser(session.token, session.path);
  } catch (error) {
    result(error instanceof MeetingError ? error.code : "provider_unavailable");
  }
  result("connection_verified");
}
