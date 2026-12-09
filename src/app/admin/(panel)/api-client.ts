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

/**
 * Sends a file as the raw request body, reporting progress (0–1) as it goes.
 * Uses XMLHttpRequest because fetch can't report upload progress.
 */
export function uploadFile<T = unknown>(
  path: string,
  method: "POST" | "PUT",
  file: File,
  onProgress: (fraction: number) => void,
): Promise<ApiResult<T>> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open(method, path);
    request.setRequestHeader("content-type", file.type || "application/octet-stream");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      let body: { error?: string; fieldErrors?: Record<string, string> } | null = null;
      try {
        body = request.responseText ? JSON.parse(request.responseText) : null;
      } catch {
        body = null;
      }
      if (request.status >= 200 && request.status < 300) return resolve({ ok: true, data: body as T });
      if (request.status === 401) return resolve({ ok: false, error: "Your session has ended. Please sign in again." });
      const error = body?.fieldErrors?.file ?? body?.error ?? "The upload didn't work. Please try again.";
      resolve({ ok: false, error, fieldErrors: body?.fieldErrors });
    };
    request.onerror = () => resolve({ ok: false, error: "Couldn't reach the server. Check your connection and try again." });
    request.send(file);
  });
}

export function isFailure<T>(result: ApiResult<T>): result is Extract<ApiResult<T>, { ok: false }> {
  return "error" in result;
}
