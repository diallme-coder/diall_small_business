"use server";

import { revalidatePath } from "next/cache";
import { ImageStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { deleteObject } from "@/lib/file-storage";
import { parseTags } from "@/lib/image-rules";
import { isNotFound, isUniqueViolation } from "@/lib/prisma-errors";
import { nullableText } from "@/lib/validation";
import { logInput } from "@/lib/activity";

function revalidateLibrary(id?: string) {
  revalidatePath("/admin/images");
  if (id) revalidatePath(`/admin/images/${id}`);
  revalidatePath("/dashboard/images");
}

// ─── Images (admins) ───────────────────────────────────────────────────────

const updateSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Enter a title.").max(120),
  altText: z.string().trim().min(1, "Describe the image for people who cannot see it.").max(200),
  description: nullableText(500),
  tags: z.string().max(800).transform(parseTags),
  categoryId: z.string().max(40).transform((v) => v || null),
  sortOrder: z.coerce.number({ error: "Enter a whole number." }).int("Enter a whole number.").min(-9999).max(9999),
});

export async function updateImage(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, ...data } = parsed.data;

  if (data.categoryId && !(await db.imageCategory.findUnique({ where: { id: data.categoryId }, select: { id: true } }))) {
    return fail("Please check the highlighted fields.", { categoryId: "That category no longer exists." });
  }
  try {
    await db.libraryImage.update({ where: { id }, data });
  } catch (error) {
    if (isNotFound(error)) return fail("That image no longer exists.");
    throw error;
  }
  await logInput(admin, "images", "image.edited", `Edited image details: "${data.title}"`, { type: "image", id });
  revalidateLibrary(id);
  return ok(undefined, "Image saved.");
}

const reviewSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "Choose at least one image.").max(100),
  decision: z.enum([ImageStatus.APPROVED, ImageStatus.REJECTED, ImageStatus.PENDING]),
  note: nullableText(500),
});

/** Approve, reject (with a reason) or send back to review. Works on one image or a batch. */
export async function reviewImages(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { ids, decision, note } = parsed.data;
  if (decision === "REJECTED" && !note) return fail("Please check the highlighted fields.", { note: "Say why, so the uploader knows what to fix." });

  const reviewed = decision !== "PENDING";
  const { count } = await db.libraryImage.updateMany({
    where: { id: { in: ids }, status: { not: "UPLOADING" } },
    data: {
      status: decision,
      reviewNote: decision === "REJECTED" ? note : null,
      reviewedById: reviewed ? admin.id : null,
      reviewedAt: reviewed ? new Date() : null,
    },
  });
  if (count === 0) return fail("Those images no longer exist.");
  await logInput(admin, "images", `image.${decision.toLowerCase()}`, `${{ APPROVED: "Approved", REJECTED: "Rejected", PENDING: "Sent back to review" }[decision]} ${count} image${count === 1 ? "" : "s"}${decision === "REJECTED" && note ? `: ${note}` : ""}`, ids.length === 1 ? { type: "image", id: ids[0]! } : undefined, { images: count });
  ids.forEach((id) => revalidatePath(`/admin/images/${id}`));
  revalidateLibrary();
  const verb = { APPROVED: "approved", REJECTED: "rejected", PENDING: "sent back to review" }[decision];
  return ok(undefined, `${count} image${count === 1 ? "" : "s"} ${verb}.`);
}

export async function deleteImage(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = z.object({ id: z.string().min(1) }).safeParse(input);
  if (!parsed.success) return fail("Image not found.");

  const image = await db.libraryImage.findUnique({ where: { id: parsed.data.id }, select: { id: true, storageKey: true, title: true } });
  if (!image) return fail("That image no longer exists.");
  // Row first: if the file delete fails, the image is already gone for users; the file is unreachable.
  await db.libraryImage.delete({ where: { id: image.id } });
  await deleteObject(image.storageKey).catch((error) => console.error("Image library: could not delete file", image.storageKey, error));
  await logInput(admin, "images", "image.deleted", `Deleted image "${image.title}"`, { type: "image", id: image.id });
  revalidateLibrary(image.id);
  return ok(undefined, "Image deleted.");
}

const moveSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "Choose at least one image.").max(100),
  categoryId: z.string().max(40).transform((v) => v || null),
});

export async function moveImages(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { ids, categoryId } = parsed.data;
  if (categoryId && !(await db.imageCategory.findUnique({ where: { id: categoryId }, select: { id: true } }))) return fail("That category no longer exists.");
  const { count } = await db.libraryImage.updateMany({ where: { id: { in: ids } }, data: { categoryId } });
  const categoryName = categoryId ? (await db.imageCategory.findUnique({ where: { id: categoryId }, select: { name: true } }))?.name : null;
  await logInput(admin, "images", "image.moved", `Moved ${count} image${count === 1 ? "" : "s"} to ${categoryName ? `"${categoryName}"` : "no category"}`);
  revalidateLibrary();
  return ok(undefined, `${count} image${count === 1 ? "" : "s"} moved.`);
}

// ─── Categories (admins) ───────────────────────────────────────────────────

const categoryName = z.string().trim().min(1, "Enter a name.").max(60, "Use 60 characters or fewer.");
const DUPLICATE_CATEGORY = "A category with that name already exists.";

export async function createCategory(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = z.object({ name: categoryName }).safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const last = await db.imageCategory.aggregate({ _max: { sortOrder: true } });
  try {
    await db.imageCategory.create({ data: { name: parsed.data.name, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Please check the highlighted fields.", { name: DUPLICATE_CATEGORY });
    throw error;
  }
  await logInput(admin, "images", "category.created", `Added image category "${parsed.data.name}"`);
  revalidateLibrary();
  revalidatePath("/admin/images/categories");
  return ok(undefined, "Category added.");
}

export async function renameCategory(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = z.object({ id: z.string().min(1), name: categoryName }).safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await db.imageCategory.update({ where: { id: parsed.data.id }, data: { name: parsed.data.name } });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Please check the highlighted fields.", { name: DUPLICATE_CATEGORY });
    if (isNotFound(error)) return fail("That category no longer exists.");
    throw error;
  }
  await logInput(admin, "images", "category.renamed", `Renamed an image category to "${parsed.data.name}"`, { type: "category", id: parsed.data.id });
  revalidateLibrary();
  revalidatePath("/admin/images/categories");
  return ok(undefined, "Category renamed.");
}

/** Swaps the category with its neighbour above or below. */
export async function moveCategory(input: unknown): Promise<ActionResult> {
  await requirePermission("images.manage");
  const parsed = z.object({ id: z.string().min(1), direction: z.enum(["up", "down"]) }).safeParse(input);
  if (!parsed.success) return fail("Category not found.");
  const all = await db.imageCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true } });
  const index = all.findIndex((c) => c.id === parsed.data.id);
  const other = index + (parsed.data.direction === "up" ? -1 : 1);
  if (index < 0 || other < 0 || other >= all.length) return ok(undefined);
  [all[index], all[other]] = [all[other]!, all[index]!];
  await db.$transaction(all.map((c, i) => db.imageCategory.update({ where: { id: c.id }, data: { sortOrder: i + 1 } })));
  revalidateLibrary();
  revalidatePath("/admin/images/categories");
  return ok(undefined);
}

/** Deletes the category; its images stay in the library, uncategorized. */
export async function deleteCategory(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("images.manage");
  const parsed = z.object({ id: z.string().min(1) }).safeParse(input);
  if (!parsed.success) return fail("Category not found.");
  try {
    const removed = await db.imageCategory.delete({ where: { id: parsed.data.id }, select: { name: true } });
    await logInput(admin, "images", "category.deleted", `Deleted image category "${removed.name}"`);
  } catch (error) {
    if (isNotFound(error)) return fail("That category no longer exists.");
    throw error;
  }
  revalidateLibrary();
  revalidatePath("/admin/images/categories");
  return ok(undefined, "Category deleted. Its images are now uncategorized.");
}

// ─── Selections (every signed-in user) ─────────────────────────────────────

export async function setImageSelected(input: unknown): Promise<ActionResult<{ selected: boolean }>> {
  const user = await requirePermission("images.select");
  const parsed = z.object({ imageId: z.string().min(1), selected: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("Image not found.");
  const { imageId, selected } = parsed.data;

  if (selected) {
    const image = await db.libraryImage.findFirst({ where: { id: imageId, status: "APPROVED" }, select: { id: true } });
    if (!image) return fail("That image is no longer available.");
    await db.imageSelection.upsert({ where: { userId_imageId: { userId: user.id, imageId } }, create: { userId: user.id, imageId }, update: {} });
  } else {
    await db.imageSelection.deleteMany({ where: { userId: user.id, imageId } });
  }
  await logInput(user, "images", selected ? "image.selected" : "image.unselected", selected ? "Added an image to their selection" : "Removed an image from their selection", { type: "image", id: imageId });
  revalidatePath("/dashboard/images");
  return ok({ selected }, selected ? "Added to your selection." : "Removed from your selection.");
}
