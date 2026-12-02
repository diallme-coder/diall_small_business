import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { deleteObject, headObject, readObjectPrefix } from "@/lib/file-storage";
import { jsonError, jsonResponse } from "@/lib/http";
import { can } from "@/lib/permissions";
import { isSiteVideoKey, MAX_SITE_VIDEO_BYTES, matchesSiteVideoSignature, siteVideoContentType } from "@/lib/site-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ key: z.string().max(200) });

/**
 * Admins only: after the browser finishes uploading, checks the file's size, declared type and first bytes.
 * A file that fails is deleted, so nothing unchecked stays in the store.
 */
export async function POST(request: Request) {
  const auth = await apiUser();
  if (!auth.ok) return auth.response;
  if (!can(auth.user.role, "settings.manage")) return jsonError(403, "Only admins can change the website.");

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isSiteVideoKey(parsed.data.key)) return jsonError(400, "That is not a video upload.");
  const key = parsed.data.key;

  const stored = await headObject(key);
  if (!stored) return jsonError(400, "The video did not finish uploading. Try again.");

  const expectedType = siteVideoContentType(key);
  const prefix = await readObjectPrefix(key, 16);
  const genuine = stored.contentType === expectedType && stored.sizeBytes <= MAX_SITE_VIDEO_BYTES && prefix !== null && matchesSiteVideoSignature(expectedType, prefix);
  if (!genuine) {
    await deleteObject(key);
    return jsonError(400, "That file is not a valid MP4 or WebM video under 50 MB.");
  }
  return jsonResponse({ key });
}
