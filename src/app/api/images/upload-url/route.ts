import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { presignUpload } from "@/lib/file-storage";
import { jsonError, jsonResponse } from "@/lib/http";
import { IMAGE_TYPES, isImageType, MAX_IMAGE_BYTES, titleFromFileName } from "@/lib/image-rules";
import { can } from "@/lib/permissions";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  fileName: z.string().max(200),
  contentType: z.string().refine(isImageType, "Only JPG, PNG and WebP images are accepted."),
  sizeBytes: z.number().int().min(1).max(MAX_IMAGE_BYTES, "Images can be up to 10 MB."),
  categoryId: z.string().max(40).optional(),
});

/** Admins only: starts an image upload and returns a 5-minute upload link for exactly this file. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  if (!can(user.role, "images.manage")) return jsonError(403, "Only admins can upload images.");
  if (await recordHitAndCheckLimit(`image-upload:${user.id}`, 100, 10 * 60 * 1000)) {
    return jsonError(429, "Too many uploads. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const body = parsed.data;
  const contentType = body.contentType as keyof typeof IMAGE_TYPES;

  const categoryId = body.categoryId ? (await db.imageCategory.findUnique({ where: { id: body.categoryId }, select: { id: true } }))?.id : undefined;
  const title = titleFromFileName(body.fileName);
  // The extension comes from the checked type, never from the file name.
  const storageKey = `library/${randomUUID()}.${IMAGE_TYPES[contentType]}`;
  const image = await db.libraryImage.create({
    data: { title, altText: title, storageKey, contentType, sizeBytes: body.sizeBytes, categoryId, uploadedById: user.id },
    select: { id: true },
  });
  const uploadUrl = await presignUpload(storageKey, contentType, body.sizeBytes);
  return jsonResponse({ imageId: image.id, uploadUrl });
}
