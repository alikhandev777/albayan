import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { sql } from "drizzle-orm";
import {
  ALL_PERMISSION_KEYS,
  SYSTEM_ROLES,
  adminUserRoles,
  adminUsers,
  brands,
  categories,
  createDatabase,
  permissions,
  PERMISSIONS,
  productCategories,
  productVariants,
  products,
  rolePermissions,
  roles,
  type Database,
  type PermissionKey,
} from "@albayan/database";
import { createApp } from "../../src/bootstrap";
import { PasswordService } from "../../src/auth/password.service";
import { STORAGE } from "../../src/storage/storage.driver";
import { type LocalStorageDriver } from "../../src/storage/local.driver";
import type { Env } from "../../src/config/env";
import { TEST_DATABASE_URL, testEnv } from "./env";

/**
 * Parsed JSON response bodies are untyped in tests on purpose: the wire contract is verified separately through
 * OpenAPI + Orval, and asserting on `unknown` here would only add casts without adding safety.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export type TestContext = {
  app: NestFastifyApplication;
  env: Env;
  db: Database;
  storage: LocalStorageDriver;
  close: () => Promise<void>;
  reset: () => Promise<void>;
  req: (opts: { method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; url: string; body?: unknown; token?: string; headers?: Record<string, string>; cookies?: Record<string, string> }) => Promise<{ status: number; body: Json; headers: Record<string, Json>; cookies: Array<{ name: string; value: string }> }>;
};

export async function createTestContext(overrides: Record<string, string> = {}): Promise<TestContext> {
  const env = await testEnv(overrides);
  const app = await createApp(env, { logger: process.env.TEST_LOGGER ? true : false });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  const handle = createDatabase(TEST_DATABASE_URL, { max: 5 });
  const storage = app.get<LocalStorageDriver>(STORAGE);

  const reset = async () => {
    await handle.db.execute(sql`
      do $$ declare r record; begin
        for r in (select tablename from pg_tables where schemaname = 'public') loop
          execute 'truncate table ' || quote_ident(r.tablename) || ' restart identity cascade';
        end loop;
      end $$;`);
  };

  return {
    app,
    env,
    db: handle.db,
    storage,
    reset,
    close: async () => {
      await app.close();
      await handle.close();
    },
    async req({ method, url, body, token, headers, cookies }) {
      const res = await app.inject({
        method,
        url,
        headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(headers ?? {}) },
        ...(cookies ? { cookies } : {}),
        ...(body !== undefined ? { payload: body as object } : {}),
      });
      let parsed: unknown = res.body;
      try {
        parsed = res.body ? JSON.parse(res.body) : null;
      } catch {
        /* non-JSON body */
      }
      return {
        status: res.statusCode,
        body: parsed as Json,
        headers: res.headers,
        cookies: res.cookies.map((c) => ({ name: c.name, value: c.value })),
      };
    },
  };
}

export async function seedRbac(db: Database): Promise<void> {
  await db.insert(permissions).values(ALL_PERMISSION_KEYS.map((key) => ({ key, description: PERMISSIONS[key] }))).onConflictDoNothing();
  for (const [key, role] of Object.entries(SYSTEM_ROLES)) {
    const [row] = await db
      .insert(roles)
      .values({ key, name: role.name, description: role.description, isSystem: true })
      .onConflictDoUpdate({ target: roles.key, set: { name: role.name } })
      .returning({ id: roles.id });
    if (!row) throw new Error("role seed failed");
    await db.insert(rolePermissions).values(role.permissions.map((p) => ({ roleId: row.id, permissionKey: p }))).onConflictDoNothing();
  }
}

let passwords: PasswordService | null = null;
export const TEST_PASSWORD = "correct-horse-battery-staple";

export async function createAdmin(
  ctx: TestContext,
  opts: { email?: string; roleKey?: string; extraPermissions?: PermissionKey[] } = {},
): Promise<{ id: string; email: string; password: string }> {
  passwords ??= new PasswordService();
  const email = opts.email ?? `admin-${Math.random().toString(36).slice(2)}@example.test`;
  const [user] = await ctx.db
    .insert(adminUsers)
    .values({ email, name: "Test Admin", passwordHash: await passwords.hash(TEST_PASSWORD) })
    .returning({ id: adminUsers.id });
  if (!user) throw new Error("admin seed failed");
  const [role] = await ctx.db.select({ id: roles.id }).from(roles).where(sql`${roles.key} = ${opts.roleKey ?? "super_admin"}`);
  if (!role) throw new Error("role missing; call seedRbac first");
  await ctx.db.insert(adminUserRoles).values({ userId: user.id, roleId: role.id });
  return { id: user.id, email, password: TEST_PASSWORD };
}

export async function loginAs(ctx: TestContext, creds: { email: string; password: string }) {
  const res = await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: creds });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.accessToken as string, csrf: res.body.csrfToken as string, cookies: res.cookies, body: res.body };
}

export async function seedPublishedProduct(ctx: TestContext, opts: { withVariant?: boolean; code?: string; name?: string } = {}) {
  const [brand] = await ctx.db
    .insert(brands)
    .values({ slug: `abdos-${Math.random().toString(36).slice(2, 8)}`, nameEn: "ABDOS", status: "PUBLISHED" })
    .returning({ id: brands.id });
  const [cat] = await ctx.db
    .insert(categories)
    .values({ slug: `centrifuge-ware-${Math.random().toString(36).slice(2, 8)}`, nameEn: "Centrifuge ware", status: "PUBLISHED" })
    .returning({ id: categories.id });
  const [product] = await ctx.db
    .insert(products)
    .values({
      slug: `conical-tubes-${Math.random().toString(36).slice(2, 8)}`,
      code: opts.code ?? `TEST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      brandId: brand!.id,
      nameEn: opts.name ?? "Test 15 mL conical centrifuge tubes",
      status: "PUBLISHED",
      verification: "VERIFIED",
    })
    .returning({ id: products.id, code: products.code });
  await ctx.db.insert(productCategories).values({ productId: product!.id, categoryId: cat!.id, isPrimary: true });
  let variantId: string | null = null;
  if (opts.withVariant) {
    const [v] = await ctx.db
      .insert(productVariants)
      .values({
        productId: product!.id,
        itemCode: `VAR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        labelEn: "Sterile, rack of 25",
        sterility: "Sterile",
        packSize: "25",
        status: "PUBLISHED",
        verification: "VERIFIED",
      })
      .returning({ id: productVariants.id });
    variantId = v!.id;
  }
  return { brandId: brand!.id, categoryId: cat!.id, productId: product!.id, productCode: product!.code!, variantId };
}

/** Walks the real presigned lifecycle: authorize -> PUT (to the storage stand-in) -> finalize. */
export async function uploadFile(
  ctx: TestContext,
  file: { filename: string; mimeType: string; bytes: Buffer },
  purpose = "PRODUCT_LIST",
) {
  const auth = await ctx.req({
    method: "POST",
    url: "/api/v1/uploads/authorize",
    body: { filename: file.filename, mimeType: file.mimeType, sizeBytes: file.bytes.length, purpose },
  });
  if (auth.status !== 201) throw new Error(`authorize failed ${auth.status} ${JSON.stringify(auth.body)}`);
  const u = new URL(auth.body.upload.url);
  const key = u.pathname.replace("/api/v1/dev-storage/private/", "");
  const put = await ctx.app.inject({
    method: "PUT",
    url: `${u.pathname}${u.search}`,
    headers: { "content-type": file.mimeType },
    payload: file.bytes,
  });
  if (put.statusCode !== 200) throw new Error(`PUT failed ${put.statusCode} ${put.body}`);
  void key;
  const fin = await ctx.req({ method: "POST", url: `/api/v1/uploads/${auth.body.uploadId}/finalize`, body: { uploadToken: auth.body.uploadToken } });
  return { auth, fin, uploadId: auth.body.uploadId as string, uploadToken: auth.body.uploadToken as string };
}

export const PDF_BYTES = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(200, 0x20)]);

export function validLabRfq(overrides: Record<string, unknown> = {}) {
  return {
    type: "LAB_PRODUCTS",
    locale: "en",
    contact: { name: "Salman Test", city: "Jeddah", phone: "0551234567", email: "BUYER@Example.com" },
    privacyAccepted: true,
    privacyNoticeVersion: "2026-01",
    items: [{ manualName: "Pipette tips 200 µL", manualCode: "PT-200", quantity: 10, unit: "pack", quantityBasis: "PACK" }],
    ...overrides,
  };
}

export const uuidKey = () => crypto.randomUUID();

/** Drizzle wraps driver errors; assert on the underlying Postgres message (constraint / trigger text). */
export async function expectPgError(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  const { asPgError } = await import("../../src/common/pg-error");
  try {
    await promise;
  } catch (err) {
    const pg = asPgError(err);
    const text = `${pg?.message ?? ""} ${pg?.constraint_name ?? ""}`;
    if (!pg || !pattern.test(text)) throw new Error(`Expected Postgres error matching ${pattern}, got: ${text || String(err)}`);
    return;
  }
  throw new Error(`Expected Postgres error matching ${pattern}, but the statement succeeded`);
}
