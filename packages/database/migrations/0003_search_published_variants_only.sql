-- Draft/archived variants must not make a product discoverable by their (not yet verified) codes.
CREATE OR REPLACE FUNCTION albayan_product_search_text(p products) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT albayan_normalize_search(concat_ws(' ',
    p.name_en, p.name_ar, p.code,
    p.short_description_en, p.short_description_ar,
    (SELECT concat_ws(' ', b.name_en, b.name_ar, b.slug) FROM brands b WHERE b.id = p.brand_id),
    (SELECT string_agg(concat_ws(' ', v.item_code, v.label_en, v.label_ar, v.pack_size, v.material, v.capacity,
                                  v.sterility, v.closure, v.compatibility), ' ')
       FROM product_variants v WHERE v.product_id = p.id AND v.status = 'PUBLISHED'),
    (SELECT string_agg(concat_ws(' ', c.name_en, c.name_ar), ' ')
       FROM product_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.product_id = p.id),
    (SELECT string_agg(concat_ws(' ', s->>'labelEn', s->>'labelAr', s->>'value', s->>'unit'), ' ')
       FROM jsonb_array_elements(p.specifications) s)
  ))
$$;
--> statement-breakpoint
-- Backfill with the new definition.
UPDATE products SET search_text = search_text;
