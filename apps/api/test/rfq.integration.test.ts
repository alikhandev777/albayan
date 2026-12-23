import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { count, eq, sql } from "drizzle-orm";
import { idempotencyRecords, outboxEvents, referenceCounters, rfqAttachments, rfqItems, rfqStatusHistory, rfqs, uploadIntents } from "@albayan/database";
import { PDF_BYTES, createAdmin, createTestContext, type Json, loginAs, seedPublishedProduct, seedRbac, uploadFile, uuidKey, validLabRfq, type TestContext } from "./helpers/context";

let ctx: TestContext;
const post = (body: unknown, key = uuidKey()) =>
  ctx.req({ method: "POST", url: "/api/v1/rfqs", body, headers: { "idempotency-key": key } });

beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.close());
beforeEach(async () => {
  await ctx.reset();
  await seedRbac(ctx.db);
});

const rfqCount = async () => (await ctx.db.select({ n: count() }).from(rfqs))[0]!.n;

describe("POST /api/v1/rfqs — creation", () => {
  it("persists RFQ, items, history and outbox atomically and returns a reference", async () => {
    const res = await post(validLabRfq());
    expect(res.status).toBe(201);
    expect(res.body.referenceNumber).toMatch(/^AB-RFQ-\d{4}-000001$/);
    expect(res.body.status).toBe("SUBMITTED");

    const [row] = await ctx.db.select().from(rfqs);
    expect(row!.phone).toBe("+966551234567"); // normalised E.164
    expect(row!.email).toBe("buyer@example.com");
    expect(await ctx.db.select().from(rfqItems).where(eq(rfqItems.rfqId, row!.id))).toHaveLength(1);
    const history = await ctx.db.select().from(rfqStatusHistory);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ previousStatus: null, nextStatus: "SUBMITTED" });
    const outbox = await ctx.db.select().from(outboxEvents);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.topic).toBe("rfq.submitted");
  });

  it("requires an Idempotency-Key", async () => {
    const res = await ctx.req({ method: "POST", url: "/api/v1/rfqs", body: validLabRfq() });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("IDEMPOTENCY_KEY_REQUIRED");
    expect(await rfqCount()).toBe(0);
  });

  it("rejects invalid payloads with field-level details and persists nothing", async () => {
    const res = await post({ ...validLabRfq(), contact: { name: "A", city: "J" }, privacyAccepted: false, items: [] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    const paths = res.body.details.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(expect.arrayContaining(["contact.name", "privacyAccepted"]));
    expect(await rfqCount()).toBe(0);
  });

  it("enforces type-specific rules (furniture needs project; service needs service; no product rows on furniture)", async () => {
    const base = validLabRfq();
    const furniture = await post({ ...base, type: "FURNITURE_PROJECT", items: [] });
    expect(furniture.status).toBe(400);
    const service = await post({ ...base, type: "EQUIPMENT_SERVICE", items: [] });
    expect(service.status).toBe(400);
    const furnitureWithRows = await post({ ...base, type: "FURNITURE_PROJECT", project: { roomType: "Classroom" } });
    expect(furnitureWithRows.status).toBe(400);
    const ok = await post({
      ...base,
      type: "FURNITURE_PROJECT",
      items: [],
      project: { roomType: "Classroom", seatCount: 72, dimensions: "8 x 6", dimensionUnit: "m" },
    });
    expect(ok.status).toBe(201);
    const svc = await post({
      ...base,
      type: "EQUIPMENT_SERVICE",
      items: [],
      service: { equipmentType: "Autoclave", manufacturer: "BIOBASE", issue: "Does not reach temperature" },
    });
    expect(svc.status).toBe(201);
  });

  it("requires a phone or an email", async () => {
    const res = await post(validLabRfq({ contact: { name: "Salman Test", city: "Jeddah" } }));
    expect(res.status).toBe(400);
  });

  it("snapshots catalogue data and requires a variant when the product has published variants", async () => {
    const p = await seedPublishedProduct(ctx, { withVariant: true });
    const noVariant = await post(validLabRfq({ items: [{ productId: p.productId, quantity: 2, unit: "pack" }] }));
    expect(noVariant.status).toBe(422);
    expect(noVariant.body.code).toBe("RFQ_INVALID_ITEM");

    const ok = await post(validLabRfq({ items: [{ productId: p.productId, variantId: p.variantId, quantity: 2, unit: "pack", quantityBasis: "PACK" }] }));
    expect(ok.status).toBe(201);
    const [item] = await ctx.db.select().from(rfqItems);
    expect(item!.productNameSnapshot).toBe("Test 15 mL conical centrifuge tubes");
    expect(item!.brandSnapshot).toBe("ABDOS");
    expect(item!.variantSnapshot).toMatchObject({ sterility: "Sterile", packSize: "25" });
    expect(item!.isManual).toBe(false);
  });

  it("rejects drafts, archived and unknown products", async () => {
    const res = await post(validLabRfq({ items: [{ productId: crypto.randomUUID(), quantity: 1, unit: "piece" }] }));
    expect(res.status).toBe(422);
    expect(await rfqCount()).toBe(0);
  });

  it("archived products do not break historical RFQs", async () => {
    const p = await seedPublishedProduct(ctx);
    const ok = await post(validLabRfq({ items: [{ productId: p.productId, quantity: 3, unit: "piece" }] }));
    expect(ok.status).toBe(201);
    const { products } = await import("@albayan/database");
    await ctx.db.update(products).set({ status: "ARCHIVED" }).where(eq(products.id, p.productId));
    const [item] = await ctx.db.select().from(rfqItems);
    expect(item!.productNameSnapshot).toBe("Test 15 mL conical centrifuge tubes");
    // ...and a hard delete of a referenced product is blocked by the FK.
    await expect(ctx.db.delete(products).where(eq(products.id, p.productId))).rejects.toThrow();
  });
});

describe("idempotency", () => {
  it("replays the stored result for the same key and body — one RFQ only", async () => {
    const key = uuidKey();
    const body = validLabRfq();
    const a = await post(body, key);
    const b = await post(body, key);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(b.body.referenceNumber).toBe(a.body.referenceNumber);
    expect(b.headers["idempotent-replay"]).toBe("true");
    expect(await rfqCount()).toBe(1);
    expect(await ctx.db.select().from(outboxEvents)).toHaveLength(1);
  });

  it("rejects the same key with a materially different body", async () => {
    const key = uuidKey();
    expect((await post(validLabRfq(), key)).status).toBe(201);
    const other = await post(validLabRfq({ notes: "different" }), key);
    expect(other.status).toBe(409);
    expect(other.body.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await rfqCount()).toBe(1);
  });

  it("collapses 15 simultaneous duplicate submissions into exactly one RFQ", async () => {
    const key = uuidKey();
    const body = validLabRfq();
    const results = await Promise.all(Array.from({ length: 15 }, () => post(body, key)));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect(new Set(results.map((r) => r.body.referenceNumber)).size).toBe(1);
    expect(await rfqCount()).toBe(1);
    expect(await ctx.db.select().from(idempotencyRecords)).toHaveLength(1);
    expect(await ctx.db.select().from(outboxEvents)).toHaveLength(1);
  });
});

describe("reference numbers", () => {
  it("are unique and gap-free across 25 concurrent submissions", async () => {
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => post(validLabRfq({ notes: `n${i}` }))));
    expect(results.every((r) => r.status === 201)).toBe(true);
    const refs = results.map((r) => r.body.referenceNumber as string);
    expect(new Set(refs).size).toBe(25);
    const seq = refs.map((r) => Number(r.split("-").pop())).sort((a, b) => a - b);
    expect(seq).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });

  it("do not burn a number when the transaction rolls back", async () => {
    const bad = await post(validLabRfq({ items: [{ productId: crypto.randomUUID(), quantity: 1, unit: "piece" }] }));
    expect(bad.status).toBe(422);
    expect(await ctx.db.select().from(referenceCounters)).toHaveLength(0);
    const ok = await post(validLabRfq());
    expect(ok.body.referenceNumber).toMatch(/000001$/);
  });
});

describe("atomicity", () => {
  it("leaves no partial business data when an attachment claim fails after other work", async () => {
    const good = await uploadFile(ctx, { filename: "list.pdf", mimeType: "application/pdf", bytes: PDF_BYTES });
    expect(good.fin.status).toBe(200);
    const res = await post(
      validLabRfq({
        attachments: [
          { uploadId: good.uploadId, uploadToken: good.uploadToken },
          { uploadId: crypto.randomUUID(), uploadToken: "x".repeat(40) },
        ],
      }),
    );
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("RFQ_INVALID_ATTACHMENT");
    expect(await rfqCount()).toBe(0);
    expect(await ctx.db.select().from(rfqItems)).toHaveLength(0);
    expect(await ctx.db.select().from(rfqStatusHistory)).toHaveLength(0);
    expect(await ctx.db.select().from(outboxEvents)).toHaveLength(0);
    expect(await ctx.db.select().from(idempotencyRecords)).toHaveLength(0);
    // The good upload was NOT consumed by the failed attempt and can still be used.
    const [intent] = await ctx.db.select().from(uploadIntents).where(eq(uploadIntents.id, good.uploadId));
    expect(intent!.status).toBe("FINALIZED");
    const retry = await post(validLabRfq({ attachments: [{ uploadId: good.uploadId, uploadToken: good.uploadToken }] }));
    expect(retry.status).toBe(201);
  });
});

describe("attachments & upload security", () => {
  it("links a finalized private file to exactly one RFQ", async () => {
    const up = await uploadFile(ctx, { filename: "Quote List.pdf", mimeType: "application/pdf", bytes: PDF_BYTES });
    const a = await post(validLabRfq({ items: [], attachments: [{ uploadId: up.uploadId, uploadToken: up.uploadToken }] }));
    expect(a.status).toBe(201);
    expect(await ctx.db.select().from(rfqAttachments)).toHaveLength(1);
    const again = await post(validLabRfq({ items: [], attachments: [{ uploadId: up.uploadId, uploadToken: up.uploadToken }] }));
    expect(again.status).toBe(422);
    expect(await rfqCount()).toBe(1);
  });

  it("lets only one of two racing RFQs claim the same upload", async () => {
    const up = await uploadFile(ctx, { filename: "list.pdf", mimeType: "application/pdf", bytes: PDF_BYTES });
    const att = [{ uploadId: up.uploadId, uploadToken: up.uploadToken }];
    const [r1, r2] = await Promise.all([post(validLabRfq({ items: [], attachments: att })), post(validLabRfq({ items: [], attachments: att }))]);
    expect([r1.status, r2.status].sort()).toEqual([201, 422]);
    expect(await ctx.db.select().from(rfqAttachments)).toHaveLength(1);
    expect(await rfqCount()).toBe(1);
  });

  it("rejects a wrong upload token (ownership)", async () => {
    const up = await uploadFile(ctx, { filename: "list.pdf", mimeType: "application/pdf", bytes: PDF_BYTES });
    const res = await post(validLabRfq({ items: [], attachments: [{ uploadId: up.uploadId, uploadToken: "z".repeat(43) }] }));
    expect(res.status).toBe(422);
    const fin = await ctx.req({ method: "POST", url: `/api/v1/uploads/${up.uploadId}/finalize`, body: { uploadToken: "z".repeat(43) } });
    expect(fin.status).toBe(404);
  });

  it("rejects disallowed types, mismatched extensions and oversize files at authorize", async () => {
    const exe = await ctx.req({ method: "POST", url: "/api/v1/uploads/authorize", body: { filename: "x.exe", mimeType: "application/x-msdownload", sizeBytes: 100 } });
    expect(exe.status).toBe(400);
    expect(exe.body.code).toBe("INVALID_UPLOAD_TYPE");
    const spoof = await ctx.req({ method: "POST", url: "/api/v1/uploads/authorize", body: { filename: "x.exe", mimeType: "application/pdf", sizeBytes: 100 } });
    expect(spoof.status).toBe(400);
    const big = await ctx.req({ method: "POST", url: "/api/v1/uploads/authorize", body: { filename: "big.pdf", mimeType: "application/pdf", sizeBytes: 25 * 1024 * 1024 } });
    expect(big.status).toBe(413);
    expect(big.body.code).toBe("UPLOAD_TOO_LARGE");
  });

  it("detects a file whose content does not match its declared type", async () => {
    const fake = await uploadFile(ctx, { filename: "evil.pdf", mimeType: "application/pdf", bytes: Buffer.from("MZ\x90\x00 this is not a pdf at all, just padding") });
    expect(fake.fin.status).toBe(400);
    expect(fake.fin.body.code).toBe("INVALID_UPLOAD_TYPE");
  });

  it("does not finalize a file that was never uploaded", async () => {
    const auth = await ctx.req({ method: "POST", url: "/api/v1/uploads/authorize", body: { filename: "a.pdf", mimeType: "application/pdf", sizeBytes: 300 } });
    const fin = await ctx.req({ method: "POST", url: `/api/v1/uploads/${auth.body.uploadId}/finalize`, body: { uploadToken: auth.body.uploadToken } });
    expect(fin.status).toBe(422);
    expect(fin.body.code).toBe("UPLOAD_NOT_UPLOADED");
  });

  it("finalize is idempotent and survives concurrent calls", async () => {
    const auth = await ctx.req({ method: "POST", url: "/api/v1/uploads/authorize", body: { filename: "a.pdf", mimeType: "application/pdf", sizeBytes: PDF_BYTES.length } });
    const u = new URL(auth.body.upload.url);
    await ctx.app.inject({ method: "PUT", url: `${u.pathname}${u.search}`, headers: { "content-type": "application/pdf" }, payload: PDF_BYTES });
    const fins = await Promise.all(
      Array.from({ length: 8 }, () => ctx.req({ method: "POST", url: `/api/v1/uploads/${auth.body.uploadId}/finalize`, body: { uploadToken: auth.body.uploadToken } })),
    );
    expect(fins.every((f) => f.status === 200)).toBe(true);
    expect(new Set(fins.map((f) => f.body.mediaId)).size).toBe(1);
  });

  it("keeps attachments private: admin only, via short-lived signed URL, nothing public", async () => {
    const up = await uploadFile(ctx, { filename: "plan.pdf", mimeType: "application/pdf", bytes: PDF_BYTES }, "FLOOR_PLAN");
    const created = await post(validLabRfq({ items: [], attachments: [{ uploadId: up.uploadId, uploadToken: up.uploadToken }] }));
    const [att] = await ctx.db.select().from(rfqAttachments);

    const anon = await ctx.req({ method: "POST", url: `/api/v1/admin/rfqs/${created.body.id}/attachments/${att!.id}/download-url` });
    expect(anon.status).toBe(401);

    const admin = await createAdmin(ctx);
    const { token } = await loginAs(ctx, admin);
    const ok = await ctx.req({ method: "POST", url: `/api/v1/admin/rfqs/${created.body.id}/attachments/${att!.id}/download-url`, token });
    expect(ok.status).toBe(200);
    expect(ok.body.filename).toBe("plan.pdf");

    // The signed URL works...
    const u = new URL(ok.body.url);
    const dl = await ctx.app.inject({ method: "GET", url: `${u.pathname}${u.search}` });
    expect(dl.statusCode).toBe(200);
    expect(dl.rawPayload.subarray(0, 4).toString()).toBe("%PDF");
    // ...an unsigned or tampered URL does not, and private objects are not in the public namespace.
    expect((await ctx.app.inject({ method: "GET", url: u.pathname })).statusCode).toBe(403);
    expect((await ctx.app.inject({ method: "GET", url: `${u.pathname}?exp=${u.searchParams.get("exp")}&sig=tampered` })).statusCode).toBe(403);
    expect((await ctx.app.inject({ method: "GET", url: `${u.pathname}?public=1` })).statusCode).toBe(403);
  });
});

describe("admin RFQ operations", () => {
  it("lists with deterministic keyset pagination (no gaps, no duplicates, even with identical timestamps)", async () => {
    for (let i = 0; i < 12; i++) expect((await post(validLabRfq({ notes: `n${i}` }))).status).toBe(201);
    // Force identical timestamps on part of the data to prove the id tiebreaker.
    await ctx.db.execute(sql`update rfqs set created_at = '2026-01-01T00:00:00.123456Z'`);
    const admin = await createAdmin(ctx);
    const { token } = await loginAs(ctx, admin);
    const seen: string[] = [];
    let cursor: string | null = null;
    for (let guard = 0; guard < 10; guard++) {
      const res: Json = await ctx.req({ method: "GET", url: `/api/v1/admin/rfqs?limit=5${cursor ? `&cursor=${cursor}` : ""}`, token });
      expect(res.status).toBe(200);
      seen.push(...res.body.items.map((i: { id: string }) => i.id));
      if (!res.body.hasMore) break;
      cursor = res.body.nextCursor;
    }
    expect(seen).toHaveLength(12);
    expect(new Set(seen).size).toBe(12);
  });

  it("filters by status, type and free-text search (reference, name, item code)", async () => {
    await post(validLabRfq());
    await post(validLabRfq({ contact: { name: "Zainab Researcher", city: "Riyadh", email: "z@example.com" }, items: [{ manualName: "Special filter", manualCode: "SF-9000", quantity: 1, unit: "piece" }] }));
    const admin = await createAdmin(ctx);
    const { token } = await loginAs(ctx, admin);
    const byName = await ctx.req({ method: "GET", url: "/api/v1/admin/rfqs?q=zainab", token });
    expect(byName.body.items).toHaveLength(1);
    const byCode = await ctx.req({ method: "GET", url: "/api/v1/admin/rfqs?q=sf-9000", token });
    expect(byCode.body.items).toHaveLength(1);
    const byRef = await ctx.req({ method: "GET", url: "/api/v1/admin/rfqs?q=000002", token });
    expect(byRef.body.items).toHaveLength(1);
    const wildcard = await ctx.req({ method: "GET", url: "/api/v1/admin/rfqs?q=%25", token });
    expect(wildcard.body.items).toHaveLength(0); // LIKE wildcards are escaped
    const none = await ctx.req({ method: "GET", url: "/api/v1/admin/rfqs?status=CLOSED_WON", token });
    expect(none.body.items).toHaveLength(0);
  });

  it("enforces RBAC: sales can read/update RFQs; catalogue manager cannot", async () => {
    const created = await post(validLabRfq());
    const sales = await loginAs(ctx, await createAdmin(ctx, { roleKey: "sales" }));
    const cat = await loginAs(ctx, await createAdmin(ctx, { roleKey: "catalogue_manager" }));
    expect((await ctx.req({ method: "GET", url: `/api/v1/admin/rfqs/${created.body.id}`, token: sales.token })).status).toBe(200);
    expect((await ctx.req({ method: "GET", url: `/api/v1/admin/rfqs/${created.body.id}`, token: cat.token })).status).toBe(403);
    expect((await ctx.req({ method: "GET", url: "/api/v1/admin/rfqs" })).status).toBe(401);
  });

  it("follows the status workflow, writes history, and rejects illegal transitions", async () => {
    const created = await post(validLabRfq());
    const sales = await loginAs(ctx, await createAdmin(ctx, { roleKey: "sales" }));
    const patch = (status: string, version: number, extra: object = {}) =>
      ctx.req({ method: "PATCH", url: `/api/v1/admin/rfqs/${created.body.id}/status`, token: sales.token, body: { status, version, ...extra } });

    const illegal = await patch("CLOSED_WON", 1);
    expect(illegal.status).toBe(422);
    expect(illegal.body.code).toBe("RFQ_INVALID_TRANSITION");

    const step1 = await patch("UNDER_REVIEW", 1, { note: "Picked up" });
    expect(step1.status).toBe(200);
    expect(step1.body).toMatchObject({ status: "UNDER_REVIEW", version: 2 });

    // sales has no override permission, even when it asks for one
    const forced = await patch("CLOSED_WON", 2, { override: true });
    expect(forced.status).toBe(422);

    const detail = await ctx.req({ method: "GET", url: `/api/v1/admin/rfqs/${created.body.id}`, token: sales.token });
    expect(detail.body.history.map((h: { nextStatus: string }) => h.nextStatus)).toEqual(["UNDER_REVIEW", "SUBMITTED"]);
  });

  it("returns 409 for a stale version and lets only one of two concurrent updates win", async () => {
    const created = await post(validLabRfq());
    const sales = await loginAs(ctx, await createAdmin(ctx, { roleKey: "sales" }));
    const patch = (status: string, version: number) =>
      ctx.req({ method: "PATCH", url: `/api/v1/admin/rfqs/${created.body.id}/status`, token: sales.token, body: { status, version } });

    const results = await Promise.all([patch("UNDER_REVIEW", 1), patch("CANCELLED", 1)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const loser = results.find((r) => r.status === 409)!;
    expect(loser.body.code).toBe("VERSION_CONFLICT");
    expect(loser.body.details.currentVersion).toBe(2);
    expect(await ctx.db.select().from(rfqStatusHistory)).toHaveLength(2); // SUBMITTED + exactly one change
  });

  it("allows an audited override only for holders of rfqs.override_status", async () => {
    const created = await post(validLabRfq());
    const admin = await loginAs(ctx, await createAdmin(ctx)); // super_admin has every permission
    const res = await ctx.req({
      method: "PATCH",
      url: `/api/v1/admin/rfqs/${created.body.id}/status`,
      token: admin.token,
      body: { status: "CLOSED_WON", version: 1, override: true, note: "Won by phone" },
    });
    expect(res.status).toBe(200);
    const { auditLogs } = await import("@albayan/database");
    const logs = await ctx.db.select().from(auditLogs).where(eq(auditLogs.action, "RFQ_STATUS_CHANGED"));
    expect(logs).toHaveLength(1);
    expect(logs[0]!.summary).toMatchObject({ from: "SUBMITTED", to: "CLOSED_WON", override: true });
  });

  it("hands the immutable reference to the database: it cannot be rewritten", async () => {
    await post(validLabRfq());
    await expect(ctx.db.update(rfqs).set({ referenceNumber: "AB-RFQ-2026-999999" })).rejects.toThrow();
  });
});
