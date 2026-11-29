import "server-only";
import { NextResponse } from "next/server";

/** JSON response for route handlers. Always `Cache-Control: no-store`: bodies are per-user and private. */
export function jsonResponse(data: unknown, init: ResponseInit = {}): NextResponse {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(data, { ...init, headers });
}

export function jsonError(status: number, message: string): NextResponse {
  return jsonResponse({ error: message }, { status });
}

/**
 * The JSON body of a state-changing request, or null. Requiring the JSON content type means a
 * plain cross-site form post cannot reach the handler (browsers preflight JSON requests).
 */
export async function readJsonBody(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  return request.json().catch(() => null);
}
