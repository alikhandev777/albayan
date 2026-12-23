import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants, EmptyState } from "@albayan/ui";
import { fmt, type Locale, type Messages } from "@albayan/i18n";
import { localePath } from "@/lib/locale";
import { qs } from "@/lib/utils";

/** Zero results is never a dead end: it leads straight into the manual-item quote flow. */
export function NoResults({ q, locale, m }: { q?: string | undefined; locale: Locale; m: Messages }) {
  return (
    <EmptyState icon={<SearchX className="size-12" />} title={q ? fmt(m.search.noResultsTitle, { q }) : m.lab.noProductsInCategory}
      action={
        <>
          <Link href={localePath(locale, `/quote${qs({ type: "LAB_PRODUCTS", code: q })}`)} className={buttonVariants({ variant: "primary" })}>{m.search.sendItemCode}</Link>
          <Link href={localePath(locale, "/contact")} className={buttonVariants({ variant: "outline" })}>{m.nav.contact}</Link>
        </>
      }>
      <p>{q ? m.search.noResultsBody : m.lab.noProductsHelp}</p>
      {q ? <p className="mt-2 text-sm">{m.search.tryDifferent}</p> : null}
    </EmptyState>
  );
}
