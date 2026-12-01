// Browser-side JSON requests that never throw: callers branch on `ok`. Client-safe.

export type JsonResult<T> = { ok: true; data: T } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";
const NETWORK_ERROR = "Network problem. Please check your connection and try again.";

/** Success data, or the `{ error }` message the server's JSON error body carries. */
export async function requestJson<T>(url: string, init?: RequestInit): Promise<JsonResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) return { ok: false, error: body?.error ?? GENERIC_ERROR };
  return { ok: true, data: body as T };
}

export function postJson<T>(url: string, body: unknown): Promise<JsonResult<T>> {
  return requestJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
