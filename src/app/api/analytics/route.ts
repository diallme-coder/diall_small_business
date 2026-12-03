import { isTrackedName, trackingRefused } from "@/lib/analytics";
import { recordAnalytics } from "@/lib/analytics-store";
import { jsonError, readJsonBody } from "@/lib/http";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_NAME_LENGTH = 60;
const NO_CONTENT = () => new Response(null, { status: 204 });

/**
 * Counts one pageview or funnel step. The body is only `{ name }`, checked against the short list in
 * src/lib/analytics.ts, so no form value, address or tracking number can be recorded. A Do Not Track or
 * Global Privacy Control header stops the count entirely; every accepted request answers 204 with no body.
 */
export async function POST(request: Request) {
  if (trackingRefused(request.headers.get("dnt"), request.headers.get("sec-gpc"))) return NO_CONTENT();

  const body = await readJsonBody(request);
  const name = body && typeof body === "object" && !Array.isArray(body) ? (body as { name?: unknown }).name : null;
  if (typeof name !== "string" || name.length > MAX_NAME_LENGTH || !isTrackedName(name)) return jsonError(400, "Unknown event.");

  // One page can send a pageview plus a few steps; anything far above that is a script, not a visitor.
  if (await recordHitAndCheckLimit("analytics", 120, 60_000)) return NO_CONTENT();

  await recordAnalytics(name);
  return NO_CONTENT();
}
