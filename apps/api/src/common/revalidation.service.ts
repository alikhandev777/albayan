import { Injectable } from "@nestjs/common";
import { outboxEvents, type DbExecutor } from "@albayan/database";

/**
 * Public pages are ISR-cached. When an admin changes published content we record a `web.revalidate` outbox event in
 * the SAME transaction; the outbox worker then calls the web app's revalidation endpoint after commit (with retry).
 */
@Injectable()
export class RevalidationService {
  async enqueue(tx: DbExecutor, tags: string[]): Promise<void> {
    const unique = [...new Set(tags)];
    if (unique.length === 0) return;
    await tx.insert(outboxEvents).values({ topic: "web.revalidate", payload: { tags: unique } });
  }
}

/** Cache tags used by the public web app (`fetch(..., { next: { tags } })`). Keep in sync with apps/web. */
export const CacheTags = {
  products: "products",
  product: (slug: string) => `product:${slug}`,
  brands: "brands",
  brand: (slug: string) => `brand:${slug}`,
  categories: "categories",
  category: (slug: string) => `category:${slug}`,
  furniture: "furniture",
  projects: "projects",
  project: (slug: string) => `project:${slug}`,
  content: "content",
  settings: "settings",
  sitemap: "sitemap",
} as const;
