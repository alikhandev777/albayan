import { pgEnum } from "drizzle-orm/pg-core";

export const publishStatus = pgEnum("publish_status", ["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const verificationStatus = pgEnum("verification_status", ["PENDING", "VERIFIED", "REJECTED"]);
export const mediaVisibility = pgEnum("media_visibility", ["PUBLIC", "PRIVATE"]);
export const rfqType = pgEnum("rfq_type", ["LAB_PRODUCTS", "FURNITURE_PROJECT", "COMBINED", "EQUIPMENT_SERVICE"]);
export const rfqStatus = pgEnum("rfq_status", [
  "SUBMITTED",
  "UNDER_REVIEW",
  "NEEDS_INFORMATION",
  "QUOTATION_PREPARED",
  "CONTACTED",
  "CLOSED_WON",
  "CLOSED_LOST",
  "CANCELLED",
]);
export const quantityBasis = pgEnum("quantity_basis", ["PACK", "PIECE", "OTHER"]);
export const attachmentPurpose = pgEnum("attachment_purpose", [
  "PRODUCT_LIST",
  "FLOOR_PLAN",
  "SKETCH",
  "PHOTO",
  "NAMEPLATE",
  "PRODUCT_LABEL",
  "OTHER",
]);
export const uploadStatus = pgEnum("upload_status", ["PENDING", "FINALIZED", "ATTACHED", "EXPIRED"]);
export const idempotencyStatus = pgEnum("idempotency_status", ["IN_PROGRESS", "COMPLETED"]);
export const outboxStatus = pgEnum("outbox_status", ["PENDING", "PROCESSING", "SENT", "FAILED"]);
export const projectKind = pgEnum("project_kind", ["CONCEPT", "COMPLETED"]);
export const furnitureKind = pgEnum("furniture_kind", [
  "LABORATORY",
  "EDUCATION",
  "OFFICE",
  "KITCHEN",
  "HOME",
  "INTERIOR_DOORS",
  "PARTITIONS",
]);
export const projectMediaRole = pgEnum("project_media_role", ["FINISHED", "DRAWING", "DETAIL", "BEFORE"]);
export const documentType = pgEnum("document_type", ["DATA_SHEET", "CATALOGUE", "MANUAL", "CERTIFICATE", "OTHER"]);
export const adminUserStatus = pgEnum("admin_user_status", ["ACTIVE", "DISABLED"]);
