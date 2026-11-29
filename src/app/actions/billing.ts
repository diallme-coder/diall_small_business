"use server";

import { revalidatePath } from "next/cache";
import { LineKind } from "@prisma/client";
import { z } from "zod";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { requireStaff } from "@/lib/auth";
import { STRIPE_MIN_CENTS, summarize } from "@/lib/billing";
import { expireCheckoutSession, settleInvoice } from "@/lib/billing-db";
import { db } from "@/lib/db";
import { nextNumber } from "@/lib/numbering";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { logInput } from "@/lib/activity";
import { formatCents } from "@/lib/money";

const MAX_UNIT_CENTS = 1_000_000; // $10,000 per unit
const MAX_INVOICE_CENTS = 10_000_000; // $100,000 per invoice

const itemSchema = z.object({
  kind: z.nativeEnum(LineKind),
  description: z.string().trim().min(1, "Describe this line.").max(200),
  quantity: z.number().int("Whole numbers only.").min(1).max(999),
  unitAmountCents: z.number().int().min(1, "Enter a price above $0.00.").max(MAX_UNIT_CENTS),
});

const createSchema = z.object({
  customerId: z.string().min(1, "Choose a customer."),
  /** SEND leaves the invoice open for the customer to pay online; the others record an in-store payment now. */
  settlement: z.enum(["SEND", "CASH", "CARD_IN_STORE"]),
  items: z.array(itemSchema).min(1, "Add at least one line.").max(50),
});

const invoiceIdSchema = z.object({ invoiceId: z.string().min(1) });
const paymentSchema = invoiceIdSchema.extend({ method: z.enum(["CASH", "CARD_IN_STORE"]) });

const NUMBER_TAKEN = "That number was just issued to another record. Please try again.";

function revalidateBilling(invoiceId: string) {
  revalidatePath("/admin/billing");
  revalidatePath(`/admin/billing/${invoiceId}`);
  revalidatePath("/dashboard/invoices");
}

/** Totals are always recomputed here from the line items; the client's numbers are never used. */
export async function createInvoiceAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const staff = await requireStaff();
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { customerId, settlement, items } = parsed.data;

  const customer = await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
  if (!customer) return fail("Customer not found.", { customerId: "Choose a customer." });

  const { totalCents } = summarize(items);
  if (totalCents > MAX_INVOICE_CENTS) return fail("An invoice cannot be more than $100,000.00.");
  if (settlement === "SEND" && totalCents < STRIPE_MIN_CENTS) return fail("Online payment needs a total of at least $0.50.");

  let invoice;
  try {
    invoice = await db.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: { number: await nextNumber(tx, "INV"), customerId, createdById: staff.id, totalCents, items: { create: items } },
      });
      if (settlement !== "SEND") await settleInvoice(tx, { invoiceId: created.id, method: settlement });
      return created;
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(NUMBER_TAKEN);
    throw error;
  }

  await logInput(
    staff,
    "billing",
    "invoice.created",
    `Created invoice ${invoice.number} for ${formatCents(totalCents)}${settlement === "SEND" ? " (sent to pay online)" : ` and recorded payment (${settlement === "CASH" ? "cash" : "card in store"})`}`,
    { type: "invoice", id: invoice.id },
    { lines: items.length },
  );
  revalidateBilling(invoice.id);
  return ok({ id: invoice.id }, settlement === "SEND" ? "Invoice sent to the customer's dashboard." : "Invoice created and payment recorded.");
}

export async function recordInStorePaymentAction(raw: unknown): Promise<ActionResult<{ receiptId: string }>> {
  const staff = await requireStaff();
  const parsed = paymentSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { invoiceId, method } = parsed.data;

  const before = await db.invoice.findUnique({ where: { id: invoiceId }, select: { stripeCheckoutSessionId: true } });
  let receipt;
  try {
    receipt = await db.$transaction((tx) => settleInvoice(tx, { invoiceId, method }));
  } catch (error) {
    if (isUniqueViolation(error)) return fail(NUMBER_TAKEN);
    throw error;
  }
  if (!receipt) return fail("Only open invoices can be marked paid.");

  await expireCheckoutSession(before?.stripeCheckoutSessionId ?? null);
  await logInput(staff, "billing", "invoice.paid_in_store", `Recorded an in-store payment (${method === "CASH" ? "cash" : "card"}) and issued a receipt`, { type: "invoice", id: invoiceId });
  revalidateBilling(invoiceId);
  return ok({ receiptId: receipt.id }, "Payment recorded and receipt issued.");
}

export async function voidInvoiceAction(raw: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = invoiceIdSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { invoiceId } = parsed.data;

  const before = await db.invoice.findUnique({ where: { id: invoiceId }, select: { stripeCheckoutSessionId: true } });
  const voided = await db.invoice.updateMany({ where: { id: invoiceId, status: "OPEN" }, data: { status: "VOID" } });
  if (voided.count === 0) return fail("Only open invoices can be voided.");

  await expireCheckoutSession(before?.stripeCheckoutSessionId ?? null);
  await logInput(staff, "billing", "invoice.voided", "Voided an invoice", { type: "invoice", id: invoiceId });
  revalidateBilling(invoiceId);
  return ok(undefined, "Invoice voided.");
}
