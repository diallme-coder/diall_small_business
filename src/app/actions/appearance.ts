"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { logInput } from "@/lib/activity";
import { appearanceSchema, DEFAULT_APPEARANCE, type Appearance } from "@/lib/appearance";
import { APPEARANCE_TAG, DRAFT_ID, PUBLISHED_ID } from "@/lib/appearance-store";
import { headObject } from "@/lib/file-storage";
import { isSiteVideoKey } from "@/lib/site-video";

/** Logo and header pictures must still be approved in the image library. Returns field errors when one is not. */
async function imageFieldErrors(look: Appearance): Promise<Record<string, string>> {
  const ids = [look.logoImageId, look.headerImageId].filter((id): id is string => Boolean(id));
  if (ids.length === 0) return {};
  const approved = new Set((await db.libraryImage.findMany({ where: { id: { in: ids }, status: "APPROVED" }, select: { id: true } })).map((i) => i.id));
  const errors: Record<string, string> = {};
  if (look.logoImageId && !approved.has(look.logoImageId)) errors.logoImageId = "That logo is not an approved library image. Pick another.";
  if (look.headerImageId && !approved.has(look.headerImageId)) errors.headerImageId = "That header image is not an approved library image. Pick another.";
  return errors;
}

/** The homepage video must still be a file this site stored. Returns a field error when it is missing. */
async function videoFieldErrors(look: Appearance): Promise<Record<string, string>> {
  if (!look.heroVideoKey) return {};
  const stored = isSiteVideoKey(look.heroVideoKey) ? await headObject(look.heroVideoKey) : null;
  return stored ? {} : { heroVideoKey: "That video is missing. Upload it again." };
}

/** Every check the saved look must pass before it is stored or published. */
async function fieldErrors(look: Appearance): Promise<Record<string, string>> {
  return { ...(await imageFieldErrors(look)), ...(await videoFieldErrors(look)) };
}

/** Saves the draft for preview. The website does not change until the draft is published. Admins only. */
export async function saveAppearanceDraft(input: unknown): Promise<ActionResult<Appearance>> {
  const admin = await requireAdmin();
  const parsed = appearanceSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const look = parsed.data as Appearance;
  const errors = await fieldErrors(look);
  if (Object.keys(errors).length > 0) return fail("Please check the highlighted fields.", errors);

  const data = look as unknown as Prisma.InputJsonObject;
  await db.businessSettings.upsert({
    where: { id: DRAFT_ID },
    create: { id: DRAFT_ID, data, updatedById: admin.id },
    update: { data, updatedById: admin.id },
  });
  return ok(look, "Draft saved. The website is unchanged until you publish.");
}

/** Copies the saved draft to the live website. Admins only. */
export async function publishAppearance(): Promise<ActionResult<Appearance>> {
  const admin = await requireAdmin();
  const draft = await db.businessSettings.findUnique({ where: { id: DRAFT_ID }, select: { data: true } });
  if (!draft) return fail("Save a draft first, then publish it.");
  const parsed = appearanceSchema.safeParse(draft.data);
  if (!parsed.success) return fail("The saved draft could not be read. Save the draft again, then publish.");
  // Re-check the pictures and video: either may have been rejected or removed since the draft was saved.
  const errors = await fieldErrors(parsed.data as Appearance);
  if (Object.keys(errors).length > 0) return fail("Something in the draft is no longer valid. Fix the highlighted field, save, then publish.", errors);

  const data = parsed.data as unknown as Prisma.InputJsonObject;
  await db.businessSettings.upsert({
    where: { id: PUBLISHED_ID },
    create: { id: PUBLISHED_ID, data, updatedById: admin.id },
    update: { data, updatedById: admin.id },
  });
  await logInput(admin, "settings", "appearance.published", "Published the website look (colors, fonts, text, sections or pictures).", { type: "settings", id: PUBLISHED_ID });

  revalidateTag(APPEARANCE_TAG);
  revalidatePath("/", "layout");
  return ok(parsed.data as Appearance, "Published. The website now uses this look.");
}

/** Puts the original design back, both live and in the draft. Admins only. */
export async function resetAppearance(): Promise<ActionResult<Appearance>> {
  const admin = await requireAdmin();
  const data = DEFAULT_APPEARANCE as unknown as Prisma.InputJsonObject;
  for (const id of [DRAFT_ID, PUBLISHED_ID]) {
    await db.businessSettings.upsert({
      where: { id },
      create: { id, data, updatedById: admin.id },
      update: { data, updatedById: admin.id },
    });
  }
  await logInput(admin, "settings", "appearance.reset", "Reset the website look to the original design.", { type: "settings", id: PUBLISHED_ID });

  revalidateTag(APPEARANCE_TAG);
  revalidatePath("/", "layout");
  return ok(DEFAULT_APPEARANCE, "Reset. The website is back to the original design.");
}
