import { jsonError } from "./http";

/**
 * Vercel sends "Authorization: Bearer $CRON_SECRET" with every scheduled run (see vercel.json). Returns the
 * refusal to send back, or null when the caller may proceed. A missing secret refuses every call instead of
 * letting them through, so a deployment that forgot the variable does not expose the cron to the internet.
 */
export function cronRefusal(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return jsonError(503, "CRON_SECRET is not set.");
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return jsonError(401, "Not allowed.");
  return null;
}
