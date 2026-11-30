import { db } from "@/lib/db";
import { getAppearance } from "@/lib/appearance-store";
import { openObject } from "@/lib/file-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves the logo or header picture that is published on the website, so anonymous visitors can see it.
 * Only the published choice is served, and only while it is still an approved library image.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;
  if (slot !== "logo" && slot !== "header") return new Response("Not found", { status: 404 });

  const look = await getAppearance();
  const id = slot === "logo" ? look.logoImageId : look.headerImageId;
  if (!id) return new Response("Not found", { status: 404 });

  const image = await db.libraryImage.findUnique({ where: { id }, select: { storageKey: true, contentType: true, status: true } });
  if (!image || image.status !== "APPROVED") return new Response("Not found", { status: 404 });

  const stream = await openObject(image.storageKey);
  if (!stream) return new Response("Not found", { status: 404 });

  return new Response(stream, {
    headers: {
      "Content-Type": image.contentType,
      // Public and short-lived: visitors see a new publish within minutes.
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
