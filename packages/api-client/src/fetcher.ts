/**
 * Hand-written transport used by every generated Orval function (the only non-generated runtime code here).
 * Apps call `configureApi` once at start-up; nothing about a user/session is kept in module state except the
 * pluggable access-token getter and refresh function supplied by the admin app.
 */
export type ApiConfig = {
  /** Origin of the API, e.g. http://localhost:4000 (no trailing slash). */
  baseUrl: string;
  /** Send/receive cookies (needed for the admin refresh cookie). */
  credentials?: RequestCredentials;
  getAccessToken?: () => string | null;
  /** Called once on 401 AUTH_TOKEN_EXPIRED; resolves true when a fresh access token is available. */
  refreshAccessToken?: () => Promise<boolean>;
  /** Abort requests that take longer than this (ms). */
  timeoutMs?: number;
};

let config: ApiConfig = { baseUrl: "", timeoutMs: 20_000 };

export function configureApi(next: Partial<ApiConfig>): void {
  config = { ...config, ...next };
}

export type ApiErrorBody = { statusCode: number; code: string; message: string; details?: unknown; requestId?: string };

/** Every non-2xx response becomes an ApiError carrying the stable `code` the UI should branch on. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  readonly requestId: string | undefined;

  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message ?? `Request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code ?? "UNKNOWN_ERROR";
    this.details = body.details;
    this.requestId = body.requestId;
  }

  /** Field-level issues from VALIDATION_FAILED responses: [{ path: "contact.email", message }]. */
  get issues(): Array<{ path: string; message: string }> {
    const d = this.details as { issues?: Array<{ path: string; message: string }> } | undefined;
    return d?.issues ?? [];
  }
}

export class NetworkError extends Error {
  constructor(message = "The network request failed.") {
    super(message);
    this.name = "NetworkError";
  }
}

async function send(url: string, options: RequestInit): Promise<Response> {
  const headers = new Headers(options.headers);
  const token = config.getAccessToken?.();
  if (token && !headers.has("authorization")) headers.set("authorization", `Bearer ${token}`);
  if (options.body && typeof options.body === "string" && !headers.has("content-type")) headers.set("content-type", "application/json");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs ?? 20_000);
  options.signal?.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    return await fetch(`${config.baseUrl}${url}`, {
      ...options,
      headers,
      signal: controller.signal,
      ...(config.credentials ? { credentials: config.credentials } : {}),
    });
  } catch {
    throw new NetworkError(controller.signal.aborted ? "The request timed out." : "The network request failed.");
  } finally {
    clearTimeout(timeout);
  }
}

export const apiFetch = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
  let res = await send(url, options);

  // Never refresh-and-retry the auth endpoints themselves: a 401 from /auth/refresh would await its own in-flight refresh.
  if (res.status === 401 && config.refreshAccessToken && !url.startsWith("/api/v1/auth/")) {
    const body = (await res.clone().json().catch(() => ({}))) as Partial<ApiErrorBody>;
    if (body.code === "AUTH_TOKEN_EXPIRED" || body.code === "AUTH_REQUIRED") {
      if (await config.refreshAccessToken()) res = await send(url, options);
    }
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let parsed: unknown = undefined;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = undefined;
    }
  }
  if (!res.ok) throw new ApiError(res.status, (parsed as Partial<ApiErrorBody>) ?? {});
  return parsed as T;
};

export default apiFetch;
