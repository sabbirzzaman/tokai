import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const accounts = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

// What pages may load and talk to: this site, and the accounts when they're on.
// Even if someone got a script onto a page, it couldn't call other servers.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${accounts ? " https://avatars.githubusercontent.com" : ""}`,
  "media-src 'self' blob:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  `connect-src 'self' blob: data:${isDev ? " ws:" : ""} ${accounts}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Other sites can't put a page like /link in a frame and trick people into clicking.
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
