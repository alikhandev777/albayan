import "server-only";
import { publicCatalogueSitemap } from "@albayan/api-client/fetch";
import { getSettings, tags } from "./api.server";
import { enabledLocales } from "./locale";

/**
 * Pre-renders every published detail page at build time. New items published later are rendered on first request
 * (dynamicParams) and refreshed by tag revalidation — i.e. incremental static regeneration.
 */
export async function slugParams(kind: "products" | "furniture" | "projects") {
  const [settings, data] = await Promise.all([getSettings(), publicCatalogueSitemap(tags("sitemap"))]);
  return enabledLocales(settings).flatMap((locale) => data[kind].map((r) => ({ locale, slug: r.slug })));
}
