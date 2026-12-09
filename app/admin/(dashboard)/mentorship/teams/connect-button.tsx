"use client";

import { useState } from "react";

export function ConnectTeamsButton({
  reconnect,
  className,
}: {
  reconnect: boolean;
  className: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function connect() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/mentorship/teams/connect", {
        method: "POST",
      });
      if (!response.ok) {
        setError(
          response.status === 429
            ? "Too many connection attempts. Try again in a few minutes."
            : "Microsoft connection is unavailable. Review the application configuration.",
        );
        return;
      }
      const body = await response.json();
      const destination = new URL(body.location);
      if (destination.origin !== "https://login.microsoftonline.com")
        throw new Error("Invalid consent destination");
      window.location.assign(destination.href);
    } catch {
      setError("Microsoft sign-in could not be opened. Try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        className={className}
        onClick={connect}
        disabled={pending}
      >
        {pending
          ? "Opening Microsoft sign-in…"
          : reconnect
            ? "Reconnect Microsoft account"
            : "Connect Microsoft account"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
