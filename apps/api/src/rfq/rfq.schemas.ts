import { z } from "zod";
import { DIMENSION_UNITS, QUANTITY_UNITS, normalizePhone } from "@albayan/validation";
import { RFQ_STATUSES, RFQ_TYPES } from "./rfq.domain";

/** Empty strings from forms mean "not provided". */
const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const text = (max: number) => z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());
const requiredText = (min: number, max: number) => z.string().trim().min(min).max(max);

const phoneField = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .max(40)
    .transform((value, ctx) => {
      const normalized = normalizePhone(value);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: "Enter a valid phone number, for example +966 5X XXX XXXX." });
        return z.NEVER;
      }
      return normalized;
    })
    .optional(),
);

const emailField = z.preprocess(emptyToUndefined, z.string().trim().max(254).email().transform((v) => v.toLowerCase()).optional());

export const rfqContactSchema = z.object({
  name: requiredText(2, 120),
  company: text(160),
  department: text(120),
  city: requiredText(2, 100),
  phone: phoneField,
  email: emailField,
  preferredLanguage: z.preprocess(emptyToUndefined, z.enum(["en", "ar"]).optional()),
});

export const rfqItemInputSchema = z
  .object({
    productId: z.string().uuid().optional(),
    variantId: z.string().uuid().optional(),
    manualName: text(200),
    manualCode: text(100),
    brand: text(100),
    specification: text(1000),
    quantity: z
      .number()
      .positive()
      .max(1_000_000)
      .refine((n) => Math.abs(n * 1000 - Math.round(n * 1000)) < 1e-6, "At most 3 decimal places."),
    unit: z.enum(QUANTITY_UNITS),
    quantityBasis: z.enum(["PACK", "PIECE", "OTHER"]).default("PIECE"),
    notes: text(500),
  })
  .superRefine((item, ctx) => {
    if (item.variantId && !item.productId) {
      ctx.addIssue({ code: "custom", path: ["variantId"], message: "A variant requires its product." });
    }
    if (!item.productId && !item.manualName && !item.manualCode) {
      ctx.addIssue({ code: "custom", path: ["manualName"], message: "Enter a product name or item code." });
    }
  });

export const rfqProjectInputSchema = z.object({
  roomType: requiredText(2, 120),
  seatCount: z.number().int().positive().max(100_000).optional(),
  quantitiesText: text(1000),
  dimensions: text(500),
  dimensionUnit: z.preprocess(emptyToUndefined, z.enum(DIMENSION_UNITS).optional()),
  materials: text(500),
  siteLocation: text(300),
  installationNeeded: text(300),
});

export const rfqServiceInputSchema = z.object({
  equipmentType: requiredText(2, 160),
  manufacturer: text(120),
  model: text(120),
  issue: requiredText(5, 2000),
  siteLocation: text(300),
});

export const rfqAttachmentRefSchema = z.object({
  uploadId: z.string().uuid(),
  uploadToken: z.string().min(20).max(200),
});

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD.")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "Not a valid date.");

export const createRfqSchema = z
  .object({
    type: z.enum(RFQ_TYPES),
    locale: z.enum(["en", "ar"]).default("en"),
    contact: rfqContactSchema,
    preferredDeliveryDate: z.preprocess(emptyToUndefined, isoDate.optional()),
    notes: text(4000),
    privacyAccepted: z.literal(true, { error: "You must accept the privacy notice to send your request." }),
    privacyNoticeVersion: z.string().trim().min(1).max(40),
    items: z.array(rfqItemInputSchema).max(100).default([]),
    project: rfqProjectInputSchema.optional(),
    service: rfqServiceInputSchema.optional(),
    attachments: z.array(rfqAttachmentRefSchema).max(10).default([]),
  })
  .superRefine((rfq, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    if (!rfq.contact.phone && !rfq.contact.email) {
      issue(["contact", "phone"], "Enter a phone number or an email address so we can reach you.");
    }
    const hasItems = rfq.items.length > 0;
    switch (rfq.type) {
      case "LAB_PRODUCTS":
        // Either rows or an uploaded list ("Accept an Excel or PDF list instead of manual entry").
        if (!hasItems && rfq.attachments.length === 0) issue(["items"], "Add at least one product or upload your list.");
        if (rfq.project) issue(["project"], "Project details do not apply to a laboratory products request.");
        if (rfq.service) issue(["service"], "Service details do not apply to a laboratory products request.");
        break;
      case "FURNITURE_PROJECT":
        if (!rfq.project) issue(["project"], "Describe the room or project.");
        if (hasItems) issue(["items"], "Product rows do not apply to a furniture project. Use a combined request instead.");
        if (rfq.service) issue(["service"], "Service details do not apply to a furniture request.");
        break;
      case "COMBINED":
        if (!rfq.project) issue(["project"], "Describe the room or project.");
        if (!hasItems && rfq.attachments.length === 0) issue(["items"], "Add at least one product or upload your list.");
        if (rfq.service) issue(["service"], "Service details do not apply to a combined request.");
        break;
      case "EQUIPMENT_SERVICE":
        if (!rfq.service) issue(["service"], "Describe the equipment and the issue.");
        if (hasItems) issue(["items"], "Product rows do not apply to a service request.");
        if (rfq.project) issue(["project"], "Project details do not apply to a service request.");
        break;
    }
    if (rfq.preferredDeliveryDate) {
      const today = new Date().toISOString().slice(0, 10);
      if (rfq.preferredDeliveryDate < today) issue(["preferredDeliveryDate"], "The preferred delivery date cannot be in the past.");
    }
  });

export type CreateRfqInput = z.infer<typeof createRfqSchema>;

export const rfqStatusSchema = z.enum(RFQ_STATUSES);

export const updateRfqStatusSchema = z.object({
  status: rfqStatusSchema,
  note: z.preprocess(emptyToUndefined, z.string().trim().max(2000).optional()),
  /** The version the admin was looking at. A stale value yields 409 instead of silently overwriting. */
  version: z.number().int().positive(),
  override: z.boolean().default(false),
});
export type UpdateRfqStatusInput = z.infer<typeof updateRfqStatusSchema>;

export const listRfqsQuerySchema = z.object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: rfqStatusSchema.optional(),
  type: z.enum(RFQ_TYPES).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  q: z.string().trim().min(1).max(100).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});
export type ListRfqsQuery = z.infer<typeof listRfqsQuerySchema>;
