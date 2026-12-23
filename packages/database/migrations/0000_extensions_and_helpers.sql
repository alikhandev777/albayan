CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
-- Must stay behaviourally identical to normalizeSearch() in packages/database/src/search.ts.
CREATE OR REPLACE FUNCTION albayan_normalize_search(input text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT btrim(regexp_replace(
    translate(
      regexp_replace(lower(normalize(coalesce(input, ''), NFKC)), '[\u064B-\u065F\u0670\u0640]', '', 'g'),
      E'\u0623\u0625\u0622\u0649\u0629',
      E'\u0627\u0627\u0627\u064A\u0647'
    ),
    '\s+', ' ', 'g'))
$$;
