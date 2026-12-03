"use client";

import { useActionState } from "react";
import {
  createMentorshipInvitation,
  revokeMentorshipInvitation,
  type InvitationActionState,
} from "@/app/admin/(dashboard)/mentorship/actions";

const initialState: InvitationActionState = { status: "idle" };

export function MentorshipInvitation({
  applicationId,
}: {
  applicationId: string;
}) {
  const [state, action, pending] = useActionState(
    (previous: InvitationActionState, formData: FormData) =>
      formData.get("operation") === "revoke"
        ? revokeMentorshipInvitation(previous, formData)
        : createMentorshipInvitation(previous, formData),
    initialState,
  );

  return (
    <section className="border-line mt-4 rounded-lg border bg-white p-4">
      <h3 className="text-navy text-sm font-bold">Secure mentee invitation</h3>
      <p className="text-muted mt-2 text-xs leading-5">
        Generate a private 48 hour invitation code for this approved applicant.
        Creating another code invalidates the earlier one.
      </p>
      <form action={action} className="mt-3 space-y-2">
        <input type="hidden" name="applicationId" value={applicationId} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="emailInvitation" />
          Email the applicant a copy
        </label>
        <button
          type="submit"
          disabled={pending}
          className="border-navy text-navy rounded-md border px-3 py-2 text-xs font-bold disabled:opacity-60"
        >
          {pending ? "Generating…" : "Generate invitation code"}
        </button>
      </form>
      <details className="mt-3">
        <summary className="text-navy cursor-pointer text-xs font-bold">
          Revoke invitation
        </summary>
        <form action={action} className="mt-2">
          <input type="hidden" name="applicationId" value={applicationId} />
          <input type="hidden" name="operation" value="revoke" />
          <button
            disabled={pending}
            className="text-navy text-xs font-bold underline"
          >
            Confirm revocation
          </button>
        </form>
      </details>
      {state.status === "revoked" && (
        <p role="status" className="mt-3 text-sm">
          {state.message}
        </p>
      )}
      {state.status === "error" && (
        <p role="alert" className="mt-3 text-xs text-red-800">
          {state.message}
        </p>
      )}
      {state.status === "created" && (
        <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3">
          {state.delivery && (
            <p role="status" className="text-navy mb-2 text-sm">
              {state.delivery === "sent"
                ? "The email provider accepted the invitation."
                : "Email delivery is unavailable. Share the code through a verified private channel."}
            </p>
          )}
          <p className="text-navy text-xs font-bold">
            Copy now. The code will not be shown again.
          </p>
          <code className="mt-2 block text-xs break-all select-all">
            {state.code}
          </code>
          <p className="text-muted mt-2 text-xs leading-5">
            Share it directly with the intended applicant through a verified
            private channel, never in a URL or public message.
          </p>
        </div>
      )}
    </section>
  );
}
