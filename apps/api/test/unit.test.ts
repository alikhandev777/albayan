import { describe, expect, it } from "vitest";
import type { Json } from "./helpers/context";
import { Reflector } from "@nestjs/core";
import { allowedNextStatuses, businessYear, canTransition, formatReference, RFQ_STATUSES } from "../src/rfq/rfq.domain";
import { canonicalJson, hashRequest, assertIdempotencyKey } from "../src/common/idempotency.service";
import { cursorResult, decodeCursor, encodeCursor } from "../src/common/pagination";
import { RateLimitGuard } from "../src/auth/rate-limit.guard";
import { scrubSummary } from "../src/audit/audit.service";
import { loadEnv } from "../src/config/env";
import { normalizePhone, whatsappLink, extensionMatchesMime, matchesMagicBytes, sanitizeFilename } from "@albayan/validation";
import { normalizeSearch, searchTokens, escapeLike } from "@albayan/database";

describe("rfq status policy", () => {
  it("allows only the documented transitions", () => {
    expect(canTransition("SUBMITTED", "UNDER_REVIEW")).toBe(true);
    expect(canTransition("SUBMITTED", "CLOSED_WON")).toBe(false);
    expect(canTransition("UNDER_REVIEW", "QUOTATION_PREPARED")).toBe(true);
    expect(canTransition("QUOTATION_PREPARED", "CONTACTED")).toBe(true);
    expect(canTransition("CONTACTED", "CLOSED_WON")).toBe(true);
  });
  it("treats terminal statuses as terminal and forbids self-transitions", () => {
    for (const t of ["CLOSED_WON", "CLOSED_LOST", "CANCELLED"] as const) expect(allowedNextStatuses(t)).toHaveLength(0);
    for (const s of RFQ_STATUSES) expect(canTransition(s, s)).toBe(false);
  });
  it("formats references with zero padding and a Riyadh business year", () => {
    expect(formatReference(2026, 123)).toBe("AB-RFQ-2026-000123");
    expect(formatReference(2026, 1234567)).toBe("AB-RFQ-2026-1234567");
    // 23:30 UTC on 31 Dec is already 1 Jan in Riyadh (UTC+3).
    expect(businessYear(new Date("2026-12-31T23:30:00Z"))).toBe(2027);
    expect(businessYear(new Date("2026-06-15T12:00:00Z"))).toBe(2026);
  });
});

describe("idempotency helpers", () => {
  it("hashes semantically equal bodies equally regardless of key order", () => {
    expect(hashRequest({ a: 1, b: { c: [1, 2], d: undefined } })).toBe(hashRequest({ b: { c: [1, 2] }, a: 1 }));
    expect(hashRequest({ a: 1 })).not.toBe(hashRequest({ a: 2 }));
    expect(canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });
  it("validates the Idempotency-Key format", () => {
    expect(assertIdempotencyKey("3f0c6d9a-8a52-4c1e-9b0e-2f6f9e4a1c11")).toBeTruthy();
    expect(() => assertIdempotencyKey(undefined)).toThrow();
    expect(() => assertIdempotencyKey("short")).toThrow();
    expect(() => assertIdempotencyKey("has spaces in the key value!!")).toThrow();
  });
});

describe("pagination cursors", () => {
  it("round-trips and rejects tampering", () => {
    const c = { s: "2026-01-01 00:00:00.123456+00", i: "3f0c6d9a-8a52-4c1e-9b0e-2f6f9e4a1c11" };
    expect(decodeCursor(encodeCursor(c))).toEqual(c);
    expect(() => decodeCursor("garbage")).toThrow();
    expect(() => decodeCursor(Buffer.from(JSON.stringify({ s: "x", i: "not-a-uuid" })).toString("base64url"))).toThrow();
  });
  it("reports hasMore using limit+1 fetching", () => {
    const rows = [1, 2, 3, 4].map((n) => ({ n, id: `3f0c6d9a-8a52-4c1e-9b0e-2f6f9e4a1c0${n}` }));
    const r = cursorResult(rows, 3, (x) => ({ s: String(x.n), i: x.id }));
    expect(r.items).toHaveLength(3);
    expect(r.hasMore).toBe(true);
    expect(decodeCursor(r.nextCursor!).s).toBe("3");
    expect(cursorResult(rows.slice(0, 2), 3, (x) => ({ s: String(x.n), i: x.id })).nextCursor).toBeNull();
  });
});

describe("rate limiter", () => {
  const guard = new RateLimitGuard(new Reflector(), { RATE_LIMIT_DISABLED: false } as never);
  it("blocks after the policy maximum and recovers after the window", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 10; i++) guard.consume("login", "1.2.3.4", t0);
    expect(() => guard.consume("login", "1.2.3.4", t0)).toThrow(/Too many/);
    expect(() => guard.consume("login", "5.6.7.8", t0)).not.toThrow(); // per-client
    expect(() => guard.consume("login", "1.2.3.4", t0 + 15 * 60_000 + 1)).not.toThrow();
  });
});

describe("audit scrubbing", () => {
  it("redacts credential-like keys at any depth", () => {
    const out = scrubSummary({ name: "x", password: "p", nested: { refreshToken: "t", apiSecret: "s", ok: 1 }, list: [{ authorization: "Bearer a" }] }) as Json;
    expect(out.password).toBe("[redacted]");
    expect(out.nested.refreshToken).toBe("[redacted]");
    expect(out.nested.apiSecret).toBe("[redacted]");
    expect(out.nested.ok).toBe(1);
    expect(out.list[0].authorization).toBe("[redacted]");
  });
});

describe("environment validation", () => {
  const base = { DATABASE_URL: "postgres://x", JWT_ACTIVE_KID: "k", JWT_PRIVATE_KEY: "p", JWT_PUBLIC_KEYS_JSON: "{}" };
  it("refuses insecure production configuration", () => {
    expect(() => loadEnv({ ...base, NODE_ENV: "production" } as never)).toThrow(/COOKIE_SECURE|STORAGE_DRIVER|CORS/);
    expect(() => loadEnv({ ...base, NODE_ENV: "development", RATE_LIMIT_DISABLED: "true" } as never)).toThrow(/RATE_LIMIT_DISABLED/);
    expect(() => loadEnv({ ...base, NODE_ENV: "development", COOKIE_SAMESITE: "none" } as never)).toThrow(/SameSite/);
  });
  it("accepts a valid development configuration", () => {
    expect(loadEnv({ ...base, NODE_ENV: "development" } as never).PORT).toBe(4000);
  });
});

describe("shared validation helpers", () => {
  it("normalises Saudi and international phone numbers, including Arabic digits", () => {
    expect(normalizePhone("0596558374")).toBe("+966596558374");
    expect(normalizePhone("+966 59 655 8374")).toBe("+966596558374");
    expect(normalizePhone("00966596558374")).toBe("+966596558374");
    expect(normalizePhone("٠٥٩٦٥٥٨٣٧٤")).toBe("+966596558374");
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
  });
  it("builds WhatsApp deep links from the normalised number", () => {
    expect(whatsappLink("+966596558374")).toBe("https://wa.me/966596558374");
    expect(whatsappLink("+966596558374", "Hello Albayan")).toBe("https://wa.me/966596558374?text=Hello%20Albayan");
  });
  it("matches file extensions to MIME types and verifies magic bytes", () => {
    expect(extensionMatchesMime("a.PDF", "application/pdf")).toBe(true);
    expect(extensionMatchesMime("a.exe", "application/pdf")).toBe(false);
    expect(extensionMatchesMime("a.pdf", "application/x-msdownload")).toBe(false);
    expect(matchesMagicBytes("application/pdf", Buffer.from("%PDF-1.7"))).toBe(true);
    expect(matchesMagicBytes("application/pdf", Buffer.from("MZ\x90\x00"))).toBe(false);
    expect(matchesMagicBytes("image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  });
  it("sanitises display file names", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("C:\\x\\y\\list<1>.pdf")).toBe("list1.pdf");
  });
  it("normalises search text and tokens; escapes LIKE wildcards", () => {
    expect(normalizeSearch("  pH   Meter ")).toBe("ph meter");
    expect(normalizeSearch("أنابيب إِنَاء")).toBe("انابيب اناء");
    expect(searchTokens("15 mL tube")).toEqual(["15", "ml", "tube"]);
    expect(normalizeSearch("AB-12/3")).toBe("ab-12/3"); // codes keep their punctuation
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});

describe("environment quoting", () => {
  it("accepts key material wrapped in literal quotes (as some CI/hosts deliver it)", () => {
    const env = loadEnv({ DATABASE_URL: "postgres://x", JWT_ACTIVE_KID: "k", JWT_PRIVATE_KEY: '"-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----"', JWT_PUBLIC_KEYS_JSON: `'{"k":"pem"}'`, NODE_ENV: "development" } as never);
    expect(env.JWT_PRIVATE_KEY.startsWith("-----BEGIN")).toBe(true);
    expect(JSON.parse(env.JWT_PUBLIC_KEYS_JSON)).toEqual({ k: "pem" });
  });
});
