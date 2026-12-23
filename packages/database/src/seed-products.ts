/**
 * Starter catalogue built ONLY from the product lists in the company profile (brief sections 05 and 06):
 * product type + brand + category. No item codes, pack sizes, specifications, compatibility, stock or images are
 * invented; those are added in the admin as they are verified. Idempotent: existing slugs are never touched.
 *   pnpm db:seed:products
 */
import { and, eq, sql } from "drizzle-orm";
import { createDatabase } from "./client";
import { brands, categories, productCategories, products } from "./schema/index";

const G = "glassware-plasticware";
const L = "liquid-handling-sample-preparation";
const C = "chromatography-filtration";
const W = "water-food-testing";
const A = "analytical-instruments-weighing";
const H = "heating-cooling-cleaning";
const M = "microbiology-life-sciences";

// [brand slug, category slug, product names]
const CATALOGUE: Array<[string, string, string[]]> = [
  ["borosil", G, ["Volumetric flasks", "Beakers", "Measuring cylinders", "Laboratory bottles with caps", "Conical flasks"]],
  ["borosil", M, ["Microbiology glassware"]],
  ["borosil", H, ["Electric glass dryer"]],
  ["apera-instruments", W, ["Pocket pH meter", "Portable pH meter", "Benchtop pH meter", "Conductivity meter", "TDS meter", "Portable dissolved oxygen meter", "Benchtop dissolved oxygen meter", "Portable turbidity meter", "Water hardness test kit", "Multiparameter meter"]],
  ["dlab", L, ["Bottle-top dispenser", "Digital burette", "Electronic pipette", "Pipette controller", "High-speed centrifuge", "Vortex mixer", "Laboratory shaker", "Tube roller", "Microplate mixer", "Dry bath", "SafeVac aspiration system", "Homogenizer"]],
  ["dlab", H, ["Magnetic stirrer", "Hotplate stirrer", "Overhead stirrer"]],
  ["nabertherm", H, ["Economy muffle furnace", "Muffle furnace"]],
  ["alwsci", C, ["HPLC vials", "GC headspace vials", "TOC vials", "Crimp caps", "COD tubes", "Clear sample bottles", "Amber sample bottles", "Manual crimper", "Decrimper", "GL45 safety cap", "Mobile-phase cap"]],
  ["ohaus", A, ["Analytical balance", "Precision balance", "Industrial balance", "Moisture balance", "Counting scale", "Calibration weights"]],
  ["sterlitech", C, ["Filtration system", "Filter holder", "Solvent filtration apparatus", "Multi-branch manifold", "MCE membrane filters", "Syringe filters"]],
  ["atago", W, ["PAL series pocket refractometer", "Digital refractometer", "Digital salt meter", "Combined Brix and salt meter", "Pocket Brix and acidity meter", "Frying oil monitor"]],
  ["atago", A, ["Polarimeter"]],
  ["ika", H, ["Magnetic stirrer", "Overhead stirrer", "Heating bath", "Hot plate", "Thermostat"]],
  ["ika", L, ["Shaker", "Disperser", "Mill", "Centrifuge", "Pipette"]],
  ["ika", A, ["Calorimeter"]],
  ["ika", M, ["Rotary evaporator", "Laboratory reactor"]],
  ["benchmark-scientific", M, ["Shaking incubator", "PCR workstation", "Loop sterilizer", "Glass bead sterilizer"]],
  ["benchmark-scientific", L, ["BeadBlaster 24 microtube homogenizer", "Ultrasonic homogenizer", "Ball mill homogenizer", "Refrigerated high-speed centrifuge", "Microcentrifuge"]],
  ["testo", "industrial-measurement", ["Wall-mounted thermometer", "Digital indoor thermohygrometer", "Infrared thermometer", "Steam thermometer", "Handheld thermometer", "Data logger"]],
  ["witeg", H, ["Water bath", "Circulating water bath", "Ultrasonic cleaner", "Drying oven"]],
  ["witeg", M, ["Autoclave", "Incubator"]],
  ["witeg", A, ["Moisture analyzer"]],
  ["optika", M, ["Educational microscope", "Laboratory microscope", "Digital microscope", "Industrial microscope"]],
  ["biobase", M, ["Biological safety cabinet", "Laminar flow unit", "Colony counter", "Biological air sampler", "UV cabinet", "Anaerobic jar", "Incubator", "Autoclave"]],
  ["biobase", H, ["Laboratory refrigerator", "Drying oven"]],
  ["biobase", A, ["Electronic precision balance", "Analytical balance"]],
  ["biobase", "lab-furniture-safety", ["Fume hood"]],
];

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const { db, close } = createDatabase(url, { max: 1 });
  try {
    const brandRows = await db.select({ id: brands.id, slug: brands.slug, status: brands.status }).from(brands);
    const catRows = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
    const brandBy = new Map(brandRows.map((b) => [b.slug, b]));
    const catBy = new Map(catRows.map((c) => [c.slug, c.id]));
    let added = 0;
    await db.transaction(async (tx) => {
      for (const [brandSlug, catSlug, names] of CATALOGUE) {
        const brand = brandBy.get(brandSlug);
        const catId = catBy.get(catSlug);
        if (!brand || !catId) throw new Error(`Missing brand/category: ${brandSlug}/${catSlug}. Run pnpm db:seed first.`);
        for (const name of names) {
          const slug = slugify(`${brandSlug}-${name}`);
          const [row] = await tx
            .insert(products)
            .values({
              slug, nameEn: name, brandId: brand.id, status: "PUBLISHED", verification: "VERIFIED", publishedAt: new Date(),
              internalNotes: "Starter record from the company profile (type, brand, category only). Add item codes, specifications, images and data sheets in the admin.",
            })
            .onConflictDoNothing({ target: products.slug })
            .returning({ id: products.id });
          if (!row) continue;
          added++;
          const hasPrimary = await tx.select({ n: sql<number>`count(*)::int` }).from(productCategories).where(and(eq(productCategories.productId, row.id), eq(productCategories.isPrimary, true)));
          await tx.insert(productCategories).values({ productId: row.id, categoryId: catId, isPrimary: (hasPrimary[0]?.n ?? 0) === 0 });
        }
      }
    });
    console.log(`Starter catalogue: ${added} products added.`);
  } finally {
    await close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
