/**
 * Seeds SYSTEM configuration and the brief-derived content structure.
 *  - roles & permissions are upserted (system config; safe to re-run)
 *  - brands, categories, furniture categories, content blocks and settings are inserted ONLY when absent
 *    (`ON CONFLICT DO NOTHING`), so re-running never overwrites edits made in the admin.
 *  - `--demo` adds clearly-labelled demo products for local development. Refused in production.
 */
import { sql } from "drizzle-orm";
import { createDatabase } from "./client";
import {
  brands,
  categories,
  contentBlocks,
  furnitureCategories,
  permissions,
  productCategories,
  productVariants,
  products,
  rolePermissions,
  roles,
  siteSettings,
} from "./schema/index";
import { ALL_PERMISSION_KEYS, PERMISSIONS, SYSTEM_ROLES } from "./permissions";
import { BRANDS, CATEGORIES, CONTENT_BLOCKS, DEFAULT_SETTINGS, FURNITURE } from "./seed-data";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}
const demo = process.argv.includes("--demo");
if (demo && process.env.NODE_ENV === "production") {
  console.error("Refusing to seed demo data in production.");
  process.exit(1);
}

const { db, close } = createDatabase(url, { max: 1 });

async function main() {
  await db.transaction(async (tx) => {
    await tx
      .insert(permissions)
      .values(ALL_PERMISSION_KEYS.map((key) => ({ key, description: PERMISSIONS[key] })))
      .onConflictDoUpdate({ target: permissions.key, set: { description: sql`excluded.description` } });

    for (const [key, role] of Object.entries(SYSTEM_ROLES)) {
      const [row] = await tx
        .insert(roles)
        .values({ key, name: role.name, description: role.description, isSystem: true })
        .onConflictDoUpdate({ target: roles.key, set: { name: role.name, description: role.description } })
        .returning({ id: roles.id });
      if (!row) throw new Error(`role ${key} not seeded`);
      await tx.delete(rolePermissions).where(sql`${rolePermissions.roleId} = ${row.id}`);
      await tx.insert(rolePermissions).values(role.permissions.map((p) => ({ roleId: row.id, permissionKey: p })));
    }

    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await tx.insert(siteSettings).values({ key, value }).onConflictDoNothing();
    }

    await tx.insert(brands).values(
      BRANDS.map((b, i) => ({
        slug: b.slug,
        profileGroup: b.profileGroup || null,
        nameEn: b.nameEn,
        descriptionEn: b.descriptionEn,
        status: b.status,
        internalNotes: b.internalNotes ?? null,
        manufacturerCatalogueUrl: b.manufacturerCatalogueUrl ?? null,
        sortOrder: (b.profileGroup || 99) * 10 + i,
      })),
    ).onConflictDoNothing();

    await tx.insert(categories).values(
      CATEGORIES.map((c) => ({ slug: c.slug, nameEn: c.nameEn, descriptionEn: c.descriptionEn, status: c.status, sortOrder: c.sortOrder })),
    ).onConflictDoNothing();

    await tx.insert(furnitureCategories).values(
      FURNITURE.map((f) => ({
        slug: f.slug,
        kind: f.kind,
        nameEn: f.nameEn,
        summaryEn: f.summaryEn,
        contentEn: f.content as unknown as Record<string, unknown>,
        status: "PUBLISHED" as const,
        sortOrder: f.sortOrder,
      })),
    ).onConflictDoNothing();

    for (const [key, block] of Object.entries(CONTENT_BLOCKS)) {
      await tx.insert(contentBlocks).values({ key, contentEn: block.en, status: block.status }).onConflictDoNothing();
    }

    if (demo) await seedDemo(tx as unknown as typeof db);
  });
  console.log(`Seed complete${demo ? " (with demo data)" : ""}.`);
}

/** Local-development convenience only: every demo record is prefixed so it cannot be mistaken for real data. */
async function seedDemo(tx: typeof db) {
  const [brand] = await tx.select({ id: brands.id }).from(brands).where(sql`${brands.slug} = 'borosil'`);
  const [category] = await tx.select({ id: categories.id }).from(categories).where(sql`${categories.slug} = 'glassware-plasticware'`);
  if (!brand || !category) return;
  const [p] = await tx
    .insert(products)
    .values({
      slug: "demo-beaker",
      code: "DEMO-0001",
      brandId: brand.id,
      nameEn: "[DEMO] Griffin beaker",
      shortDescriptionEn: "Demonstration record for local development only. Not a real catalogue item.",
      status: "PUBLISHED",
      verification: "VERIFIED",
      publishedAt: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: products.id });
  if (!p) return;
  await tx.insert(productCategories).values({ productId: p.id, categoryId: category.id, isPrimary: true });
  await tx.insert(productVariants).values([
    { productId: p.id, itemCode: "DEMO-0001-A", labelEn: "[DEMO] Variant A", status: "PUBLISHED", verification: "VERIFIED", sortOrder: 1 },
    { productId: p.id, itemCode: "DEMO-0001-B", labelEn: "[DEMO] Variant B", status: "PUBLISHED", verification: "VERIFIED", sortOrder: 2 },
  ]);
}

main()
  .then(() => close())
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await close();
    process.exit(1);
  });
