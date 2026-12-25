"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import {
  requestPasswordRecovery,
  type PasswordRecoveryState,
} from "@/lib/auth/password-recovery";

const initialState: PasswordRecoveryState = { status: "idle" };

export function ForgotPasswordForm({ member = false }: { member?: boolean }) {
  const [state, action, pending] = useActionState(
    requestPasswordRecovery.bind(null, member),
    initialState,
  );

  return (
    <div className="dune-auth-shell flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Brand logoClassName="h-12 w-auto" textClassName="text-lg" />
        </div>

        <div className="dune-auth-card border-line border bg-white p-6 shadow-[0_18px_50px_rgba(15,35,68,0.10)] sm:p-8">
          <p className="text-amber-text text-xs font-extrabold tracking-[0.16em] uppercase">
            {member ? "Member account" : "Staff Recovery"}
          </p>
          <h1 className="text-navy mt-3 text-3xl font-extrabold">
            Forgot your password?
          </h1>
          <p className="text-muted mt-3 text-sm leading-6">
            Enter your {member ? "account" : "staff"} email. We will send a
            secure recovery link if the account exists.
          </p>

          <form className="mt-7 space-y-5" action={action} noValidate>
            <div>
              <label htmlFor="email" className="text-navy text-sm font-bold">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="border-line text-ink mt-2 w-full rounded-lg border bg-white px-4 py-3"
              />
            </div>

            <div className="min-h-0 empty:mb-0" aria-live="polite">
              {state.status === "error" && (
                <p
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                  role="alert"
                >
                  {state.message}
                </p>
              )}
              {state.status === "sent" && (
                <p
                  className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
                  role="status"
                >
                  {state.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={pending}
              className="bg-amber text-deep-navy hover:bg-amber-hover dune-button w-full rounded-xl px-5 py-3.5 font-bold disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Sending…" : "Send recovery link"}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link
              href={member ? "/dashboard/login" : "/admin/login"}
              className="text-amber-text text-sm font-semibold hover:underline"
            >
              {member ? "Back to member sign in" : "Back to admin sign in"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
