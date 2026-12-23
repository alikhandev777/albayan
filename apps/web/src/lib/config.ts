export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
/** Server-side (RSC) base URL for the API. */
export const API_INTERNAL_URL = (process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
/** Browser base URL for the API. */
export const API_PUBLIC_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
/** Staging/preview must never be indexed. */
export const ROBOTS_INDEX = process.env.NEXT_PUBLIC_ROBOTS_INDEX === "true";
/** ISR window for catalogue pages; admin publishing also purges tags immediately. */
export const REVALIDATE_SECONDS = 3600;
