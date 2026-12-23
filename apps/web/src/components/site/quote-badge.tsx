"use client";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { useQuoteHydrated, useQuoteStore } from "@/store/quote";
import { fmt } from "@/lib/i18n";

export function QuoteBadge({ href, label, countLabel }: { href: string; label: string; countLabel: string }) {
  const hydrated = useQuoteHydrated();
  const count = useQuoteStore((s) => s.items.length);
  const n = hydrated ? count : 0;
  return (
    <Link href={href} className="relative inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-mint" aria-label={n > 0 ? fmt(countLabel, { count: n }) : label}>
      <ClipboardList className="size-6" aria-hidden />
      {n > 0 ? (
        <span aria-hidden className="absolute -end-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-teal px-1 text-xs font-bold text-white">
          {n}
        </span>
      ) : null}
    </Link>
  );
}
