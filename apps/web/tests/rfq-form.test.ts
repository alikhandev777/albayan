import { describe, expect, it } from "vitest";
import { en, ar } from "@albayan/i18n";
import { buildRfqSchema, classifyFailure, emptyForm, toCreateRfq, type AttachmentState } from "@/lib/rfq-form";
import { ApiError, NetworkError } from "@albayan/api-client";

const schema = buildRfqSchema(en);
const valid = () => ({ ...emptyForm("LAB_PRODUCTS", "en"), contact: { ...emptyForm("LAB_PRODUCTS", "en").contact, name: "Salman", city: "Jeddah", phone: "0551234567" }, privacyAccepted: true });
const paths = (r: ReturnType<typeof schema.safeParse>) => (r.success ? [] : r.error.issues.map((i) => i.path.join(".")));

describe("RFQ form schema", () => {
  it("accepts a valid minimal lab request", () => expect(schema.safeParse(valid()).success).toBe(true));
  it("requires a phone or an email, and consent", () => {
    const f = valid();
    f.contact.phone = "";
    expect(paths(schema.safeParse(f))).toContain("contact.phone");
    f.contact.email = "a@b.co";
    expect(schema.safeParse(f).success).toBe(true);
    expect(paths(schema.safeParse({ ...f, privacyAccepted: false }))).toContain("privacyAccepted");
  });
  it("applies the per-type rules", () => {
    expect(paths(schema.safeParse({ ...valid(), type: "FURNITURE_PROJECT" }))).toContain("project.roomType");
    expect(paths(schema.safeParse({ ...valid(), type: "EQUIPMENT_SERVICE" }))).toEqual(expect.arrayContaining(["service.equipmentType", "service.issue"]));
  });
  it("validates quantities and phone formats", () => {
    const f = valid();
    f.manualItems = [{ name: "Tips", brand: "", specification: "", quantity: "0", unit: "pack", basis: "PACK", notes: "" }];
    expect(paths(schema.safeParse(f))).toContain("manualItems.0.quantity");
    f.manualItems[0]!.quantity = "10";
    f.contact.phone = "12";
    expect(paths(schema.safeParse(f))).toContain("contact.phone");
  });
  it("produces localised messages", () => {
    const r = buildRfqSchema(ar).safeParse({ ...valid(), contact: { ...valid().contact, name: "" } });
    expect(JSON.stringify(r)).toContain(ar.quote.validation.required);
  });
});

describe("payload", () => {
  it("sends catalogue ids only, includes finished uploads only, and omits blank optionals", () => {
    const f = valid();
    f.manualItems = [{ name: "Item X", brand: "", specification: "", quantity: "3", unit: "box", basis: "OTHER", notes: "" }];
    const att = (status: AttachmentState["status"], id: string): AttachmentState => ({ localId: id, name: `${id}.pdf`, size: 10, purpose: "PRODUCT_LIST", status, progress: 100, uploadId: id, uploadToken: `${id}-token`.padEnd(30, "x") });
    f.attachments = [att("done", "a"), att("error", "b"), att("uploading", "c")];
    const body = toCreateRfq(f, [{ key: "k", productId: "p1", variantId: "v1", slug: "s", name: "N", code: "C", brand: "B", variantLabel: "L", quantity: 2, unit: "pack", basis: "PACK", notes: "" }], "en", "2026-01");
    expect(body.items).toEqual([
      { productId: "p1", variantId: "v1", quantity: 2, unit: "pack", quantityBasis: "PACK" },
      { manualName: "Item X", quantity: 3, unit: "box", quantityBasis: "OTHER" },
    ]);
    expect(body.attachments).toHaveLength(1);
    expect(body.privacyAccepted).toBe(true);
    expect(JSON.stringify(body)).not.toMatch(/price|"name":"N"/); // browser never asserts product names or prices
    expect(body.contact).toEqual({ name: "Salman", city: "Jeddah", phone: "0551234567", preferredLanguage: "en" });
  });
  it("drops product rows from a furniture request", () => {
    const f = { ...valid(), type: "FURNITURE_PROJECT" as const };
    f.project.roomType = "Classroom";
    const body = toCreateRfq(f, [{ key: "k", productId: "p", variantId: null, slug: "s", name: "N", code: null, brand: null, variantLabel: null, quantity: 1, unit: "piece", basis: "PIECE", notes: "" }], "en", "v");
    expect(body.items).toEqual([]);
    expect(body.project?.roomType).toBe("Classroom");
  });
});

describe("failure classification", () => {
  it("maps API codes to recoverable outcomes", () => {
    expect(classifyFailure(new NetworkError(), en).kind).toBe("network");
    expect(classifyFailure(new ApiError(422, { code: "RFQ_INVALID_ITEM" }), en).kind).toBe("items");
    expect(classifyFailure(new ApiError(429, { code: "RATE_LIMITED" }), en).kind).toBe("rateLimited");
    expect(classifyFailure(new ApiError(400, { code: "VALIDATION_FAILED", details: { issues: [{ path: "contact.email", message: "bad" }] } }), en)).toEqual({ kind: "fields", fields: [{ path: "contact.email", message: "bad" }] });
    expect(classifyFailure(new Error("boom"), en).kind).toBe("generic");
  });
});
