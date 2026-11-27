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
