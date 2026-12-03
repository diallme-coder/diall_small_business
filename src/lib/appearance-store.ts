import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import { DEFAULT_APPEARANCE, parseStoredAppearance, type Appearance } from "./appearance";

// Two rows in the BusinessSettings table: the look visitors see (PUBLISHED_ID) and the draft staff are editing.
export const APPEARANCE_TAG = "appearance";
export const PUBLISHED_ID = "appearance";
export const DRAFT_ID = "appearance-draft";

// Cached across requests until a publish or reset calls revalidateTag(APPEARANCE_TAG).
const loadPublished = unstable_cache(
  async () => (await db.businessSettings.findUnique({ where: { id: PUBLISHED_ID } }))?.data ?? null,
  ["appearance-published"],
  { tags: [APPEARANCE_TAG] },
);

/** The look every page uses. Falls back to the original design if nothing is published or the database is unreachable. */
export const getAppearance = cache(async (): Promise<Appearance> => {
  try {
    const stored = await loadPublished();
    return stored === null ? DEFAULT_APPEARANCE : parseStoredAppearance(stored);
  } catch (error) {
    console.error("Appearance: database unavailable, showing the default look.", error instanceof Error ? error.message : error);
    return DEFAULT_APPEARANCE;
  }
});

/** The alt text the image library holds for a published picture; "" when there is none, so the picture reads as decorative. */
export async function imageAltText(id: string): Promise<string> {
  try {
    const image = await db.libraryImage.findUnique({ where: { id }, select: { altText: true } });
    return image?.altText ?? "";
  } catch (error) {
    console.error("Appearance: could not read the header picture's alt text.", error instanceof Error ? error.message : error);
    return "";
  }
}

/** The draft staff are editing, read straight from the database. With no draft yet, it starts from the published look. */
export async function getAppearanceDraft(): Promise<{ draft: Appearance; hasDraft: boolean; updatedAt: Date | null }> {
  const row = await db.businessSettings.findUnique({ where: { id: DRAFT_ID } });
  if (row) return { draft: parseStoredAppearance(row.data), hasDraft: true, updatedAt: row.updatedAt };
  return { draft: await getAppearance(), hasDraft: false, updatedAt: null };
}
