"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { profileSchema, type BusinessProfile } from "@/lib/business-profile";
import { BUSINESS_SETTINGS_ID, BUSINESS_SETTINGS_TAG } from "@/lib/business-settings";

/** Saves the business details shown across the site. Admins only. */
export async function saveBusinessSettings(input: unknown): Promise<ActionResult<BusinessProfile>> {
  const admin = await requireAdmin();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);

  const data = parsed.data as unknown as Prisma.InputJsonObject;
  await db.businessSettings.upsert({
    where: { id: BUSINESS_SETTINGS_ID },
    create: { id: BUSINESS_SETTINGS_ID, data, updatedById: admin.id },
    update: { data, updatedById: admin.id },
  });

  // Every page shows some of these details: drop the cached copy and re-render the whole site.
  revalidateTag(BUSINESS_SETTINGS_TAG);
  revalidatePath("/", "layout");
  return ok(parsed.data, "Saved. The website now shows these details.");
}
