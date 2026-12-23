import type { MetadataRoute } from "next";
import { publicCatalogueSitemap } from "@albayan/api-client/fetch";
import { getSettings, tags } from "@/lib/api.server";
import { SITE_URL } from "@/lib/config";
import { enabledLocales } from "@/lib/locale";

/** Built from PUBLISHED data only, with an hreflang alternate for every approved locale. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, data] = await Promise.all([getSettings(), publicCatalogueSitemap(tags("sitemap"))]);
  const locales = enabledLocales(settings);
  const entry = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}/${locales[0]}${path}`,
    ...(lastModified ? { lastModified } : {}),
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${SITE_URL}/${l}${path}`])) },
  });
  const statics = ["", "/lab-products", "/furniture", "/brands", "/projects", "/about", "/contact", "/quote", "/products"].map((p) => entry(p));
  return [
    ...statics,
    ...data.products.map((p) => entry(`/products/${p.slug}`, p.updatedAt)),
    ...data.brands.map((b) => entry(`/brands/${b.slug}`, b.updatedAt)),
    ...data.categories.map((c) => entry(`/lab-products/${c.slug}`, c.updatedAt)),
    ...data.furniture.map((f) => entry(`/furniture/${f.slug}`, f.updatedAt)),
    ...data.projects.map((p) => entry(`/projects/${p.slug}`, p.updatedAt)),
  ];
}
