import type { NextConfig } from "next";

function getSupabaseConnectSources() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl) return [];

  try {
    const origin = new URL(supabaseUrl).origin;
    const websocketOrigin = origin
      .replace(/^https:/, "wss:")
      .replace(/^http:/, "ws:");

    return [origin, websocketOrigin];
  } catch {
    return [];
  }
}

const supabaseOrigin = getSupabaseConnectSources()[0];
const publicTestimonialPhotos = "/storage/v1/object/public/testimonial-photos/";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async redirects() {
    return [
      {
        source: "/images/portfolio/file_0000000026d882108ac29ed08e3a40ac.png",
        destination:
          "/images/portfolio/file_0000000026d882108ac29ed08e3a40ac.webp",
        permanent: true,
      },
      {
        source: "/request-quote",
        destination: "/contact?type=quote",
        permanent: true,
      },
    ];
  },
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    const isProduction = process.env.NODE_ENV === "production";
    const supabaseConnectSources = getSupabaseConnectSources();
    const connectSources = [
      "'self'",
      "https://api.resend.com",
      ...supabaseConnectSources,
    ].join(" ");
    const contentSecurityPolicy = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
      "style-src 'self' 'unsafe-inline'",
      [
        "img-src 'self' data: blob:",
        ...(supabaseOrigin
          ? [`${supabaseOrigin}${publicTestimonialPhotos}`]
          : []),
      ].join(" "),
      "font-src 'self' data:",
      `connect-src ${connectSources}`,
      "frame-src 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join("; ");
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          ...(isProduction
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
