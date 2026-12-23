import { existsSync } from "node:fs";
import path from "node:path";

const EXT = ["jpg", "jpeg", "webp", "png"];

/**
 * Real photographs supplied by the business live in `apps/web/public/images/<name>.<ext>`.
 * Returns the public URL when the file exists, otherwise null so the layout falls back to its plain version.
 * Names: hero, hero-side, lab-products, furniture.
 */
export function sitePhoto(name: string): string | null {
  for (const e of EXT) {
    if (existsSync(path.join(process.cwd(), "public", "images", `${name}.${e}`))) return `/images/${name}.${e}`;
  }
  return null;
}
