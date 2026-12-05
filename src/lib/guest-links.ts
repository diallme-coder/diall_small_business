import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { logActivity } from "./activity";
import { guestLinkIsActive, isGuestTokenFormat } from "./guest-link-rules";
import { siteUrl } from "./site-url";

/** A new bearer secret. The caller stores only its hash and shows the token once. */
export function generateGuestLinkToken(): string {
  return randomBytes(32).toString("base64url");
}

/** The lookup key stored in the database. SHA-256 is enough: the token itself has 256 random bits. */
export function guestLinkTokenHash(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** The public page for a token. The caller builds it only for a token it has just generated. */
export function guestLinkUrl(token: string): string {
  return `${siteUrl()}/access/${encodeURIComponent(token)}`;
}

export type ResolvedGuestLink = {
  id: string;
  customerId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    deletedAt: Date | null;
  };
};

const LAST_USED_WRITE_MS = 5 * 60 * 1000;

/**
 * The active link for a token, or null when it is malformed, unknown, expired, revoked, or belongs to a
 * deleted customer. Every caller gets the same null so a bad token cannot reveal whether it ever existed.
 *
 * Access is recorded at most once every five minutes, so a page load and its follow-up requests do not
 * flood the activity history, while a later visit still leaves a trail.
 */
export async function resolveGuestLink(rawToken: unknown): Promise<ResolvedGuestLink | null> {
  if (!isGuestTokenFormat(rawToken)) return null;

  const link = await db.guestAccessLink.findUnique({
    where: { tokenHash: guestLinkTokenHash(rawToken) },
    select: {
      id: true,
      customerId: true,
      expiresAt: true,
      revokedAt: true,
      customer: { select: { id: true, firstName: true, lastName: true, email: true, deletedAt: true } },
    },
  });
  if (!link || link.customer.deletedAt !== null || !guestLinkIsActive(link)) return null;

  const now = new Date();
  try {
    const touched = await db.guestAccessLink.updateMany({
      where: {
        id: link.id,
        OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: new Date(now.getTime() - LAST_USED_WRITE_MS) } }],
      },
      data: { lastUsedAt: now },
    });
    if (touched.count === 1) {
      await logActivity({
        actor: { guestEmail: link.customer.email },
        kind: "output",
        area: "billing",
        action: "guest_link.opened",
        summary: "Opened a secure link to pay invoices and upload documents",
        target: { type: "customer", id: link.customerId },
      });
    }
  } catch (error) {
    // A last-used write must never make an otherwise valid link unusable.
    console.error("Guest link: could not record use", error instanceof Error ? error.message : error);
  }

  return link;
}
