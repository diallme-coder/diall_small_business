"use server";

import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { logInput } from "@/lib/activity";
import { customerDisplayName } from "@/lib/customers";
import {
  DEFAULT_GUEST_LINK_DAYS,
  MAX_GUEST_LINK_DAYS,
  guestLinkDaysLabel,
  guestLinkExpiresAt,
  guestLinkHint,
} from "@/lib/guest-link-rules";
import { generateGuestLinkToken, guestLinkTokenHash, guestLinkUrl } from "@/lib/guest-links";

const createSchema = z.object({
  customerId: z.string().min(1).max(40),
  days: z.coerce.number().int().min(1).max(MAX_GUEST_LINK_DAYS).default(DEFAULT_GUEST_LINK_DAYS),
  /** When staff start from an invoice, the page opens with that invoice first. */
  invoiceId: z.string().min(1).max(40).optional(),
});

const revokeSchema = z.object({ linkId: z.string().min(1).max(40) });

type CreatedGuestLink = { url: string; expiresAt: string };

/**
 * Creates a bearer link for one customer. The token is returned to staff once; only its hash is stored.
 * The link can pay that customer's open invoices and upload tax documents until it expires.
 */
export async function createGuestLinkAction(raw: unknown): Promise<ActionResult<CreatedGuestLink>> {
  const staff = await requireStaff();
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { customerId, days, invoiceId } = parsed.data;

  const customer = await db.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { id: true, firstName: true, lastName: true },
  });
  if (!customer) return fail("Customer not found.");
  if (invoiceId) {
    const invoice = await db.invoice.findFirst({ where: { id: invoiceId, customerId: customer.id }, select: { id: true } });
    if (!invoice) return fail("Invoice not found.");
  }

  const token = generateGuestLinkToken();
  const expiresAt = guestLinkExpiresAt(days);
  await db.guestAccessLink.create({
    data: {
      tokenHash: guestLinkTokenHash(token),
      tokenHint: guestLinkHint(token),
      customerId: customer.id,
      createdById: staff.id,
      expiresAt,
    },
  });

  await logInput(
    staff,
    "billing",
    "guest_link.created",
    `Created a secure ${guestLinkDaysLabel(days)} link for ${customerDisplayName(customer)} to pay invoices and upload documents`,
    { type: "customer", id: customer.id },
    { expiresAt: expiresAt.toISOString() },
  );

  const url = guestLinkUrl(token);
  return ok(
    { url: invoiceId ? `${url}?invoice=${encodeURIComponent(invoiceId)}` : url, expiresAt: expiresAt.toISOString() },
    "Secure link created. Copy it now; it is not shown again.",
  );
}

/** Stops a link immediately. The customer's records and uploads are untouched. */
export async function revokeGuestLinkAction(raw: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = revokeSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);

  const link = await db.guestAccessLink.findUnique({
    where: { id: parsed.data.linkId },
    select: {
      id: true,
      customerId: true,
      revokedAt: true,
      customer: { select: { firstName: true, lastName: true } },
    },
  });
  if (!link) return fail("Link not found.");

  if (link.revokedAt === null) {
    await db.guestAccessLink.update({ where: { id: link.id }, data: { revokedAt: new Date() } });
    await logInput(
      staff,
      "billing",
      "guest_link.revoked",
      `Revoked a secure link for ${customerDisplayName(link.customer)}`,
      { type: "customer", id: link.customerId },
    );
  }

  return ok(undefined, link.revokedAt === null ? "Link revoked." : "This link was already revoked.");
}
