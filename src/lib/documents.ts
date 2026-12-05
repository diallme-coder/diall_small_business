import "server-only";
import type { Document, DocumentAction, User } from "@prisma/client";
import { db } from "./db";
import { isStaff } from "./auth";

type DocumentWithCustomer = Document & { customer: { deletedAt: Date | null } };

/**
 * Customers see only their own documents, and none once their customer record is deleted; staff see everyone's.
 * Callers answer 404 (not 403) on failure so ids are not revealed.
 */
export function canAccess(user: Pick<User, "role" | "customerId">, doc: Pick<DocumentWithCustomer, "customerId" | "customer">): boolean {
  if (isStaff(user)) return true;
  return user.customerId !== null && user.customerId === doc.customerId && doc.customer.deletedAt === null;
}

/** The document, or null when it does not exist or `user` may not see it (indistinguishable to the caller on purpose). */
export async function findAccessibleDocument(user: Pick<User, "role" | "customerId">, id: string): Promise<Document | null> {
  const doc = await db.document.findUnique({ where: { id }, include: { customer: { select: { deletedAt: true } } } });
  return doc && canAccess(user, doc) ? doc : null;
}

/** A signed-in user id, or the guest link that acted on the file instead of a login. */
export type DocumentActor = string | { userId?: string | null; guestLinkId?: string | null };

/** The audit row's actor columns, so both upload paths record the same truthful identity. */
export function documentActorColumns(actor: DocumentActor): { actorUserId: string | null; guestLinkId: string | null } {
  return typeof actor === "string"
    ? { actorUserId: actor, guestLinkId: null }
    : { actorUserId: actor.userId ?? null, guestLinkId: actor.guestLinkId ?? null };
}

/** The Document row's uploader columns for the same actor; a guest upload has no signed-in user. */
export function documentUploaderColumns(actor: DocumentActor): { uploadedByUserId: string | null; guestLinkId: string | null } {
  const { actorUserId, guestLinkId } = documentActorColumns(actor);
  return { uploadedByUserId: actorUserId, guestLinkId };
}

export function logDocumentAction(documentId: string, actor: DocumentActor, action: DocumentAction, ip: string | null) {
  return db.documentAccessLog.create({
    data: { documentId, ...documentActorColumns(actor), action, ip: ip?.slice(0, 64) ?? null },
  });
}
