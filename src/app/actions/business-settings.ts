"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { BUSINESS_SETTINGS_ID, BUSINESS_SETTINGS_TAG } from "@/lib/business-settings";
import { logInput } from "@/lib/activity";
import { DEFAULT_PROFILE, parseStoredProfile, profileSchema, SERVICE_KEYS, SERVICE_LABELS, type BusinessProfile } from "@/lib/business-profile";

/** Saves the business details shown across the site. Admins only. */
export async function saveBusinessSettings(input: unknown): Promise<ActionResult<BusinessProfile>> {
  const admin = await requireAdmin();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);

  const data = parsed.data as unknown as Prisma.InputJsonObject;
  const previousRow = await db.businessSettings.findUnique({ where: { id: BUSINESS_SETTINGS_ID }, select: { data: true } });
  const previous = (previousRow && parseStoredProfile(previousRow.data)) ?? DEFAULT_PROFILE;
  await db.businessSettings.upsert({
    where: { id: BUSINESS_SETTINGS_ID },
    create: { id: BUSINESS_SETTINGS_ID, data, updatedById: admin.id },
    update: { data, updatedById: admin.id },
  });

  // Which parts changed, by section name; values stay out of the history except service switches.
  const changed = (Object.keys(parsed.data) as Array<keyof BusinessProfile>).filter((k) => JSON.stringify(parsed.data[k]) !== JSON.stringify(previous[k]));
  const switched = SERVICE_KEYS.filter((k) => parsed.data.services[k] !== previous.services[k]).map((k) => `${SERVICE_LABELS[k]} ${parsed.data.services[k] ? "on" : "off"}`);
  if (parsed.data.workplace !== previous.workplace) switched.push(`Workplace ${parsed.data.workplace ? "on" : "off"}`);
  if (changed.length > 0) {
    await logInput(admin, "settings", "settings.saved", `Saved business settings: ${changed.join(", ")}${switched.length ? ` (${switched.join("; ")})` : ""}`, { type: "settings", id: BUSINESS_SETTINGS_ID }, { sections: changed });
  }

  // Every page shows some of these details: drop the cached copy and re-render the whole site.
  revalidateTag(BUSINESS_SETTINGS_TAG);
  revalidatePath("/", "layout");
  return ok(parsed.data, "Saved. The website now shows these details.");
}
