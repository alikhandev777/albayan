/**
 * Search normalisation. MUST stay behaviourally identical to the SQL function albayan_normalize_search()
 * created in the migrations, because indexed text and query tokens are compared after this transform.
 * Technical codes are only lower-cased/trimmed — their punctuation is preserved.
 */
export function normalizeSearch(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // Arabic diacritics + tatweel
    .replace(/[\u0623\u0625\u0622]/g, "\u0627") // alef variants -> alef
    .replace(/\u0649/g, "\u064A") // alef maqsura -> yeh
    .replace(/\u0629/g, "\u0647") // teh marbuta -> heh
    .replace(/\s+/g, " ")
    .trim();
}

/** Splits a free-text query into AND-ed tokens (max 8) so "15 ml tube" matches "15 mL conical tubes". */
export function searchTokens(input: string): string[] {
  return normalizeSearch(input)
    .split(" ")
    .filter((t) => t.length > 0)
    .slice(0, 8);
}

/** Escapes LIKE wildcards in a user supplied token. */
export function escapeLike(token: string): string {
  return token.replace(/[\\%_]/g, (c) => `\\${c}`);
}
