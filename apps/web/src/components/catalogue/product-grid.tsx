import type { ProductListResponseDto } from "@albayan/api-client";
import type { Locale, Messages } from "@albayan/i18n";
import { ProductCard } from "./product-card";

export function ProductGrid({ items, locale, m }: { items: ProductListResponseDto["items"]; locale: Locale; m: Messages }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((p, i) => <ProductCard key={p.id} p={p} locale={locale} m={m} priority={i < 4} />)}
    </ul>
  );
}
