import Link from "next/link";
import { Pagination } from "@albayan/ui";
import { fmt, type Messages } from "@albayan/i18n";

export function Pager({ page, totalPages, hrefFor, m }: { page: number; totalPages: number; hrefFor: (p: number) => string; m: Messages }) {
  return <div className="mt-auto pt-6"><Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} LinkComponent={Link} labels={{ nav: m.common.pagination, previous: m.common.previous, next: m.common.next, page: fmt(m.common.page, { page: "{n}", total: totalPages }) }} /></div>;
}
