import "server-only";
import type { ImageStatus, Prisma } from "@prisma/client";
import { db } from "./db";
import { deleteObject } from "./file-storage";

/** Search across title, description, alt text and tags, optionally within one category. */
export function imageSearchWhere(filters: { q?: string; categoryId?: string; status?: ImageStatus }): Prisma.LibraryImageWhereInput {
  const q = filters.q?.trim().slice(0, 100) ?? "";
  const contains = { contains: q, mode: "insensitive" as const };
  return {
    ...(filters.status ? { status: filters.status } : { status: { not: "UPLOADING" } }),
    ...(filters.categoryId === "none" ? { categoryId: null } : filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(q ? { OR: [{ title: contains }, { description: contains }, { altText: contains }, { tags: { has: q.toLowerCase() } }] } : {}),
  };
}

/** Uploads that were started but never confirmed (closed tab, failed PUT) are removed after an hour. */
export async function removeAbandonedUploads(): Promise<void> {
  const stale = await db.libraryImage.findMany({
    where: { status: "UPLOADING", createdAt: { lt: new Date(Date.now() - 60 * 60 * 1000) } },
    select: { id: true, storageKey: true },
    take: 50,
  });
  for (const image of stale) {
    await deleteObject(image.storageKey).catch(() => undefined);
    await db.libraryImage.delete({ where: { id: image.id } }).catch(() => undefined);
  }
}
