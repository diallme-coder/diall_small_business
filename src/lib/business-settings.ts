import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import { DEFAULT_PROFILE, deriveBusiness, parseStoredProfile, type Business } from "./business-profile";

export const BUSINESS_SETTINGS_TAG = "business-settings";
export const BUSINESS_SETTINGS_ID = "default";

// Cached across requests until a save calls revalidateTag(BUSINESS_SETTINGS_TAG).
const loadStored = unstable_cache(
  async () => (await db.businessSettings.findUnique({ where: { id: BUSINESS_SETTINGS_ID } }))?.data ?? null,
  ["business-settings"],
  { tags: [BUSINESS_SETTINGS_TAG] },
);

/**
 * The business details every page shows. Falls back to the defaults if nothing is saved yet, the
 * saved data is invalid, or the database can't be reached, so the public site never goes blank.
 */
export const getBusiness = cache(async (): Promise<Business> => {
  let stored: unknown = null;
  try {
    stored = await loadStored();
  } catch (error) {
    console.error("Business settings: database unavailable, showing defaults.", error instanceof Error ? error.message : error);
  }
  const profile = stored === null ? DEFAULT_PROFILE : parseStoredProfile(stored);
  if (stored !== null && profile === null) console.error("Business settings: saved data is invalid, showing defaults.");
  return deriveBusiness(profile ?? DEFAULT_PROFILE);
});
