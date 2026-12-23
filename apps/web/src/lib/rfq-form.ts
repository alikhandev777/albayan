import { z } from "zod";
import type { CreateRfqDto } from "@albayan/api-client";
import { ApiError, NetworkError } from "@albayan/api-client";
import { fmt, type Locale, type Messages } from "@albayan/i18n";
import { DIMENSION_UNITS, QUANTITY_UNITS, normalizePhone } from "@albayan/validation";
import type { QuoteItem } from "@/store/quote";

export const RFQ_TYPES = ["LAB_PRODUCTS", "FURNITURE_PROJECT", "COMBINED", "EQUIPMENT_SERVICE"] as const;
export type RfqTypeValue = (typeof RFQ_TYPES)[number];
export const ATTACHMENT_PURPOSES = ["PRODUCT_LIST", "FLOOR_PLAN", "SKETCH", "PHOTO", "NAMEPLATE", "PRODUCT_LABEL", "OTHER"] as const;
export type AttachmentPurpose = (typeof ATTACHMENT_PURPOSES)[number];

export type AttachmentState = {
  localId: string;
  name: string;
  size: number;
  purpose: AttachmentPurpose;
  status: "uploading" | "done" | "error";
  progress: number;
  uploadId?: string;
  uploadToken?: string;
  error?: string;
};

/** Typed free-text rows for items that are not (yet) in the catalogue — "Send us your item code". */
export const manualItemSchema = (m: Messages) =>
  z.object({
    name: z.string().trim().min(1, m.quote.validation.required).max(200),
    brand: z.string().trim().max(100),
    specification: z.string().trim().max(1000),
    quantity: z
      .string()
      .trim()
      .refine((v) => v !== "" && Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 1_000_000, m.quote.validation.positive),
    unit: z.enum(QUANTITY_UNITS),
    basis: z.enum(["PACK", "PIECE", "OTHER"]),
    notes: z.string().trim().max(500),
  });

export function buildRfqSchema(m: Messages) {
  const v = m.quote.validation;
  const optionalPhone = z
    .string()
    .trim()
    .refine((s) => s === "" || normalizePhone(s) !== null, v.phone);
  const optionalEmail = z
    .string()
    .trim()
    .refine((s) => s === "" || z.string().email().safeParse(s).success, v.email);

  return z
    .object({
      type: z.enum(RFQ_TYPES),
      contact: z.object({
        name: z.string().trim().min(2, v.required).max(120),
        company: z.string().trim().max(160),
        department: z.string().trim().max(120),
        city: z.string().trim().min(2, v.required).max(100),
        phone: optionalPhone,
        email: optionalEmail,
        preferredLanguage: z.enum(["", "en", "ar"]),
      }),
      manualItems: z.array(manualItemSchema(m)).max(50),
      project: z.object({
        roomType: z.string().trim().max(120),
        seatCount: z.string().trim().refine((s) => s === "" || (Number.isInteger(Number(s)) && Number(s) > 0 && Number(s) <= 100_000), v.positive),
        quantitiesText: z.string().trim().max(1000),
        dimensions: z.string().trim().max(500),
        dimensionUnit: z.enum(["", ...DIMENSION_UNITS]),
        materials: z.string().trim().max(500),
        siteLocation: z.string().trim().max(300),
        installationNeeded: z.string().trim().max(300),
      }),
      service: z.object({
        equipmentType: z.string().trim().max(160),
        manufacturer: z.string().trim().max(120),
        model: z.string().trim().max(120),
        issue: z.string().trim().max(2000),
        siteLocation: z.string().trim().max(300),
      }),
      preferredDeliveryDate: z.string().refine((s) => s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s), v.past),
      notes: z.string().trim().max(4000),
      privacyAccepted: z.boolean(),
      attachments: z.array(z.custom<AttachmentState>()).max(10),
    })
    .superRefine((f, ctx) => {
      const add = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
      if (!f.contact.phone && !f.contact.email) add(["contact", "phone"], v.channel);
      if (!f.privacyAccepted) add(["privacyAccepted"], v.privacy);
      if (f.preferredDeliveryDate && f.preferredDeliveryDate < new Date().toISOString().slice(0, 10)) add(["preferredDeliveryDate"], v.past);
      const needsProducts = f.type === "LAB_PRODUCTS" || f.type === "COMBINED";
      const needsProject = f.type === "FURNITURE_PROJECT" || f.type === "COMBINED";
      if (needsProject && f.project.roomType.length < 2) add(["project", "roomType"], v.required);
      if (f.type === "EQUIPMENT_SERVICE") {
        if (f.service.equipmentType.length < 2) add(["service", "equipmentType"], v.required);
        if (f.service.issue.length < 5) add(["service", "issue"], fmt(v.minLength, { min: 5 }));
      }
      void needsProducts;
    });
}

export type RfqFormValues = z.infer<ReturnType<typeof buildRfqSchema>>;

export const emptyForm = (type: RfqTypeValue, locale: Locale, prefill: Partial<{ roomType: string; code: string; brand: string }> = {}): RfqFormValues => ({
  type,
  contact: { name: "", company: "", department: "", city: "", phone: "", email: "", preferredLanguage: locale },
  manualItems: prefill.code ? [{ name: prefill.code, brand: prefill.brand ?? "", specification: "", quantity: "1", unit: "piece", basis: "PIECE", notes: "" }] : [],
  project: { roomType: prefill.roomType ?? "", seatCount: "", quantitiesText: "", dimensions: "", dimensionUnit: "", materials: "", siteLocation: "", installationNeeded: "" },
  service: { equipmentType: "", manufacturer: "", model: "", issue: "", siteLocation: "" },
  preferredDeliveryDate: "",
  notes: "",
  privacyAccepted: false,
  attachments: [],
});

const opt = (s: string) => (s.trim() === "" ? undefined : s.trim());

/**
 * Builds the exact request body for POST /rfqs, typed by the generated contract. Catalogue lines carry ids only —
 * the server re-validates them and snapshots names/codes, so nothing price- or spec-related is sent from the browser.
 */
export function toCreateRfq(f: RfqFormValues, catalogue: QuoteItem[], locale: Locale, privacyNoticeVersion: string): CreateRfqDto {
  const wantsProducts = f.type === "LAB_PRODUCTS" || f.type === "COMBINED";
  const wantsProject = f.type === "FURNITURE_PROJECT" || f.type === "COMBINED";
  const items: NonNullable<CreateRfqDto["items"]> = wantsProducts
    ? [
        ...catalogue.map((c) => ({
          productId: c.productId,
          ...(c.variantId ? { variantId: c.variantId } : {}),
          ...(c.notes ? { notes: c.notes } : {}),
          quantity: c.quantity,
          unit: c.unit,
          quantityBasis: c.basis,
        })),
        ...f.manualItems.map((r) => ({
          manualName: r.name,
          ...(opt(r.brand) ? { brand: opt(r.brand) as string } : {}),
          ...(opt(r.specification) ? { specification: opt(r.specification) as string } : {}),
          ...(opt(r.notes) ? { notes: opt(r.notes) as string } : {}),
          quantity: Number(r.quantity),
          unit: r.unit,
          quantityBasis: r.basis,
        })),
      ]
    : [];
  const done = f.attachments.filter((a) => a.status === "done" && a.uploadId && a.uploadToken);
  return {
    type: f.type,
    locale,
    contact: {
      name: f.contact.name,
      city: f.contact.city,
      ...(opt(f.contact.company) ? { company: opt(f.contact.company) as string } : {}),
      ...(opt(f.contact.department) ? { department: opt(f.contact.department) as string } : {}),
      ...(opt(f.contact.phone) ? { phone: opt(f.contact.phone) as string } : {}),
      ...(opt(f.contact.email) ? { email: opt(f.contact.email) as string } : {}),
      ...(f.contact.preferredLanguage ? { preferredLanguage: f.contact.preferredLanguage } : {}),
    },
    ...(opt(f.preferredDeliveryDate) ? { preferredDeliveryDate: f.preferredDeliveryDate } : {}),
    ...(opt(f.notes) ? { notes: opt(f.notes) as string } : {}),
    privacyAccepted: true,
    privacyNoticeVersion,
    items,
    ...(wantsProject
      ? {
          project: {
            roomType: f.project.roomType,
            ...(opt(f.project.seatCount) ? { seatCount: Number(f.project.seatCount) } : {}),
            ...(opt(f.project.quantitiesText) ? { quantitiesText: opt(f.project.quantitiesText) as string } : {}),
            ...(opt(f.project.dimensions) ? { dimensions: opt(f.project.dimensions) as string } : {}),
            ...(f.project.dimensionUnit ? { dimensionUnit: f.project.dimensionUnit } : {}),
            ...(opt(f.project.materials) ? { materials: opt(f.project.materials) as string } : {}),
            ...(opt(f.project.siteLocation) ? { siteLocation: opt(f.project.siteLocation) as string } : {}),
            ...(opt(f.project.installationNeeded) ? { installationNeeded: opt(f.project.installationNeeded) as string } : {}),
          },
        }
      : {}),
    ...(f.type === "EQUIPMENT_SERVICE"
      ? {
          service: {
            equipmentType: f.service.equipmentType,
            issue: f.service.issue,
            ...(opt(f.service.manufacturer) ? { manufacturer: opt(f.service.manufacturer) as string } : {}),
            ...(opt(f.service.model) ? { model: opt(f.service.model) as string } : {}),
            ...(opt(f.service.siteLocation) ? { siteLocation: opt(f.service.siteLocation) as string } : {}),
          },
        }
      : {}),
    attachments: done.map((a) => ({ uploadId: a.uploadId as string, uploadToken: a.uploadToken as string })),
  };
}

export type SubmitFailure =
  | { kind: "fields"; fields: Array<{ path: string; message: string }> }
  | { kind: "items" | "attachments" | "rateLimited" | "network" | "generic"; message: string };

/** Translates API/network failures into user-facing outcomes. The form keeps every entered value. */
export function classifyFailure(err: unknown, m: Messages): SubmitFailure {
  if (err instanceof NetworkError) return { kind: "network", message: m.quote.errors.network };
  if (err instanceof ApiError) {
    if (err.code === "VALIDATION_FAILED" && err.issues.length > 0) return { kind: "fields", fields: err.issues };
    if (err.code === "RFQ_INVALID_ITEM") return { kind: "items", message: m.quote.errors.itemUnavailable };
    if (err.code === "RFQ_INVALID_ATTACHMENT") return { kind: "attachments", message: m.quote.errors.attachmentInvalid };
    if (err.code === "RATE_LIMITED") return { kind: "rateLimited", message: m.quote.errors.rateLimited };
  }
  return { kind: "generic", message: m.quote.errors.generic };
}

/** Maps a server issue path (contact.phone, items.0.quantity) to a form field path where one exists. */
export function serverPathToField(path: string): string {
  if (path.startsWith("items.")) return "manualItems" + path.slice("items".length);
  return path;
}
