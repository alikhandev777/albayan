"use client";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { Locale } from "@albayan/i18n";
import { Button } from "@albayan/ui";

/**
 * Plain navigation to /products?q= so every search is a shareable URL.
 * `shortPlaceholder`, when given, replaces the hint on phone-width screens so it is never cut off.
 */
export function SearchBox({ locale, placeholder, shortPlaceholder, label, submitLabel }: { locale: Locale; placeholder: string; shortPlaceholder?: string; label: string; submitLabel: string }) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (!shortPlaceholder) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [shortPlaceholder]);
  return (
    <form
      role="search"
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        if (v) router.push(`/${locale}/products?q=${encodeURIComponent(v)}`);
      }}
    >
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input id={id} type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={narrow && shortPlaceholder ? shortPlaceholder : placeholder} autoComplete="off" enterKeyHint="search"
          className="h-11 w-full rounded-md border border-navy/30 bg-white ps-10 pe-3 text-base text-navy placeholder:text-muted/80 hover:border-teal" />
      </div>
      {/* On phones the button shows only the icon, leaving the field room for its hint; the label stays for screen readers. */}
      <Button type="submit" variant="navy" className="shrink-0 max-sm:size-11 max-sm:px-0">
        <Search className="size-5 sm:hidden" aria-hidden />
        <span className="max-sm:sr-only">{submitLabel}</span>
      </Button>
    </form>
  );
}
