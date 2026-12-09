import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { callbackDestination } from "@/lib/auth/callback-destination";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = callbackDestination(request.nextUrl.searchParams.get("next"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (code && url && key) {
    const response = new NextResponse(null, {
      status: 303,
      headers: { Location: next },
    });
    const client = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value, options } of cookiesToSet) {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    });
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return response;
  }

  const failedPath =
    next === "/dashboard"
      ? "/dashboard/login?verification=invalid"
      : next === "/dashboard/update-password"
        ? "/dashboard/forgot-password?recovery=invalid"
        : "/admin/forgot-password?recovery=invalid";
  return new NextResponse(null, {
    status: 303,
    headers: { Location: failedPath, "Cache-Control": "no-store" },
  });
}
