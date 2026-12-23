import { beforeEach, describe, expect, it } from "vitest";
import { MAX_LINES, itemKey, sanitize, useQuoteStore } from "@/store/quote";

const P1 = "3f0c6d9a-8a52-4c1e-9b0e-2f6f9e4a1c11";
const V1 = "4f0c6d9a-8a52-4c1e-9b0e-2f6f9e4a1c22";
const base = { productId: P1, variantId: null, slug: "tube", name: "Tube", code: "T-1", brand: "ABDOS", variantLabel: null, quantity: 2, unit: "pack" as const, basis: "PACK" as const };

beforeEach(() => { localStorage.clear(); useQuoteStore.setState({ items: [] }); });

describe("quote basket", () => {
  it("merges identical product/variant rows instead of duplicating them", () => {
    const { add } = useQuoteStore.getState();
    expect(add(base)).toBe("added");
    expect(add({ ...base, quantity: 3 })).toBe("merged");
    expect(useQuoteStore.getState().items).toHaveLength(1);
    expect(useQuoteStore.getState().items[0]!.quantity).toBe(5);
  });
  it("keeps different variants of one product as separate lines and preserves the chosen variant", () => {
    const { add } = useQuoteStore.getState();
    add({ ...base, variantId: V1, variantLabel: "Sterile, 25" });
    add(base);
    const items = useQuoteStore.getState().items;
    expect(items.map((i) => i.key)).toEqual([itemKey(P1, V1), itemKey(P1, null)]);
    expect(items[0]!.variantLabel).toBe("Sterile, 25");
  });
  it("clamps quantities, caps the number of lines and never holds prices", () => {
    const { add, setQuantity } = useQuoteStore.getState();
    add(base);
    setQuantity(itemKey(P1, null), 9_999_999);
    expect(useQuoteStore.getState().items[0]!.quantity).toBe(1_000_000);
    setQuantity(itemKey(P1, null), -4);
    expect(useQuoteStore.getState().items[0]!.quantity).toBeGreaterThan(0);
    for (let i = 0; i < MAX_LINES + 5; i++) add({ ...base, productId: `3f0c6d9a-8a52-4c1e-9b0e-${String(i).padStart(12, "0")}` });
    expect(useQuoteStore.getState().items.length).toBe(MAX_LINES);
    expect(JSON.stringify(useQuoteStore.getState().items)).not.toMatch(/price/i);
  });
  it("treats tampered localStorage as untrusted", () => {
    const dirty = [
      base, base, // duplicate
      { ...base, productId: "not-a-uuid" },
      { ...base, productId: V1, quantity: "<script>", unit: "bogus", name: "x".repeat(1000) },
      "string", null, 42,
    ];
    const clean = sanitize(dirty);
    expect(clean).toHaveLength(2);
    expect(clean[1]!.unit).toBe("piece");
    expect(clean[1]!.name.length).toBeLessThanOrEqual(250);
    expect(sanitize({ not: "an array" })).toEqual([]);
  });
});
