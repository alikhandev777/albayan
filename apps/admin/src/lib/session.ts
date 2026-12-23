"use client";
import { create } from "zustand";
import { ApiError, configureApi, type SessionResponseDto } from "@albayan/api-client";
import { authCsrf, authLogin, authLogout, authRefresh } from "@albayan/api-client/fetch";

type User = SessionResponseDto["user"];
type State = { status: "loading" | "authed" | "anon"; user: User | null; accessToken: string | null; csrf: string | null };

/**
 * Session state is CLIENT state (Zustand): the access token lives only in memory — never localStorage. The long-lived
 * refresh credential is an HttpOnly cookie the browser JS cannot read; it is rotated on every refresh.
 */
export const useSession = create<State>(() => ({ status: "loading", user: null, accessToken: null, csrf: null }));

let timer: ReturnType<typeof setTimeout> | null = null;
let inflight: Promise<boolean> | null = null;

function apply(s: SessionResponseDto) {
  useSession.setState({ status: "authed", user: s.user, accessToken: s.accessToken, csrf: s.csrfToken });
  if (timer) clearTimeout(timer);
  // Refresh a little before the access token expires so users are never interrupted mid-edit.
  timer = setTimeout(() => void refreshSession(), Math.max(15, s.expiresIn - 45) * 1000);
}

export function clearSession() {
  if (timer) clearTimeout(timer);
  useSession.setState({ status: "anon", user: null, accessToken: null, csrf: null });
}

async function doRefresh(attempt = 0): Promise<boolean> {
  try {
    const { csrfToken } = await authCsrf();
    apply(await authRefresh({ headers: { "X-CSRF-Token": csrfToken } }));
    return true;
  } catch (e) {
    // Another tab refreshed a moment ago: our cookie is stale but the session is fine — retry once with the new cookie.
    if (e instanceof ApiError && e.code === "AUTH_REFRESH_RACE" && attempt < 2) {
      await new Promise((r) => setTimeout(r, 400));
      return doRefresh(attempt + 1);
    }
    clearSession();
    return false;
  }
}

/** Single-flight: concurrent 401s and the timer share one refresh request. */
export function refreshSession(): Promise<boolean> {
  inflight ??= doRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}

export async function login(email: string, password: string) {
  apply(await authLogin({ email, password }));
}

export async function logout() {
  const csrf = useSession.getState().csrf;
  try {
    await authLogout(csrf ? { headers: { "X-CSRF-Token": csrf } } : {});
  } finally {
    clearSession();
  }
}

export const can = (perm: string) => !!useSession.getState().user?.permissions.includes(perm);
export const useCan = (perm: string) => useSession((s) => !!s.user?.permissions.includes(perm));

export function initApi() {
  configureApi({
    baseUrl: (process.env.NEXT_PUBLIC_ADMIN_API_URL ?? "http://localhost:4000").replace(/\/$/, ""),
    credentials: "include",
    getAccessToken: () => useSession.getState().accessToken,
    refreshAccessToken: refreshSession,
    timeoutMs: 30_000,
  });
}
