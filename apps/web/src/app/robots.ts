import type { MetadataRoute } from "next";
import { ROBOTS_INDEX, SITE_URL } from "@/lib/config";

/** Production allows crawling; any other environment (staging, preview) disallows everything. */
export default function robots(): MetadataRoute.Robots {
  if (!ROBOTS_INDEX) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/*/quote/success"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
