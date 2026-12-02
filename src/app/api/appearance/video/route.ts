import { getAppearance } from "@/lib/appearance-store";
import { openObject } from "@/lib/file-storage";
import { isSiteVideoKey, siteVideoContentType } from "@/lib/site-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves the homepage video that is published on the website, so anonymous visitors can watch it.
 * Only the published choice is served, and only when it is a video key this site stored.
 */
export async function GET() {
  const look = await getAppearance();
  const key = look.heroVideoKey;
  if (!key || !isSiteVideoKey(key)) return new Response("Not found", { status: 404 });

  const stream = await openObject(key);
  if (!stream) return new Response("Not found", { status: 404 });

  return new Response(stream, {
    headers: {
      "Content-Type": siteVideoContentType(key),
      // Public and short-lived: visitors see a new publish within minutes.
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
