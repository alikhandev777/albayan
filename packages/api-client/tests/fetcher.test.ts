import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, NetworkError, apiFetch, configureApi } from "../src/fetcher";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  configureApi({ baseUrl: "http://api.test", credentials: undefined as never, getAccessToken: () => "tok", refreshAccessToken: undefined as never, timeoutMs: 1000 });
});
afterEach(() => vi.unstubAllGlobals());

describe("apiFetch", () => {
  it("sends the bearer token and parses JSON", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: 1 }));
    expect(await apiFetch("/x", {})).toEqual({ ok: 1 });
    expect(new Headers((fetchMock.mock.calls[0]![1] as RequestInit).headers).get("authorization")).toBe("Bearer tok");
  });

  it("turns error bodies into ApiError with the stable code and field issues", async () => {
    fetchMock.mockResolvedValueOnce(json(400, { statusCode: 400, code: "VALIDATION_FAILED", message: "bad", details: { issues: [{ path: "a.b", message: "m" }] }, requestId: "r1" }));
    const err = await apiFetch("/x", {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, code: "VALIDATION_FAILED", requestId: "r1" });
    expect(err.issues).toEqual([{ path: "a.b", message: "m" }]);
  });

  it("refreshes ONCE on an expired access token and retries the request", async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    configureApi({ refreshAccessToken: refresh });
    fetchMock.mockResolvedValueOnce(json(401, { code: "AUTH_TOKEN_EXPIRED", message: "x" })).mockResolvedValueOnce(json(200, { done: true }));
    expect(await apiFetch("/api/v1/admin/rfqs", {})).toEqual({ done: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("REGRESSION: a 401 from the auth endpoints never triggers refresh (it would await its own in-flight refresh and hang)", async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    configureApi({ refreshAccessToken: refresh });
    fetchMock.mockResolvedValueOnce(json(401, { code: "AUTH_REQUIRED", message: "No session." }));
    const err = await apiFetch("/api/v1/auth/refresh", { method: "POST" }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("does not loop when the refresh fails", async () => {
    configureApi({ refreshAccessToken: vi.fn().mockResolvedValue(false) });
    fetchMock.mockResolvedValue(json(401, { code: "AUTH_TOKEN_EXPIRED", message: "x" }));
    await expect(apiFetch("/api/v1/admin/rfqs", {})).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns undefined for 204 and maps transport failures and timeouts to NetworkError", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await apiFetch("/x", { method: "DELETE" })).toBeUndefined();
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(apiFetch("/x", {})).rejects.toBeInstanceOf(NetworkError);
    fetchMock.mockImplementationOnce((_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))));
    await expect(apiFetch("/slow", {})).rejects.toThrow(/timed out/);
  });

  it("copes with a non-JSON error page (proxy/CDN) without crashing", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>Bad gateway</html>", { status: 502 }));
    const err = await apiFetch("/x", {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(502);
  });
});
