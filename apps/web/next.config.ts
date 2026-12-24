import type { NextConfig } from "next";

const apiOrigin = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const cdn = process.env.R2_PUBLIC_BASE_URL ? new URL(process.env.R2_PUBLIC_BASE_URL) : null;
const isProd = process.env.NODE_ENV === "production";
// RFQ attachments are PUT straight from the browser to presigned URLs: Cloudflare R2
// (https://<bucket>.<account>.r2.cloudflarestorage.com) or Neon Object Storage (https://<branch>.storage.<cell>.<region>.aws.neon.tech).
const uploadOrigin = "https://*.r2.cloudflarestorage.com https://*.aws.neon.tech";

// Next's own bootstrap uses inline scripts, so a strict nonce-based script-src would force every page to render
// dynamically and defeat ISR. Everything else is locked down.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${cdn ? cdn.origin : ""} ${apiOrigin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} ${uploadOrigin} ${cdn ? cdn.origin : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@albayan/ui", "@albayan/i18n", "@albayan/api-client", "@albayan/validation"],
  images: {
    remotePatterns: [
      ...(cdn ? [{ protocol: cdn.protocol.replace(":", "") as "http" | "https", hostname: cdn.hostname, ...(cdn.port ? { port: cdn.port } : {}) }] : []),
      { protocol: "http", hostname: "localhost", port: "4000" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
