"use client";

import { useActionState } from "react";
import type { ClaimState } from "@/app/dashboard/actions";
import { upgradeOptions } from "@/lib/mentorship/plans";

export function PlanUpgradeForm({
  current,
  action,
  staff = false,
}: {
  current: string | null;
  action: (previous: ClaimState, form: FormData) => Promise<ClaimState>;
  staff?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, { status: "idle" });
  const plans = upgradeOptions(current);
  return (
    <div className="space-y-3">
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
      {plans.length === 0 ? (
        <p className="text-muted text-sm">
          {staff
            ? "This member is on the highest plan."
            : "You're on the highest mentorship plan."}
        </p>
      ) : (
        <form action={submit} className="flex flex-wrap items-end gap-3">
          <label className="text-navy grid min-w-0 flex-1 gap-1 text-sm font-semibold sm:flex-none">
            Upgrade to
            <select
              name="plan"
              className="border-line min-h-11 rounded-lg border bg-white px-3"
              disabled={pending}
            >
              {plans.map((plan) => (
                <option key={plan}>{plan}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={pending}
            className="bg-navy min-h-11 rounded-lg px-4 text-sm font-bold text-white disabled:opacity-60"
          >
            {pending
              ? "Upgrading…"
              : staff
                ? "Upgrade without payment"
                : "Upgrade plan"}
          </button>
        </form>
      )}
    </div>
  );
}
