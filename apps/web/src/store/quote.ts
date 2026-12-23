"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { QUANTITY_UNITS, type QuantityUnit } from "@albayan/validation";
import { useSyncExternalStore } from "react";

export type QuoteBasis = "PACK" | "PIECE" | "OTHER";

/**
 * One catalogue line in the quote list. This is a REQUEST basket, not a payment cart: no prices, no checkout.
 * The server re-validates every id on submission and snapshots product data, so nothing here is trusted.
 */
export type QuoteItem = {
  key: string;
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  code: string | null;
  brand: string | null;
  variantLabel: string | null;
  quantity: number;
  unit: QuantityUnit;
  basis: QuoteBasis;
  notes: string;
};

export const MAX_QTY = 1_000_000;
export const MAX_LINES = 100;
export const itemKey = (productId: string, variantId: string | null) => `${productId}:${variantId ?? ""}`;
const clampQty = (n: number) => (Number.isFinite(n) ? Math.min(MAX_QTY, Math.max(0.001, Math.round(n * 1000) / 1000)) : 1);

type State = {
  items: QuoteItem[];
  add: (item: Omit<QuoteItem, "key" | "notes"> & { notes?: string }) => "added" | "merged" | "full";
  setQuantity: (key: string, quantity: number) => void;
  setUnit: (key: string, unit: QuantityUnit) => void;
  setBasis: (key: string, basis: QuoteBasis) => void;
  setNotes: (key: string, notes: string) => void;
  remove: (key: string) => void;
  clear: () => void;
};

export const useQuoteStore = create<State>()(
  persist(
    (set, get) => ({
      items: [],
      add: (incoming) => {
        const key = itemKey(incoming.productId, incoming.variantId);
        const existing = get().items.find((i) => i.key === key);
        if (existing) {
          // Identical product/variant rows are merged instead of duplicated.
          set({ items: get().items.map((i) => (i.key === key ? { ...i, quantity: clampQty(i.quantity + incoming.quantity) } : i)) });
          return "merged";
        }
        if (get().items.length >= MAX_LINES) return "full";
        set({ items: [...get().items, { ...incoming, key, quantity: clampQty(incoming.quantity), notes: incoming.notes ?? "" }] });
        return "added";
      },
      setQuantity: (key, quantity) => set({ items: get().items.map((i) => (i.key === key ? { ...i, quantity: clampQty(quantity) } : i)) }),
      setUnit: (key, unit) => set({ items: get().items.map((i) => (i.key === key ? { ...i, unit } : i)) }),
      setBasis: (key, basis) => set({ items: get().items.map((i) => (i.key === key ? { ...i, basis } : i)) }),
      setNotes: (key, notes) => set({ items: get().items.map((i) => (i.key === key ? { ...i, notes: notes.slice(0, 500) } : i)) }),
      remove: (key) => set({ items: get().items.filter((i) => i.key !== key) }),
      clear: () => set({ items: [] }),
    }),
    {
      name: "albayan.quote.v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Only the non-sensitive basket is persisted — never contact details or files.
      partialize: (s) => ({ items: s.items }),
      // localStorage is user-editable: drop anything that does not look like a valid line.
      merge: (persisted, current) => ({ ...current, items: sanitize((persisted as { items?: unknown } | undefined)?.items) }),
      skipHydration: false,
    },
  ),
);

export function sanitize(raw: unknown): QuoteItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: QuoteItem[] = [];
  for (const r of raw.slice(0, MAX_LINES)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const productId = typeof o.productId === "string" && /^[0-9a-f-]{36}$/i.test(o.productId) ? o.productId : null;
    const variantId = typeof o.variantId === "string" && /^[0-9a-f-]{36}$/i.test(o.variantId) ? o.variantId : null;
    if (!productId || typeof o.name !== "string" || typeof o.slug !== "string") continue;
    const key = itemKey(productId, variantId);
    if (seen.has(key)) continue;
    seen.add(key);
    const unit = (QUANTITY_UNITS as readonly string[]).includes(o.unit as string) ? (o.unit as QuantityUnit) : "piece";
    const basis = o.basis === "PACK" || o.basis === "OTHER" ? o.basis : "PIECE";
    out.push({
      key, productId, variantId, slug: o.slug.slice(0, 120), name: o.name.slice(0, 250),
      code: typeof o.code === "string" ? o.code.slice(0, 100) : null,
      brand: typeof o.brand === "string" ? o.brand.slice(0, 120) : null,
      variantLabel: typeof o.variantLabel === "string" ? o.variantLabel.slice(0, 200) : null,
      quantity: clampQty(typeof o.quantity === "number" ? o.quantity : 1), unit, basis,
      notes: typeof o.notes === "string" ? o.notes.slice(0, 500) : "",
    });
  }
  return out;
}

/** True once persisted state has been read on the client; use it to avoid server/client markup mismatches. */
export function useQuoteHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const unsub = useQuoteStore.persist.onFinishHydration(cb);
      return unsub;
    },
    () => useQuoteStore.persist.hasHydrated(),
    () => false,
  );
}
