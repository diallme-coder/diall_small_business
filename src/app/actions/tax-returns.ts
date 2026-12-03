"use server";

import { logInput } from "@/lib/activity";
import { RETURN_STATUS } from "@/lib/status-display";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ReturnStatus, ReturnType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { clientIp } from "@/lib/rate-limit";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { nullableText } from "@/lib/validation";
import { logDocumentAction } from "@/lib/documents";
import { isPlausibleTaxYear } from "@/components/documents/tax-years";

const id = z.string().min(1).max(40);

const reviewSchema = z
  .object({
    documentId: id,
    decision: z.enum(["REVIEWED", "REJECTED"]),
    note: nullableText(500),
  })
  .refine((v) => v.decision !== "REJECTED" || v.note, { path: ["note"], message: "Tell the client what is wrong with this file." });

// The year bound moves with the calendar, so it is checked when the action runs.
const createSchema = z.object({
  customerId: id,
  taxYear: z.coerce.number().refine(isPlausibleTaxYear, "Enter a valid tax year."),
  returnType: z.nativeEnum(ReturnType),
});

const statusSchema = z.object({
  taxReturnId: id,
  status: z.nativeEnum(ReturnStatus),
  staffNote: nullableText(1000),
});

const detailPath = (customerId: string) => `/admin/tax-clients/${customerId}`;

/** Marks a document REVIEWED or REJECTED. Only documents that were fully uploaded can be reviewed. */
export async function reviewDocumentAction(input: unknown): Promise<ActionResult> {
  const user = await requireStaff();
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { documentId, decision, note } = parsed.data;

  const doc = await db.document.findUnique({ where: { id: documentId } });
  if (!doc || doc.status === "PENDING_UPLOAD" || doc.status === "DELETED") return fail("Document not found.");

  await db.document.update({ where: { id: doc.id }, data: { status: decision, reviewNote: note } });
  await logDocumentAction(doc.id, user.id, "STATUS_CHANGED", await clientIp());
  await logInput(user, "documents", "document.reviewed", `${decision === "REVIEWED" ? "Marked as reviewed" : "Asked for a new copy of"} the document "${doc.fileName}"`, { type: "customer", id: doc.customerId });
  revalidatePath(detailPath(doc.customerId));
  return ok(undefined, decision === "REVIEWED" ? "Marked as reviewed." : "Marked as needing a new copy.");
}

export async function createTaxReturnAction(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { customerId, taxYear, returnType } = parsed.data;

  const customer = await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
  if (!customer) return fail("Customer not found.");

  try {
    await db.taxReturn.create({ data: { customerId, taxYear, returnType } });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("This client already has that return for that year.");
    throw error;
  }
  await logInput(staff, "tax", "tax_return.created", `Added a ${taxYear} ${returnType.toLowerCase()} tax return`, { type: "customer", id: customerId });
  revalidatePath(detailPath(customerId));
  return ok(undefined, "Tax return added.");
}

export async function updateTaxReturnStatusAction(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { taxReturnId, status, staffNote } = parsed.data;

  const current = await db.taxReturn.findUnique({ where: { id: taxReturnId } });
  if (!current) return fail("Tax return not found.");

  const now = new Date();
  // A return can't be accepted or rejected by the IRS without having been filed, so those statuses record
  // filedAt when it was skipped. That keeps the customer's progress line honest.
  const filedAt = status === "FILED" || status === "ACCEPTED" || status === "REJECTED" ? (current.filedAt ?? now) : current.filedAt;
  const acceptedAt = status === "ACCEPTED" ? now : current.acceptedAt;

  await db.taxReturn.update({ where: { id: current.id }, data: { status, staffNote, filedAt, acceptedAt } });
  await logInput(staff, "tax", "tax_return.status_changed", `Set the ${current.taxYear} tax return to ${RETURN_STATUS[status].label}`, { type: "customer", id: current.customerId });
  revalidatePath(detailPath(current.customerId));
  revalidatePath("/dashboard/documents");
  return ok(undefined, "Status updated.");
}
