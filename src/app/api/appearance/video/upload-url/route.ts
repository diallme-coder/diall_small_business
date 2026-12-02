import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { presignUpload } from "@/lib/file-storage";
import { jsonError, jsonResponse } from "@/lib/http";
import { can } from "@/lib/permissions";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { isSiteVideoType, MAX_SITE_VIDEO_BYTES, SITE_VIDEO_TYPES } from "@/lib/site-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  contentType: z.string().refine(isSiteVideoType, "Only MP4 and WebM videos are accepted."),
  sizeBytes: z.number().int().min(1).max(MAX_SITE_VIDEO_BYTES, "Videos can be up to 50 MB."),
});

/** Admins only: starts a homepage video upload and returns a 5-minute upload link for exactly one new file. */
export async function POST(request: Request) {
  const auth = await apiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;
  if (!can(user.role, "settings.manage")) return jsonError(403, "Only admins can change the website.");
  if (await recordHitAndCheckLimit(`video-upload:${user.id}`, 20, 10 * 60 * 1000)) {
    return jsonError(429, "Too many uploads. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const contentType = parsed.data.contentType as keyof typeof SITE_VIDEO_TYPES;
  // The key is fresh and its extension comes from the checked type, never from the client.
  const key = `appearance/video/${randomUUID()}.${SITE_VIDEO_TYPES[contentType]}`;
  const uploadUrl = await presignUpload(key, contentType, parsed.data.sizeBytes);
  return jsonResponse({ key, uploadUrl });
}
