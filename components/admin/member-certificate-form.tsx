"use client";

import { useActionState } from "react";
import type { ClaimState } from "@/app/dashboard/actions";

export function MemberCertificateForm({
  issued,
  action,
}: {
  issued: boolean;
  action: (previous: ClaimState, form: FormData) => Promise<ClaimState>;
}) {
  const [state, submit, pending] = useActionState(action, { status: "idle" });
  const operation = issued ? "revoke" : "issue";
  return (
    <form action={submit} className="space-y-3">
      <p className="text-muted text-sm">
        {issued
          ? "Revoking this certificate invalidates its QR code and removes the mentee's download."
          : "Confirm the recipient name before issuing. Anyone who scans the QR code can see the issued name, plan, and date."}
      </p>
      <input type="hidden" name="operation" value={operation} />
      <button
        type="submit"
        disabled={pending}
        className="bg-navy min-h-11 rounded-lg px-4 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending
          ? "Saving…"
          : issued
            ? "Revoke certificate"
            : "Issue certificate"}
      </button>
      {state.message && (
        <p
          role="status"
          className={
            state.status === "error" ? "text-red-800" : "text-green-800"
          }
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
