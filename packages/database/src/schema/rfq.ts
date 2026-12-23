import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  attachmentPurpose,
  idempotencyStatus,
  outboxStatus,
  quantityBasis,
  rfqStatus,
  rfqType,
} from "./enums";
import { adminUsers } from "./identity";
import { mediaAssets, productVariants, products } from "./catalogue";
import { createdAt, id, tstz, updatedAt, version } from "./_shared";

export const rfqs = pgTable(
  "rfqs",
  {
    id: id(),
    /** Public reference (AB-RFQ-YYYY-NNNNNN). Generated server-side from reference_counters, immutable. */
    referenceNumber: text("reference_number").notNull().unique(),
    type: rfqType("type").notNull(),
    status: rfqStatus("status").notNull().default("SUBMITTED"),
    contactName: text("contact_name").notNull(),
    company: text("company"),
    department: text("department"),
    city: text("city").notNull(),
    /** Normalised international format (E.164). */
    phone: text("phone"),
    email: text("email"),
    preferredLanguage: text("preferred_language"),
    preferredDeliveryDate: date("preferred_delivery_date"),
    notes: text("notes"),
    privacyNoticeVersion: text("privacy_notice_version").notNull(),
    sourceLocale: text("source_locale").notNull().default("en"),
    submittedAt: tstz("submitted_at").notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    check("rfqs_contact_channel", sql`${t.phone} is not null or ${t.email} is not null`),
    check("rfqs_reference_format", sql`${t.referenceNumber} ~ '^AB-RFQ-[0-9]{4}-[0-9]{6,}$'`),
    index("rfqs_status_created_idx").on(t.status, t.createdAt.desc(), t.id.desc()),
    index("rfqs_created_idx").on(t.createdAt.desc(), t.id.desc()),
    index("rfqs_type_idx").on(t.type, t.createdAt.desc(), t.id.desc()),
    index("rfqs_email_lower_idx").on(sql`lower(${t.email})`),
    index("rfqs_phone_idx").on(t.phone),
    index("rfqs_contact_name_trgm_idx").using("gin", sql`lower(${t.contactName}) gin_trgm_ops`),
  ],
);

export const rfqItems = pgTable(
  "rfq_items",
  {
    id: id(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),
    lineNo: integer("line_no").notNull(),
    // Live references are restrict: archive, never hard-delete, a product used by an RFQ.
    productId: uuid("product_id").references(() => products.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "restrict" }),
    // Historical snapshots — an RFQ must stay understandable when the catalogue changes.
    productNameSnapshot: text("product_name_snapshot").notNull(),
    productCodeSnapshot: text("product_code_snapshot"),
    brandSnapshot: text("brand_snapshot"),
    variantSnapshot: jsonb("variant_snapshot").$type<Record<string, unknown>>(),
    specificationText: text("specification_text"),
    /** True for rows the customer typed in ("Send us your item code") rather than picked from the catalogue. */
    isManual: boolean("is_manual").notNull().default(false),
    quantity: numeric("quantity", { precision: 12, scale: 3, mode: "string" }).notNull(),
    unit: text("unit").notNull(),
    quantityBasis: quantityBasis("quantity_basis").notNull().default("PIECE"),
    notes: text("notes"),
  },
  (t) => [
    check("rfq_items_quantity_positive", sql`${t.quantity} > 0`),
    check("rfq_items_variant_requires_product", sql`${t.variantId} is null or ${t.productId} is not null`),
    uniqueIndex("rfq_items_line_uq").on(t.rfqId, t.lineNo),
    index("rfq_items_product_idx").on(t.productId),
    index("rfq_items_code_idx").on(sql`lower(${t.productCodeSnapshot})`),
  ],
);

/** 1:1 furniture/project requirement detail for FURNITURE_PROJECT and COMBINED requests. */
export const rfqProjectDetails = pgTable(
  "rfq_project_details",
  {
    rfqId: uuid("rfq_id")
      .primaryKey()
      .references(() => rfqs.id, { onDelete: "cascade" }),
    roomType: text("room_type").notNull(),
    seatCount: integer("seat_count"),
    quantitiesText: text("quantities_text"),
    dimensions: text("dimensions"),
    dimensionUnit: text("dimension_unit"),
    materials: text("materials"),
    siteLocation: text("site_location"),
    installationNeeded: text("installation_needed"),
  },
  (t) => [check("rfq_project_seat_count_positive", sql`${t.seatCount} is null or ${t.seatCount} > 0`)],
);

/** 1:1 detail for EQUIPMENT_SERVICE requests. Availability is confirmed manually per model. */
export const serviceEnquiries = pgTable("service_enquiries", {
  rfqId: uuid("rfq_id")
    .primaryKey()
    .references(() => rfqs.id, { onDelete: "cascade" }),
  equipmentType: text("equipment_type").notNull(),
  manufacturer: text("manufacturer"),
  model: text("model"),
  issue: text("issue").notNull(),
  siteLocation: text("site_location"),
});

export const rfqAttachments = pgTable(
  "rfq_attachments",
  {
    id: id(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),
    mediaAssetId: uuid("media_asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    purpose: attachmentPurpose("purpose").notNull().default("OTHER"),
    createdAt: createdAt(),
  },
  (t) => [
    // A given stored file can belong to one RFQ only; stops cross-RFQ file reuse.
    uniqueIndex("rfq_attachments_media_uq").on(t.mediaAssetId),
    index("rfq_attachments_rfq_idx").on(t.rfqId),
  ],
);

export const rfqStatusHistory = pgTable(
  "rfq_status_history",
  {
    id: id(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),
    previousStatus: rfqStatus("previous_status"),
    nextStatus: rfqStatus("next_status").notNull(),
    changedBy: uuid("changed_by").references(() => adminUsers.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("rfq_status_history_rfq_idx").on(t.rfqId, t.createdAt.desc(), t.id.desc())],
);

export const contactEnquiries = pgTable(
  "contact_enquiries",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    message: text("message").notNull(),
    privacyNoticeVersion: text("privacy_notice_version").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check("contact_enquiries_channel", sql`${t.phone} is not null or ${t.email} is not null`),
    index("contact_enquiries_created_idx").on(t.createdAt.desc(), t.id.desc()),
  ],
);

/**
 * Concurrency-safe, gap-free counters. `INSERT .. ON CONFLICT DO UPDATE SET value = value + 1 RETURNING value`
 * takes the row lock, so two concurrent transactions can never receive the same number.
 */
export const referenceCounters = pgTable("reference_counters", {
  scope: text("scope").primaryKey(),
  value: bigint("value", { mode: "number" }).notNull(),
});

export const idempotencyRecords = pgTable(
  "idempotency_records",
  {
    id: id(),
    /** "public" for anonymous endpoints, "admin:<userId>" for authenticated ones. */
    scope: text("scope").notNull(),
    key: text("key").notNull(),
    method: text("method").notNull(),
    route: text("route").notNull(),
    requestHash: text("request_hash").notNull(),
    status: idempotencyStatus("status").notNull().default("IN_PROGRESS"),
    responseStatus: integer("response_status"),
    responseBody: jsonb("response_body").$type<unknown>(),
    createdAt: createdAt(),
    expiresAt: tstz("expires_at").notNull(),
  },
  (t) => [
    uniqueIndex("idempotency_scope_key_uq").on(t.scope, t.key),
    index("idempotency_expires_idx").on(t.expiresAt),
  ],
);

/** Transactional outbox: notifications are written in the RFQ transaction and delivered after commit. */
export const outboxEvents = pgTable(
  "outbox_events",
  {
    id: id(),
    topic: text("topic").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: outboxStatus("status").notNull().default("PENDING"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: tstz("next_attempt_at").notNull().defaultNow(),
    lastError: text("last_error"),
    createdAt: createdAt(),
    processedAt: tstz("processed_at"),
  },
  (t) => [index("outbox_pending_idx").on(t.status, t.nextAttemptAt)],
);
