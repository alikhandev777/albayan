import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { SignJWT, generateKeyPair } from "jose";
import { adminUsers, refreshSessions } from "@albayan/database";
import { createAdmin, createTestContext, loginAs, seedRbac, type TestContext } from "./helpers/context";

let ctx: TestContext;
const ORIGIN = "http://localhost:3001";

beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.close());
beforeEach(async () => {
  await ctx.reset();
  await seedRbac(ctx.db);
});

const cookieHeader = (cookies: Array<{ name: string; value: string }>) => Object.fromEntries(cookies.map((c) => [c.name, c.value]));
const refreshWith = (s: { csrf: string; cookies: Array<{ name: string; value: string }> }, csrfOverride?: string) =>
  ctx.req({
    method: "POST",
    url: "/api/v1/auth/refresh",
    cookies: cookieHeader(s.cookies),
    headers: { "x-csrf-token": csrfOverride ?? s.csrf, origin: ORIGIN },
  });

describe("login", () => {
  it("issues an EdDSA access token with kid and sets HttpOnly refresh cookie scoped to the auth path", async () => {
    const admin = await createAdmin(ctx);
    const res = await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: admin.email, password: admin.password }, headers: { origin: ORIGIN } });
    expect(res.status).toBe(200);
    const [h] = res.body.accessToken.split(".");
    const header = JSON.parse(Buffer.from(h, "base64url").toString());
    expect(header).toMatchObject({ alg: "EdDSA", kid: "test-key-1" });
    expect(res.body.user.permissions).toContain("rfqs.read");

    const raw = (await ctx.app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { email: admin.email, password: admin.password } })).headers["set-cookie"];
    const rt = (Array.isArray(raw) ? raw : [raw as string]).find((c) => c.startsWith("ab_rt="))!;
    expect(rt).toMatch(/HttpOnly/i);
    expect(rt).toMatch(/Path=\/api\/v1\/auth/);
    expect(rt).toMatch(/SameSite=Lax/i);
  });

  it("returns the same error for unknown user and wrong password (no account enumeration)", async () => {
    const admin = await createAdmin(ctx);
    const wrong = await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: admin.email, password: "wrong-password-123" } });
    const unknown = await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: "nobody@example.test", password: "wrong-password-123" } });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.code).toBe(unknown.body.code);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it("locks the account after repeated failures, even for the correct password", async () => {
    const admin = await createAdmin(ctx);
    for (let i = 0; i < 5; i++) await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: admin.email, password: `bad-password-${i}-xx` } });
    const locked = await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: admin.email, password: admin.password } });
    expect(locked.status).toBe(423);
    expect(locked.body.code).toBe("AUTH_ACCOUNT_LOCKED");
  });

  it("counts concurrent bad guesses atomically", async () => {
    const admin = await createAdmin(ctx);
    await Promise.all(Array.from({ length: 5 }, (_, i) => ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: admin.email, password: `bad-password-${i}-xx` } })));
    const [u] = await ctx.db.select().from(adminUsers).where(eq(adminUsers.id, admin.id));
    expect(u!.failedLoginCount).toBe(5);
    expect(u!.lockedUntil).not.toBeNull();
  });

  it("rejects login from a non-approved Origin", async () => {
    const admin = await createAdmin(ctx);
    const res = await ctx.req({ method: "POST", url: "/api/v1/auth/login", body: { email: admin.email, password: admin.password }, headers: { origin: "https://evil.example" } });
    expect(res.status).toBe(403);
  });
});

describe("access tokens", () => {
  it("rejects missing, malformed, expired, wrong-key and wrong-algorithm tokens", async () => {
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me" })).status).toBe(401);
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: "not.a.jwt" })).body.code).toBe("AUTH_TOKEN_INVALID");

    const admin = await createAdmin(ctx);
    const { privateKey } = await generateKeyPair("EdDSA");
    const forged = await new SignJWT({}).setProtectedHeader({ alg: "EdDSA", kid: "test-key-1" }).setSubject(admin.id).setIssuer("albayan-api").setAudience("albayan-admin").setExpirationTime("5m").sign(privateKey);
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: forged })).body.code).toBe("AUTH_TOKEN_INVALID");

    const unknownKid = await new SignJWT({}).setProtectedHeader({ alg: "EdDSA", kid: "rotated-away" }).setSubject(admin.id).setIssuer("albayan-api").setAudience("albayan-admin").setExpirationTime("5m").sign(privateKey);
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: unknownKid })).body.code).toBe("AUTH_TOKEN_INVALID");

    const hs = await new SignJWT({}).setProtectedHeader({ alg: "HS256", kid: "test-key-1" }).setSubject(admin.id).setIssuer("albayan-api").setAudience("albayan-admin").setExpirationTime("5m").sign(new TextEncoder().encode("0123456789abcdef0123456789abcdef"));
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: hs })).body.code).toBe("AUTH_TOKEN_INVALID");
  });

  it("rejects an expired token", async () => {
    const { testKeys } = await import("./helpers/env");
    const { importPKCS8 } = await import("jose");
    const k = await testKeys();
    const admin = await createAdmin(ctx);
    const key = await importPKCS8(k.privatePem, "EdDSA");
    const expired = await new SignJWT({}).setProtectedHeader({ alg: "EdDSA", kid: k.kid }).setSubject(admin.id).setIssuer("albayan-api").setAudience("albayan-admin").setIssuedAt(Math.floor(Date.now() / 1000) - 3600).setExpirationTime(Math.floor(Date.now() / 1000) - 60).sign(key);
    const res = await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: expired });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("AUTH_TOKEN_EXPIRED");
  });

  it("a disabled account loses access immediately, without waiting for token expiry", async () => {
    const admin = await createAdmin(ctx);
    const { token } = await loginAs(ctx, admin);
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token })).status).toBe(200);
    await ctx.db.update(adminUsers).set({ status: "DISABLED" }).where(eq(adminUsers.id, admin.id));
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token })).status).toBe(401);
  });
});

describe("refresh rotation", () => {
  it("rotates the refresh token and requires the CSRF header", async () => {
    const admin = await createAdmin(ctx);
    const s = await loginAs(ctx, admin);
    expect((await refreshWith(s, "wrong-csrf-token")).status).toBe(403);
    const noHeader = await ctx.req({ method: "POST", url: "/api/v1/auth/refresh", cookies: cookieHeader(s.cookies) });
    expect(noHeader.status).toBe(403);
    const ok = await refreshWith(s);
    expect(ok.status).toBe(200);
    const newRt = ok.cookies.find((c) => c.name === "ab_rt")!.value;
    expect(newRt).not.toBe(s.cookies.find((c) => c.name === "ab_rt")!.value);
    expect(ok.body.accessToken).toBeTruthy();
  });

  it("treats replay of a rotated token as theft and revokes the whole family", async () => {
    const admin = await createAdmin(ctx);
    const s1 = await loginAs(ctx, admin);
    const r2 = await refreshWith(s1);
    expect(r2.status).toBe(200);
    const s2 = { csrf: r2.body.csrfToken as string, cookies: r2.cookies };

    // Age the rotation past the benign-race grace window, then replay the OLD token.
    await ctx.db.update(refreshSessions).set({ rotatedAt: new Date(Date.now() - 60_000) }).where(eq(refreshSessions.userId, admin.id));
    const replay = await refreshWith(s1);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe("AUTH_SESSION_REVOKED");

    // The legitimate newest token is now dead too.
    const afterTheft = await refreshWith(s2);
    expect(afterTheft.status).toBe(401);
    const rows = await ctx.db.select().from(refreshSessions).where(eq(refreshSessions.userId, admin.id));
    expect(rows.every((r) => r.revokedAt !== null)).toBe(true);
    expect(rows.some((r) => r.revokedReason === "REUSE_DETECTED")).toBe(true);
  });

  it("does not revoke the family for a benign near-simultaneous double refresh", async () => {
    const admin = await createAdmin(ctx);
    const s = await loginAs(ctx, admin);
    const [a, b] = await Promise.all([refreshWith(s), refreshWith(s)]);
    expect([a.status, b.status].sort()).toEqual([200, 401]);
    const loser = a.status === 401 ? a : b;
    expect(loser.body.code).toBe("AUTH_REFRESH_RACE");
    const winner = a.status === 200 ? a : b;
    const next = await refreshWith({ csrf: winner.body.csrfToken, cookies: winner.cookies });
    expect(next.status).toBe(200);
  });

  it("logout revokes the session so the refresh token stops working", async () => {
    const admin = await createAdmin(ctx);
    const s = await loginAs(ctx, admin);
    const out = await ctx.req({ method: "POST", url: "/api/v1/auth/logout", cookies: cookieHeader(s.cookies), headers: { "x-csrf-token": s.csrf, origin: ORIGIN } });
    expect(out.status).toBe(204);
    expect((await refreshWith(s)).status).toBe(401);
  });

  it("rejects an expired refresh session", async () => {
    const admin = await createAdmin(ctx);
    const s = await loginAs(ctx, admin);
    await ctx.db.update(refreshSessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(refreshSessions.userId, admin.id));
    expect((await refreshWith(s)).status).toBe(401);
  });
});
