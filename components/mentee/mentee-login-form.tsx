"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useHydrated } from "@/lib/auth/use-hydrated";
import { mentorshipPlans, type mentorshipPlan } from "@/lib/mentorship/plans";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/client";

export function MenteeLoginForm({
  initialMode = "signin",
  verificationFailed = false,
  initialPlan = "Foundation",
}: {
  initialMode?: "signin" | "signup";
  verificationFailed?: boolean;
  initialPlan?: z.infer<typeof mentorshipPlan>;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [message, setMessage] = useState<string | null>(
    verificationFailed
      ? "The verification link could not be used. Open the email in the browser you registered with or request a new link."
      : null,
  );
  const [loading, setLoading] = useState(false);
  const [legacyVerification, setLegacyVerification] =
    useState(verificationFailed);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const formData = new FormData(event.currentTarget);
    const resend =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "resend";
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (!resend && !password)) {
      setMessage("Enter a valid email and password to continue.");
      return;
    }
    if (!resend && mode === "signup" && password.length < 8) {
      setMessage("Choose a password with at least eight characters.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (resend) {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });
        setMessage(
          error?.status === 429
            ? "Too many verification requests. Try again later."
            : "If this account needs verification, check your inbox for a new link.",
        );
      } else if (mode === "signup") {
        const response = await fetch("/api/mentorship/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            name: formData.get("name"),
            phone: formData.get("phone"),
            plan: formData.get("plan"),
            website: formData.get("website"),
          }),
        });
        const result = await response.json();
        if (!response.ok) {
          setMessage(
            result.message ?? "Registration is temporarily unavailable.",
          );
        } else if (result.status === "signed-in") {
          router.replace("/dashboard");
          router.refresh();
        } else {
          setMode("signin");
          setMessage(
            "Your account and enrolment are ready. Sign in to open your dashboard.",
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          const needsVerification = error.code === "email_not_confirmed";
          setLegacyVerification(needsVerification);
          setMessage(
            needsVerification
              ? "This older account still needs email verification. Request a new link or contact Dune Consulting."
              : "The email or password is incorrect. Try again or use password recovery.",
          );
        } else {
          router.replace("/dashboard");
          router.refresh();
        }
      }
    } catch {
      setMessage("Authentication could not be reached. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      id="main-content"
      className="dune-auth-shell flex min-h-screen items-center justify-center px-5 py-12"
    >
      <div className="w-full max-w-md">
        <Link href="/" className="text-navy text-sm font-semibold underline">
          ← Dune Consulting
        </Link>
        <div className="dune-auth-card border-line mt-5 border bg-white p-6 shadow-[0_18px_50px_rgba(15,35,68,0.10)] sm:p-8">
          <p className="text-amber-text text-xs font-extrabold tracking-[0.16em] uppercase">
            Mentee Access
          </p>
          <div
            className="dune-auth-switch mt-5"
            data-mode={mode}
            role="group"
            aria-label="Account access mode"
          >
            {(["signin", "signup"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={mode === item}
                disabled={loading}
                onClick={() => {
                  setMode(item);
                  setMessage(null);
                }}
                className="text-muted min-h-11 rounded-xl px-3 text-sm font-bold disabled:opacity-60"
              >
                {item === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
          <h1 className="text-navy mt-3 text-3xl font-extrabold">
            {mode === "signin" ? "Mentee sign in" : "Create a mentee account"}
          </h1>
          <p className="text-muted mt-3 text-sm leading-6">
            {mode === "signin"
              ? "Sign in with your existing Dune Consulting account."
              : "Choose your plan and start using your dashboard as soon as you register. No payment is collected during registration."}
          </p>

          <form
            className="mt-7 space-y-5"
            method="post"
            onSubmit={handleSubmit}
            noValidate
          >
            {mode === "signup" && (
              <div className="dune-auth-extra space-y-5">
                <label className="text-navy block text-sm font-bold">
                  Full name
                  <input
                    name="name"
                    autoComplete="name"
                    maxLength={120}
                    required
                    className="border-line text-ink mt-2 w-full rounded-lg border px-4 py-3"
                  />
                </label>
                <label className="text-navy block text-sm font-bold">
                  Phone number
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={32}
                    required
                    className="border-line text-ink mt-2 w-full rounded-lg border px-4 py-3"
                  />
                </label>
                <label className="text-navy block text-sm font-bold">
                  Mentorship plan
                  <select
                    name="plan"
                    defaultValue={initialPlan}
                    className="border-line text-ink mt-2 w-full rounded-lg border bg-white px-4 py-3"
                  >
                    {mentorshipPlans.map((plan) => (
                      <option key={plan}>{plan}</option>
                    ))}
                  </select>
                </label>
                <div hidden>
                  <label>
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>
              </div>
            )}
            <div>
              <label
                htmlFor="mentee-email"
                className="text-navy text-sm font-bold"
              >
                Email address
              </label>
              <input
                id="mentee-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="border-line text-ink mt-2 w-full rounded-lg border bg-white px-4 py-3"
              />
            </div>
            <div>
              <label
                htmlFor="mentee-password"
                className="text-navy text-sm font-bold"
              >
                Password
              </label>
              <div className="relative mt-2">
                <input
                  id="mentee-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  minLength={mode === "signup" ? 8 : undefined}
                  required
                  className="border-line text-ink w-full rounded-lg border bg-white px-4 py-3 pr-20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-muted absolute top-1/2 right-3 -translate-y-1/2 text-sm hover:underline"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="min-h-0 empty:mb-0" aria-live="polite">
              {message && (
                <p
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
                  role="status"
                >
                  {message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!hydrated || loading}
              className="bg-amber text-deep-navy hover:bg-amber-hover dune-button w-full rounded-xl px-5 py-3.5 font-bold disabled:opacity-60"
            >
              {loading
                ? "Processing…"
                : mode === "signin"
                  ? "Sign in to dashboard"
                  : "Create account"}
            </button>
            {mode === "signin" && legacyVerification && (
              <button
                disabled={!hydrated || loading}
                type="submit"
                value="resend"
                className="text-navy text-sm font-semibold underline"
              >
                Resend verification email
              </button>
            )}
          </form>
          {mode === "signin" && (
            <Link
              href="/dashboard/forgot-password"
              className="text-navy mt-5 block text-sm font-semibold underline"
            >
              Forgot your password?
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
