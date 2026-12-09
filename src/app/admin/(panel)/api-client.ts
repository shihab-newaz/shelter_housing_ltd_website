"use client";

export type ApiResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Calls an /api/admin route and turns any failure into a message the UI can show. */
export async function callApi<T = unknown>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: init.body ? { "content-type": "application/json", ...init.headers } : init.headers,
    });
    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (response.ok) return { ok: true, data: body as T };
    if (response.status === 401) return { ok: false, error: "Your session has ended. Please sign in again." };
    const failure = (body ?? {}) as { error?: string; fieldErrors?: Record<string, string> };
    return { ok: false, error: failure.error ?? "Something went wrong. Please try again.", fieldErrors: failure.fieldErrors };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

export function isFailure<T>(result: ApiResult<T>): result is Extract<ApiResult<T>, { ok: false }> {
  return "error" in result;
}
