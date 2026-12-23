"use client";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { QUANTITY_UNITS, type QuantityUnit } from "@albayan/validation";
import { Button, Input, Ltr, Select } from "@albayan/ui";
import { fmt } from "@albayan/i18n";
import { localePath } from "@/lib/locale";
import { useI18n } from "@/lib/i18n";
import { useQuoteHydrated, useQuoteStore, type QuoteBasis } from "@/store/quote";

/** Editable catalogue lines (client state). Server re-validates every id on submit. */
export function QuoteList({ compact = false }: { compact?: boolean }) {
  const { m, locale } = useI18n();
  const hydrated = useQuoteHydrated();
  const items = useQuoteStore((s) => s.items);
  const { setQuantity, setUnit, setBasis, remove, clear } = useQuoteStore.getState();
  if (!hydrated) return <p className="text-muted" role="status">{m.common.loading}</p>;
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-navy/25 bg-surface-alt p-6 text-center">
        <p className="font-semibold text-navy">{m.quote.listEmpty}</p>
        <p className="mt-1 text-muted">{m.quote.listEmptyBody}</p>
        <Link href={localePath(locale, "/lab-products")} className="mt-3 inline-block font-semibold text-teal underline">{m.quote.browseProducts}</Link>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-muted">{fmt(m.quote.items, { count: items.length })}</p>
        {!compact ? <Button variant="ghost" size="sm" onClick={clear}>{m.quote.clearList}</Button> : null}
      </div>
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {items.map((i) => (
          <li key={i.key} className="grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-center">
            <div className="min-w-0">
              <Link href={localePath(locale, `/products/${i.slug}`)} className="font-semibold text-navy hover:underline">{i.name}</Link>
              <p className="text-sm text-muted">
                {i.brand ? <span>{i.brand} · </span> : null}
                {i.code ? <Ltr className="font-mono">{i.code}</Ltr> : null}
                {i.variantLabel ? <span> · {i.variantLabel}</span> : null}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor={`q-${i.key}`} className="sr-only">{fmt(m.quote.editQuantity, { name: i.name })}</label>
                <Input id={`q-${i.key}`} inputMode="decimal" defaultValue={String(i.quantity)} dir="ltr" className="w-24"
                  onBlur={(e) => { const n = Number(e.target.value); if (n > 0) setQuantity(i.key, n); else e.target.value = String(i.quantity); }} />
              </div>
              <Select aria-label={m.product.unit} value={i.unit} onChange={(e) => setUnit(i.key, e.target.value as QuantityUnit)} className="w-28">
                {QUANTITY_UNITS.map((u) => <option key={u} value={u}>{m.quote.units[u]}</option>)}
              </Select>
              <Select aria-label={m.product.unitBasis} value={i.basis} onChange={(e) => setBasis(i.key, e.target.value as QuoteBasis)} className="w-36">
                {(["PACK", "PIECE", "OTHER"] as const).map((b) => <option key={b} value={b}>{m.quote.basis[b]}</option>)}
              </Select>
              <Button variant="ghost" size="icon" aria-label={fmt(m.quote.removeItem, { name: i.name })} onClick={() => remove(i.key)}><Trash2 className="size-5" aria-hidden /></Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
