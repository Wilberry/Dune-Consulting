import { ConnectTeamsButton } from "./connect-button";
import Link from "next/link";
import { requireAdminUser } from "@/lib/admin/auth";
import { getConnection } from "@/lib/mentorship/meetings/connection";
import {
  configureTeams,
  disconnectTeams,
  testTeamsConnection,
} from "./actions";

const messages: Record<string, string> = {
  connected: "Microsoft Teams is connected.",
  disconnected: "The saved Microsoft connection was removed.",
  connection_verified:
    "The organiser calendar is reachable and supports Teams meetings.",
  configuration:
    "Check the Microsoft tenant, application, organiser and callback configuration.",
  delegated_configuration_missing:
    "Configure the delegated Microsoft environment variables.",
  connection_change_blocked:
    "Finish or cancel meetings tied to the current organiser before changing this connection.",
  organiser_teams_unavailable:
    "The organiser calendar does not support Teams meetings. Check the mailbox and licence.",
  invalid_oauth:
    "The Microsoft connection request expired, was declined or did not match this session. Start again.",
  graph_403:
    "Microsoft Graph denied access. Review calendar permissions and tenant consent.",
  graph_404: "The organiser mailbox or calendar could not be found.",
  token_400:
    "Microsoft rejected the credentials or consent. Check the application settings or reconnect.",
  credential_key_missing:
    "Configure the server-side credential encryption key.",
  credential_decryption_failed:
    "The saved credentials could not be decrypted. Verify the encryption key or reconnect.",
};

export default async function TeamsSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string }>;
}) {
  await requireAdminUser();
  const { result } = await searchParams;
  let connection: Awaited<ReturnType<typeof getConnection>> = null;
  let unavailable = false;
  try {
    connection = await getConnection();
  } catch {
    unavailable = true;
  }
  const button =
    "bg-navy rounded-lg px-4 py-2 text-sm font-semibold text-white";
  return (
    <div className="max-w-3xl space-y-5">
      <Link
        href="/admin/mentorship"
        className="text-navy font-semibold underline"
      >
        Mentorship applications
      </Link>
      <h1 className="text-navy text-3xl font-extrabold">Microsoft Teams</h1>
      {unavailable && (
        <p role="alert">
          Connection status is unavailable. Check the Supabase server
          configuration.
        </p>
      )}
      {result && (
        <p role="status" className="border-line rounded border bg-white p-3">
          {Object.hasOwn(messages, result)
            ? messages[result]
            : "The Microsoft connection could not be verified. Check the permissions and try again."}
        </p>
      )}
      <section className="border-line space-y-4 rounded-xl border bg-white p-5">
        <h2 className="text-navy text-xl font-bold">Meeting organiser</h2>
        <p>
          {connection
            ? `${connection.organiser_label} · ${connection.mode} connection`
            : "No organiser connected."}
        </p>
        <ConnectTeamsButton
          reconnect={Boolean(connection)}
          className={button}
        />
        {connection && (
          <form action={testTeamsConnection}>
            <button className={button}>Test connection</button>
          </form>
        )}
        {connection && (
          <details>
            <summary className="text-navy cursor-pointer font-semibold">
              Disconnect
            </summary>
            <form action={disconnectTeams} className="mt-3 space-y-2">
              <p>
                Microsoft administrators can revoke the app consent or
                credentials in Microsoft Entra.
              </p>
              <button className={button}>Confirm disconnect</button>
            </form>
          </details>
        )}
      </section>
      <section className="border-line space-y-4 rounded-xl border bg-white p-5">
        <h2 className="text-navy text-xl font-bold">
          Entra application connection
        </h2>
        <p>
          Provide a consented application with calendar write access and the
          organiser mailbox object ID. Use this form again to rotate the
          application secret.
        </p>
        <form action={configureTeams} className="space-y-3">
          {[
            ["tenantId", "Tenant ID"],
            ["clientId", "Client ID"],
            ["clientSecret", "Client secret"],
            ["organiser", "Organiser object ID"],
          ].map(([field, label]) => (
            <label key={field} className="grid gap-1 font-semibold">
              {label}
              <input
                name={field}
                required
                type={field === "clientSecret" ? "password" : "text"}
                autoComplete="off"
                className="border-line rounded border p-2 font-normal"
              />
            </label>
          ))}
          <button className={button}>
            Test and save application connection
          </button>
        </form>
      </section>
    </div>
  );
}
