import { waitUntil } from "@vercel/functions";

/**
 * Run work after the response has been sent without it being cut off.
 *
 * On a long-running server (Docker, Railway, VPS) the promise simply keeps running. On Vercel the function instance
 * can be frozen as soon as the response ends, so the promise is registered with `waitUntil`, which keeps the
 * invocation alive until it settles. Outside a Vercel request `waitUntil` is a no-op and the promise still runs.
 */
export function background(work: Promise<unknown>): void {
  try {
    waitUntil(work);
  } catch {
    // No request context available: nothing to extend, the promise runs on its own.
  }
}

/** True when the API is running as a Vercel serverless function rather than a long-lived server. */
export const isServerless = (): boolean => Boolean(process.env.VERCEL);
