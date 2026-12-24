import type { NextConfig } from "next";

const api = (process.env.NEXT_PUBLIC_ADMIN_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
/**
 * When the admin and API live on different sites (e.g. two *.vercel.app projects, which browsers treat as separate
 * sites), the API's HttpOnly refresh cookie would be a third-party cookie and Safari/Chrome block it. Setting
 * ADMIN_API_PROXY_TARGET to the API's URL proxies /api/v1/* through the admin's own origin, so the cookie is first-party.
 * In that mode set NEXT_PUBLIC_ADMIN_API_URL to the admin's own URL. Leave it unset when both share one domain.
 */
const proxyTarget = (process.env.ADMIN_API_PROXY_TARGET ?? "").replace(/\/$/, "");

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@albayan/ui", "@albayan/i18n", "@albayan/api-client", "@albayan/validation"],
  images: { unoptimized: true },
  async rewrites() {
    return proxyTarget ? [{ source: "/api/v1/:path*", destination: `${proxyTarget}/api/v1/:path*` }] : [];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // The admin must never appear in search results, previews or caches.
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Content-Security-Policy",
            value: ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: ${api} https:`, `connect-src 'self' ${api} https:`, "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"].join("; "),
          },
        ],
      },
    ];
  },
};
export default config;
