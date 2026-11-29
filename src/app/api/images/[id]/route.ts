import { logOutput } from "@/lib/activity";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { openObject } from "@/lib/file-storage";
import { contentDispositionName } from "@/lib/file-names";
import { IMAGE_TYPES, type ImageType } from "@/lib/image-rules";
import { jsonError } from "@/lib/http";
import { can } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Streams a library image from the private store. Signed-in users get approved images only;
 * admins can see every image, so they can review it. `?download=1` saves it as a file.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  if (!can(user.role, "images.browse")) return jsonError(403, "Not allowed.");

  const { id } = await params;
  const image = await db.libraryImage.findUnique({ where: { id }, select: { storageKey: true, contentType: true, title: true, status: true } });
  const visible = image && (image.status === "APPROVED" || (can(user.role, "images.manage") && image.status !== "UPLOADING"));
  if (!image || !visible) return jsonError(404, "Image not found.");

  const stream = await openObject(image.storageKey);
  if (!stream) return jsonError(404, "Image not found.");

  const download = new URL(request.url).searchParams.get("download") === "1";
  // Every thumbnail is a view of this route, so only deliberate downloads are recorded.
  if (download) await logOutput(user, "images", "image.downloaded", `Downloaded image "${image.title}"`, { type: "image", id });
  const extension = IMAGE_TYPES[image.contentType as ImageType] ?? "img";
  return new Response(stream, {
    headers: {
      "Content-Type": image.contentType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${contentDispositionName(`${image.title}.${extension}`)}"`,
      // Private: per signed-in user, never in a shared cache. Short, so a removed image disappears soon.
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
