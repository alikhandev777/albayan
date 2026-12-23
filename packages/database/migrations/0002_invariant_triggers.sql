-- ===== Product search text (maintained in the database so it can never drift from its sources) =====
CREATE OR REPLACE FUNCTION albayan_product_search_text(p products) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT albayan_normalize_search(concat_ws(' ',
    p.name_en, p.name_ar, p.code,
    p.short_description_en, p.short_description_ar,
    (SELECT concat_ws(' ', b.name_en, b.name_ar, b.slug) FROM brands b WHERE b.id = p.brand_id),
    (SELECT string_agg(concat_ws(' ', v.item_code, v.label_en, v.label_ar, v.pack_size, v.material, v.capacity,
                                  v.sterility, v.closure, v.compatibility), ' ')
       FROM product_variants v WHERE v.product_id = p.id),
    (SELECT string_agg(concat_ws(' ', c.name_en, c.name_ar), ' ')
       FROM product_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.product_id = p.id),
    (SELECT string_agg(concat_ws(' ', s->>'labelEn', s->>'labelAr', s->>'value', s->>'unit'), ' ')
       FROM jsonb_array_elements(p.specifications) s)
  ))
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION albayan_products_search_before() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_text := albayan_product_search_text(NEW);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER products_search_text BEFORE INSERT OR UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION albayan_products_search_before();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION albayan_touch_product_search() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE pid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN pid := OLD.product_id; ELSE pid := NEW.product_id; END IF;
  -- The BEFORE trigger on products recomputes search_text.
  UPDATE products SET search_text = search_text WHERE id = pid;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER product_variants_search AFTER INSERT OR UPDATE OR DELETE ON product_variants
  FOR EACH ROW EXECUTE FUNCTION albayan_touch_product_search();
--> statement-breakpoint
CREATE TRIGGER product_categories_search AFTER INSERT OR UPDATE OR DELETE ON product_categories
  FOR EACH ROW EXECUTE FUNCTION albayan_touch_product_search();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION albayan_touch_products_of_brand() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.name_en IS DISTINCT FROM OLD.name_en OR NEW.name_ar IS DISTINCT FROM OLD.name_ar OR NEW.slug IS DISTINCT FROM OLD.slug THEN
    UPDATE products SET search_text = search_text WHERE brand_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER brands_search AFTER UPDATE ON brands
  FOR EACH ROW EXECUTE FUNCTION albayan_touch_products_of_brand();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION albayan_touch_products_of_category() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.name_en IS DISTINCT FROM OLD.name_en OR NEW.name_ar IS DISTINCT FROM OLD.name_ar THEN
    UPDATE products SET search_text = search_text
     WHERE id IN (SELECT product_id FROM product_categories WHERE category_id = NEW.id);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER categories_search AFTER UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION albayan_touch_products_of_category();
--> statement-breakpoint

-- ===== Category hierarchy: no cycles =====
CREATE OR REPLACE FUNCTION albayan_categories_no_cycle() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (
    WITH RECURSIVE ancestors(id, parent_id) AS (
      SELECT c.id, c.parent_id FROM categories c WHERE c.id = NEW.parent_id
      UNION
      SELECT c.id, c.parent_id FROM categories c JOIN ancestors a ON c.id = a.parent_id
    )
    SELECT 1 FROM ancestors WHERE id = NEW.id
  ) THEN
    RAISE EXCEPTION 'category hierarchy cycle detected' USING ERRCODE = '23514', CONSTRAINT = 'categories_no_cycle';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER categories_no_cycle BEFORE INSERT OR UPDATE OF parent_id ON categories
  FOR EACH ROW EXECUTE FUNCTION albayan_categories_no_cycle();
--> statement-breakpoint

-- ===== Immutability / append-only guarantees =====
CREATE OR REPLACE FUNCTION albayan_rfq_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.reference_number IS DISTINCT FROM OLD.reference_number
     OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
     OR NEW.type IS DISTINCT FROM OLD.type THEN
    RAISE EXCEPTION 'rfq identity fields are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER rfqs_immutable BEFORE UPDATE ON rfqs
  FOR EACH ROW EXECUTE FUNCTION albayan_rfq_immutable();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION albayan_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '23514';
END $$;
--> statement-breakpoint
CREATE TRIGGER rfq_status_history_append_only BEFORE UPDATE ON rfq_status_history
  FOR EACH ROW EXECUTE FUNCTION albayan_append_only();
--> statement-breakpoint
CREATE TRIGGER rfq_attachments_append_only BEFORE UPDATE ON rfq_attachments
  FOR EACH ROW EXECUTE FUNCTION albayan_append_only();
--> statement-breakpoint
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION albayan_append_only();
