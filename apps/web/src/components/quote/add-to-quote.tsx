"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { QUANTITY_UNITS, type QuantityUnit } from "@albayan/validation";
import { Alert, Button, Input, Select, Ltr, buttonVariants, cn } from "@albayan/ui";
import { useI18n } from "@/lib/i18n";
import { fmt } from "@albayan/i18n";
import { useQuoteStore, MAX_QTY } from "@/store/quote";
import type { QuoteBasis } from "@/store/quote";

export type VariantView = {
  id: string;
  label: string;
  lang: string | undefined;
  facts: Array<{ k: string; v: string }>;
  itemCode: string | null;
  packSize: string | null;
};

type Props = {
  productId: string;
  slug: string;
  name: string;
  code: string | null;
  brand: string | null;
  variants: VariantView[];
  quoteHref: string;
};

/** Variant choice is preserved on the quote line; a product with options cannot be added without choosing one. */
export function AddToQuote({ productId, slug, name, code, brand, variants, quoteHref }: Props) {
  const { m } = useI18n();
  const add = useQuoteStore((s) => s.add);
  const uid = useId();
  const [variantId, setVariantId] = useState<string | null>(variants.length === 1 ? (variants[0]?.id ?? null) : null);
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState<QuantityUnit>(variants.length > 0 ? "pack" : "piece");
  const [basis, setBasis] = useState<QuoteBasis>(variants.length > 0 ? "PACK" : "PIECE");
  const [status, setStatus] = useState<"idle" | "added" | "needVariant" | "full">("idle");

  const selected = variants.find((v) => v.id === variantId) ?? null;
  const qtyNum = Number(qty);
  const qtyValid = Number.isFinite(qtyNum) && qtyNum > 0 && qtyNum <= MAX_QTY;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (variants.length > 0 && !variantId) return setStatus("needVariant");
    if (!qtyValid) return;
    const r = add({ productId, variantId, slug, name, code: selected?.itemCode ?? code, brand, variantLabel: selected?.label ?? null, quantity: qtyNum, unit, basis });
    setStatus(r === "full" ? "full" : "added");
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      {variants.length > 0 ? (
        <fieldset className="space-y-3">
          <legend className="mb-1 text-base font-semibold text-navy">{m.product.chooseOption}</legend>
          <div className="grid gap-2">
            {variants.map((v) => {
              const on = v.id === variantId;
              return (
                <label key={v.id} htmlFor={`${uid}-${v.id}`} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-teal", on ? "border-teal bg-mint" : "border-navy/25 hover:border-teal")}>
                  <input id={`${uid}-${v.id}`} type="radio" name={`${uid}-variant`} value={v.id} checked={on} onChange={() => { setVariantId(v.id); setStatus("idle"); }} className="mt-1 size-5 accent-teal" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-navy" lang={v.lang}>{v.label}</span>
                    {v.itemCode ? <span className="block text-sm text-muted">{m.product.itemCode}: <Ltr className="font-mono">{v.itemCode}</Ltr></span> : null}
                    {on && v.facts.length > 0 ? (
                      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                        {v.facts.map((f) => (<div key={f.k} className="contents"><dt className="text-muted">{f.k}</dt><dd className="font-medium text-navy"><Ltr>{f.v}</Ltr></dd></div>))}
                      </dl>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[7rem_1fr_1fr]">
        <div className="space-y-1.5">
          <label htmlFor={`${uid}-qty`} className="block text-sm font-semibold text-navy">{m.product.quantity}</label>
          <Input id={`${uid}-qty`} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} aria-invalid={!qtyValid} dir="ltr" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${uid}-unit`} className="block text-sm font-semibold text-navy">{m.product.unit}</label>
          <Select id={`${uid}-unit`} value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)}>
            {QUANTITY_UNITS.map((u) => <option key={u} value={u}>{m.quote.units[u]}</option>)}
          </Select>
        </div>
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <label htmlFor={`${uid}-basis`} className="block text-sm font-semibold text-navy">{m.product.unitBasis}</label>
          <Select id={`${uid}-basis`} value={basis} onChange={(e) => setBasis(e.target.value as QuoteBasis)}>
            {(["PACK", "PIECE", "OTHER"] as const).map((b) => <option key={b} value={b}>{m.quote.basis[b]}</option>)}
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="submit" size="lg" className="w-full">{m.product.addToQuote}</Button>
        <Link href={quoteHref} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>{m.product.requestQuote}</Link>
      </div>

      {/* display: contents keeps the live region in place without adding an empty gap under the buttons */}
      <div aria-live="polite" className="contents">
        {status === "needVariant" ? <Alert tone="warning" role="alert">{m.product.optionRequired}</Alert> : null}
        {status === "full" ? <Alert tone="warning" role="alert">{fmt(m.quote.validation.tooMany)}</Alert> : null}
        {status === "added" ? (
          <Alert tone="success" title={m.product.added}>
            <Link href={quoteHref} className="font-semibold underline">{m.product.viewQuote}</Link>
          </Alert>
        ) : null}
      </div>
    </form>
  );
}
