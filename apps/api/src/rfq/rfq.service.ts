import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  brands,
  mediaAssets,
  outboxEvents,
  productVariants,
  products,
  referenceCounters,
  rfqAttachments,
  rfqItems,
  rfqProjectDetails,
  rfqStatusHistory,
  rfqs,
  serviceEnquiries,
  type Database,
  type Transaction,
} from "@albayan/database";
import { escapeLike } from "@albayan/database";
import { DB } from "../database/database.module";
import { ENV, type Env } from "../config/env";
import { AuditService } from "../audit/audit.service";
import { IdempotencyService } from "../common/idempotency.service";
import { conflict, notFound, unprocessable } from "../common/errors";
import { cursorResult, decodeCursor, type CursorResult } from "../common/pagination";
import type { AuditContext } from "../common/request-context";
import { UploadsService, type AttachableUpload } from "../uploads/uploads.service";
import { STORAGE, type StorageDriver } from "../storage/storage.driver";
import { NotificationsService } from "../notifications/notifications.service";
import { businessYear, canTransition, formatReference, type RfqStatus } from "./rfq.domain";
import type { CreateRfqInput, ListRfqsQuery, UpdateRfqStatusInput } from "./rfq.schemas";

export type CreatedRfq = { id: string; referenceNumber: string; status: RfqStatus; type: CreateRfqInput["type"]; submittedAt: string };

const ATTACHMENT_PURPOSES = new Set(["PRODUCT_LIST", "FLOOR_PLAN", "SKETCH", "PHOTO", "NAMEPLATE", "PRODUCT_LABEL", "OTHER"]);

@Injectable()
export class RfqService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    @Inject(STORAGE) private readonly storage: StorageDriver,
    @Inject(IdempotencyService) private readonly idempotency: IdempotencyService,
    @Inject(UploadsService) private readonly uploads: UploadsService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  /**
   * Public RFQ submission. One database transaction creates the RFQ, its items, attachment links, reference number,
   * status history and the notification outbox row — all or nothing. The email itself is sent AFTER commit.
   */
  async submit(input: CreateRfqInput, idempotencyKey: string): Promise<{ replayed: boolean; status: number; body: CreatedRfq }> {
    const result = await this.idempotency.run(
      { scope: "public", key: idempotencyKey, method: "POST", route: "/api/v1/rfqs", request: input, successStatus: 201 },
      (tx) => this.persist(tx, input),
    );
    // Post-commit side effect. Failure here must never undo or hide the saved RFQ; the outbox row guarantees retry.
    if (!result.replayed) this.notifications.kick();
    return result;
  }

  private async persist(tx: Transaction, input: CreateRfqInput): Promise<CreatedRfq> {
    // 1. Validate catalogue references against the authoritative database state (never trust client IDs).
    const resolved = await this.resolveItems(tx, input);

    // 2. Claim attachments (locks the upload intents, proves ownership, blocks reuse by a racing request).
    const claimed = await this.uploads.claimForRfq(tx, input.attachments);
    const total = claimed.reduce((n, c) => n + c.sizeBytes, 0);
    if (total > this.env.RFQ_MAX_TOTAL_UPLOAD_BYTES) {
      throw unprocessable("RFQ_INVALID_ATTACHMENT", "The attached files are too large in total. Please reduce the number or size of files.", {
        maxBytes: this.env.RFQ_MAX_TOTAL_UPLOAD_BYTES,
      });
    }
    for (const c of claimed) if (!ATTACHMENT_PURPOSES.has(c.purpose)) throw unprocessable("RFQ_INVALID_ATTACHMENT", "An attached file has an invalid purpose.");

    // 3. Reference number last: it takes a row lock, so hold it for the shortest possible time.
    const referenceNumber = await this.nextReference(tx);

    const [rfq] = await tx
      .insert(rfqs)
      .values({
        referenceNumber,
        type: input.type,
        status: "SUBMITTED",
        contactName: input.contact.name,
        company: input.contact.company ?? null,
        department: input.contact.department ?? null,
        city: input.contact.city,
        phone: input.contact.phone ?? null,
        email: input.contact.email ?? null,
        preferredLanguage: input.contact.preferredLanguage ?? null,
        preferredDeliveryDate: input.preferredDeliveryDate ?? null,
        notes: input.notes ?? null,
        privacyNoticeVersion: input.privacyNoticeVersion,
        sourceLocale: input.locale,
      })
      .returning({ id: rfqs.id, submittedAt: rfqs.submittedAt });
    if (!rfq) throw new Error("rfq insert returned no row");

    if (resolved.length > 0) {
      await tx.insert(rfqItems).values(resolved.map((r, i) => ({ ...r, rfqId: rfq.id, lineNo: i + 1 })));
    }
    if (input.project) await tx.insert(rfqProjectDetails).values({ rfqId: rfq.id, ...input.project, seatCount: input.project.seatCount ?? null });
    if (input.service) await tx.insert(serviceEnquiries).values({ rfqId: rfq.id, ...input.service });
    if (claimed.length > 0) {
      await tx.insert(rfqAttachments).values(
        claimed.map((c: AttachableUpload) => ({ rfqId: rfq.id, mediaAssetId: c.mediaId, purpose: c.purpose as (typeof rfqAttachments.$inferInsert)["purpose"] })),
      );
    }
    await tx.insert(rfqStatusHistory).values({ rfqId: rfq.id, previousStatus: null, nextStatus: "SUBMITTED", changedBy: null, note: "Submitted by customer" });
    await tx.insert(outboxEvents).values({
      topic: "rfq.submitted",
      payload: {
        rfqId: rfq.id,
        referenceNumber,
        type: input.type,
        contactName: input.contact.name,
        company: input.contact.company ?? null,
        city: input.contact.city,
        phone: input.contact.phone ?? null,
        email: input.contact.email ?? null,
        itemCount: resolved.length,
        attachmentCount: claimed.length,
        locale: input.locale,
      },
    });

    return { id: rfq.id, referenceNumber, status: "SUBMITTED", type: input.type, submittedAt: rfq.submittedAt.toISOString() };
  }

  /** Concurrency-safe, gap-free: the upsert takes the counter row lock, serialising only the reference step. */
  private async nextReference(tx: Transaction): Promise<string> {
    const year = businessYear();
    const rows = await tx
      .insert(referenceCounters)
      .values({ scope: `rfq:${year}`, value: 1 })
      .onConflictDoUpdate({ target: referenceCounters.scope, set: { value: sql`${referenceCounters.value} + 1` } })
      .returning({ value: referenceCounters.value });
    const value = rows[0]?.value;
    if (!value) throw new Error("reference counter returned no value");
    return formatReference(year, value);
  }

  private async resolveItems(tx: Transaction, input: CreateRfqInput) {
    const productIds = [...new Set(input.items.flatMap((i) => (i.productId ? [i.productId] : [])))];
    const variantIds = [...new Set(input.items.flatMap((i) => (i.variantId ? [i.variantId] : [])))];

    const productRows = productIds.length
      ? await tx
          .select({ id: products.id, code: products.code, nameEn: products.nameEn, brandName: brands.nameEn })
          .from(products)
          .leftJoin(brands, eq(brands.id, products.brandId))
          .where(and(inArray(products.id, productIds), eq(products.status, "PUBLISHED")))
      : [];
    const productById = new Map(productRows.map((p) => [p.id, p]));

    const variantRows = productIds.length
      ? await tx
          .select()
          .from(productVariants)
          .where(and(inArray(productVariants.productId, productIds), eq(productVariants.status, "PUBLISHED")))
      : [];
    const variantById = new Map(variantRows.map((v) => [v.id, v]));
    const productsWithVariants = new Set(variantRows.map((v) => v.productId));
    void variantIds;

    return input.items.map((item, index) => {
      const bad = (message: string) => unprocessable("RFQ_INVALID_ITEM", message, { index });
      let product: (typeof productRows)[number] | undefined;
      let variant: (typeof variantRows)[number] | undefined;
      if (item.productId) {
        product = productById.get(item.productId);
        if (!product) throw bad("A selected product is no longer available. Please review your quote list.");
        if (item.variantId) {
          variant = variantById.get(item.variantId);
          if (!variant || variant.productId !== item.productId) throw bad("A selected product option is no longer available. Please review your quote list.");
        } else if (productsWithVariants.has(item.productId)) {
          throw bad("Choose a product option (size, pack or type) for each selected product.");
        }
      }
      return {
        productId: product?.id ?? null,
        variantId: variant?.id ?? null,
        productNameSnapshot: product?.nameEn ?? item.manualName ?? item.manualCode ?? "Unspecified item",
        productCodeSnapshot: variant?.itemCode ?? product?.code ?? item.manualCode ?? null,
        brandSnapshot: product?.brandName ?? item.brand ?? null,
        variantSnapshot: variant
          ? {
              itemCode: variant.itemCode,
              labelEn: variant.labelEn,
              packSize: variant.packSize,
              material: variant.material,
              capacity: variant.capacity,
              sterility: variant.sterility,
              closure: variant.closure,
            }
          : null,
        specificationText: item.specification ?? null,
        isManual: !product,
        quantity: String(item.quantity),
        unit: item.unit,
        quantityBasis: item.quantityBasis,
        notes: item.notes ?? null,
      };
    });
  }

  // ======================= Admin =======================

  async list(query: ListRfqsQuery): Promise<CursorResult<ReturnType<typeof toListItem>>> {
    const where: SQL[] = [];
    if (query.status) where.push(eq(rfqs.status, query.status));
    if (query.type) where.push(eq(rfqs.type, query.type));
    if (query.city) where.push(sql`lower(${rfqs.city}) like ${`%${escapeLike(query.city.toLowerCase())}%`} escape '\\'`);
    if (query.from) where.push(sql`${rfqs.createdAt} >= ${`${query.from}T00:00:00+03:00`}::timestamptz`);
    if (query.to) where.push(sql`${rfqs.createdAt} < (${`${query.to}T00:00:00+03:00`}::timestamptz + interval '1 day')`);
    if (query.q) {
      const like = `%${escapeLike(query.q.toLowerCase())}%`;
      const digits = query.q.replace(/[^\d+]/g, "");
      where.push(sql`(
        lower(${rfqs.referenceNumber}) like ${like} escape '\\'
        or lower(${rfqs.contactName}) like ${like} escape '\\'
        or lower(coalesce(${rfqs.email}, '')) like ${like} escape '\\'
        or lower(coalesce(${rfqs.company}, '')) like ${like} escape '\\'
        ${digits.length >= 4 ? sql`or ${rfqs.phone} like ${`%${digits}%`}` : sql``}
        or exists (select 1 from ${rfqItems} i where i.rfq_id = ${rfqs.id}
                   and (lower(i.product_name_snapshot) like ${like} escape '\\' or lower(coalesce(i.product_code_snapshot, '')) like ${like} escape '\\'))
      )`);
    }
    if (query.cursor) {
      const c = decodeCursor(query.cursor);
      where.push(sql`(${rfqs.createdAt}, ${rfqs.id}) < (${c.s}::timestamptz, ${c.i}::uuid)`);
    }

    const rows = await this.db
      .select({
        id: rfqs.id,
        referenceNumber: rfqs.referenceNumber,
        type: rfqs.type,
        status: rfqs.status,
        contactName: rfqs.contactName,
        company: rfqs.company,
        city: rfqs.city,
        phone: rfqs.phone,
        email: rfqs.email,
        createdAt: rfqs.createdAt,
        // timestamptz::text keeps microseconds; a JS Date would truncate and break keyset paging.
        cursorTs: sql<string>`${rfqs.createdAt}::text`,
        itemCount: sql<number>`(select count(*)::int from ${rfqItems} i where i.rfq_id = ${rfqs.id})`,
        attachmentCount: sql<number>`(select count(*)::int from ${rfqAttachments} a where a.rfq_id = ${rfqs.id})`,
        version: rfqs.version,
      })
      .from(rfqs)
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(rfqs.createdAt), desc(rfqs.id))
      .limit(query.limit + 1);

    return cursorResult(rows.map(toListItem), query.limit, (r) => ({ s: r.cursorTs, i: r.id }));
  }

  async get(id: string) {
    const [rfq] = await this.db.select().from(rfqs).where(eq(rfqs.id, id)).limit(1);
    if (!rfq) throw notFound("Quotation request not found.");
    const [items, projectRows, serviceRows, attachments, history] = await Promise.all([
      this.db.select().from(rfqItems).where(eq(rfqItems.rfqId, id)).orderBy(rfqItems.lineNo),
      this.db.select().from(rfqProjectDetails).where(eq(rfqProjectDetails.rfqId, id)),
      this.db.select().from(serviceEnquiries).where(eq(serviceEnquiries.rfqId, id)),
      this.db
        .select({
          id: rfqAttachments.id,
          purpose: rfqAttachments.purpose,
          filename: mediaAssets.originalFilename,
          mimeType: mediaAssets.mimeType,
          sizeBytes: mediaAssets.sizeBytes,
          createdAt: rfqAttachments.createdAt,
        })
        .from(rfqAttachments)
        .innerJoin(mediaAssets, eq(mediaAssets.id, rfqAttachments.mediaAssetId))
        .where(eq(rfqAttachments.rfqId, id))
        .orderBy(rfqAttachments.createdAt, rfqAttachments.id),
      this.db.select().from(rfqStatusHistory).where(eq(rfqStatusHistory.rfqId, id)).orderBy(desc(rfqStatusHistory.createdAt), desc(rfqStatusHistory.id)).limit(200),
    ]);
    return {
      ...rfq,
      createdAt: rfq.createdAt.toISOString(),
      updatedAt: rfq.updatedAt.toISOString(),
      submittedAt: rfq.submittedAt.toISOString(),
      items: items.map((i) => ({ ...i, quantity: i.quantity })),
      project: projectRows[0] ?? null,
      service: serviceRows[0] ?? null,
      attachments: attachments.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
      history: history.map((h) => ({ ...h, createdAt: h.createdAt.toISOString() })),
    };
  }

  async updateStatus(id: string, input: UpdateRfqStatusInput, actor: { userId: string; canOverride: boolean }, audit: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(rfqs).where(eq(rfqs.id, id)).for("update");
      if (!current) throw notFound("Quotation request not found.");
      if (current.version !== input.version) {
        throw conflict("VERSION_CONFLICT", "This request was updated by another team member. Reload it to see the latest status before changing it.", {
          currentVersion: current.version,
          currentStatus: current.status,
        });
      }
      const from = current.status as RfqStatus;
      const normal = canTransition(from, input.status);
      if (!normal) {
        if (!input.override || !actor.canOverride || from === input.status) {
          throw unprocessable("RFQ_INVALID_TRANSITION", `A request cannot move from ${from} to ${input.status}.`, { from, to: input.status });
        }
      }
      // Compare-and-swap on the version as a second line of defence behind the row lock.
      const updated = await tx
        .update(rfqs)
        .set({ status: input.status, version: sql`${rfqs.version} + 1`, updatedAt: new Date() })
        .where(and(eq(rfqs.id, id), eq(rfqs.version, input.version)))
        .returning({ id: rfqs.id, version: rfqs.version, status: rfqs.status });
      const row = updated[0];
      if (!row) throw conflict("VERSION_CONFLICT", "This request was updated by another team member.");
      await tx.insert(rfqStatusHistory).values({
        rfqId: id,
        previousStatus: from,
        nextStatus: input.status,
        changedBy: actor.userId,
        note: input.note ?? (normal ? null : "Status override"),
      });
      await this.audit.record(tx, audit, {
        action: "RFQ_STATUS_CHANGED",
        entityType: "rfq",
        entityId: id,
        summary: { from, to: input.status, override: !normal, note: input.note ?? null },
      });
      return { id: row.id, status: row.status, version: row.version };
    });
  }

  /** Signed URL minted on demand and never stored. Only callers with rfqs.read reach this. */
  async attachmentDownloadUrl(rfqId: string, attachmentId: string, audit: AuditContext) {
    const [row] = await this.db
      .select({ key: mediaAssets.storageKey, visibility: mediaAssets.visibility, filename: mediaAssets.originalFilename })
      .from(rfqAttachments)
      .innerJoin(mediaAssets, eq(mediaAssets.id, rfqAttachments.mediaAssetId))
      .where(and(eq(rfqAttachments.id, attachmentId), eq(rfqAttachments.rfqId, rfqId)))
      .limit(1);
    if (!row) throw notFound("Attachment not found.");
    const expiresInSeconds = 300;
    const url = await this.storage.presignGet({ visibility: row.visibility, key: row.key, expiresInSeconds, downloadFilename: row.filename });
    await this.audit.record(null, audit, { action: "RFQ_ATTACHMENT_ACCESSED", entityType: "rfq", entityId: rfqId, summary: { attachmentId } });
    return { url, expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(), filename: row.filename };
  }
}

function toListItem(r: {
  id: string; referenceNumber: string; type: string; status: string; contactName: string; company: string | null; city: string;
  phone: string | null; email: string | null; createdAt: Date; cursorTs: string; itemCount: number; attachmentCount: number; version: number;
}) {
  return { ...r, createdAt: r.createdAt.toISOString() };
}
