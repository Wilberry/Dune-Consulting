"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type PasswordRecoveryState = {
  status: "idle" | "error" | "sent";
  message?: string;
};

export async function requestPasswordRecovery(
  member: boolean,
  _previous: PasswordRecoveryState,
  formData: FormData,
): Promise<PasswordRecoveryState> {
  const email = z
    .string()
    .trim()
    .email()
    .max(254)
    .safeParse(formData.get("email"));
  if (!email.success)
    return { status: "error", message: "Enter a valid email address." };

  const unavailable = {
    status: "error",
    message: "Could not send the recovery email. Try again later.",
  } as const;
  try {
    const site =
      process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin");
    if (!site) return unavailable;
    const callback = new URL("/auth/callback", site);
    if (!["http:", "https:"].includes(callback.protocol)) return unavailable;
    if (member) callback.search = "?next=/dashboard/update-password";
    const client = await createClient();
    const { error } = await client.auth.resetPasswordForEmail(email.data, {
      redirectTo: callback.href,
    });
    if (error?.status === 429) {
      return {
        status: "error",
        message:
          "Too many recovery emails have been requested. Try again later.",
      };
    }
    if (error) return unavailable;
    return {
      status: "sent",
      message:
        "If an account exists for that email, a password recovery link has been sent.",
    };
  } catch {
    return unavailable;
  }
}
