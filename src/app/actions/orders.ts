"use server";

import { revalidatePath } from "next/cache";
import { LineKind } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { logInput } from "@/lib/activity";
import { nextNumber } from "@/lib/numbering";
import { formatCents } from "@/lib/money";
import { allLinesPriced, canCancel, canEditLines, canTransition, orderTotalCents, type OrderStatus } from "@/lib/orders";

const NUMBER_TAKEN = "Could not number this order. Try again.";

const createSchema = z.object({
  customerId: z.string().min(1, "Choose a customer."),
  notes: z.string().trim().max(1000).optional().transform((v) => v || null),
  items: z
    .array(
      z.object({
        kind: z.enum(LineKind, { error: "Choose a service type." }),
        description: z.string().trim().min(1, "Describe the service.").max(200),
        quantity: z.number().int().min(1, "Quantity must be at least 1.").max(99),
      }),
    )
    .min(1, "Add at least one service.")
    .max(20, "An order can have up to 20 services."),
});

const quoteSchema = z.object({
  orderId: z.string().min(1),
  prices: z
    .array(
      z.object({
        itemId: z.string().min(1),
        unitAmountCents: z.number().int().min(1, "Each price must be at least $0.01.").max(1_000_000, "Each price must be $10,000.00 or less."),
      }),
    )
    .min(1),
});

const orderIdSchema = z.object({ orderId: z.string().min(1) });

const cancelSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(1, "Enter the reason.").max(500),
});

function revalidateOrders(orderId: string) {
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createOrderAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const staff = await requireStaff();
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { customerId, notes, items } = parsed.data;

  const customer = await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
  if (!customer) return fail("Customer not found.", { customerId: "Choose a customer." });

  let order;
  try {
    order = await db.$transaction(async (tx) =>
      tx.order.create({
        data: { number: await nextNumber(tx, "ORD"), customerId, createdById: staff.id, notes, items: { create: items } },
      }),
    );
  } catch (error) {
    if (isUniqueViolation(error)) return fail(NUMBER_TAKEN);
    throw error;
  }

  await logInput(staff, "orders", "order.created", `Created order ${order.number} with ${items.length} service${items.length === 1 ? "" : "s"}`, { type: "order", id: order.id }, { lines: items.length });
  revalidateOrders(order.id);
  return ok({ id: order.id }, "Order created. Set the price, then send the quote.");
}

/** Sets each line's agreed price and moves the order to QUOTED. Lines can be re-priced until confirmation. */
export async function quoteOrderAction(raw: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { orderId, prices } = parsed.data;

  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return fail("Order not found.");
  if (!canEditLines(order.status)) return fail("Only requested or quoted orders can be priced.");

  const itemIds = new Set(order.items.map((item) => item.id));
  if (prices.some((price) => !itemIds.has(price.itemId))) return fail("One of the services is not on this order.");
  if (new Set(prices.map((price) => price.itemId)).size !== order.items.length) return fail("Set a price for every service on the order.");

  await db.$transaction(async (tx) => {
    for (const price of prices) {
      await tx.orderItem.update({ where: { id: price.itemId }, data: { unitAmountCents: price.unitAmountCents } });
    }
    await tx.order.update({ where: { id: orderId }, data: { status: "QUOTED" } });
  });

  const priced = await db.orderItem.findMany({ where: { orderId }, select: { quantity: true, unitAmountCents: true } });
  if (!allLinesPriced(priced)) return fail("Set a price for every service on the order.");
  const total = orderTotalCents(priced);

  await logInput(staff, "orders", "order.quoted", `Quoted order ${order.number} at ${formatCents(total)}`, { type: "order", id: orderId });
  revalidateOrders(orderId);
  return ok(undefined, "Quote saved. The price is agreed when the order is confirmed.");
}

/** Confirms a quoted order: creates its invoice and links it. The order and invoice move together. */
export async function confirmOrderAction(raw: unknown): Promise<ActionResult<{ invoiceId: string }>> {
  const staff = await requireStaff();
  const parsed = orderIdSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { orderId } = parsed.data;

  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return fail("Order not found.");
  if (!canTransition(order.status, "CONFIRMED")) return fail("Only quoted orders can be confirmed. Send the quote first.");
  if (!allLinesPriced(order.items)) return fail("Set a price for every service before confirming.");

  const totalCents = orderTotalCents(order.items);
  let invoiceId: string;
  try {
    invoiceId = await db.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({ where: { id: orderId, status: "QUOTED" }, data: { status: "CONFIRMED" } });
      if (claimed.count === 0) throw new Error("ORDER_STATE_CHANGED");
      const invoice = await tx.invoice.create({
        data: {
          number: await nextNumber(tx, "INV"),
          customerId: order.customerId,
          createdById: staff.id,
          totalCents,
          items: {
            create: order.items.map((item) => ({
              kind: item.kind,
              description: item.description,
              quantity: item.quantity,
              unitAmountCents: item.unitAmountCents ?? 0,
            })),
          },
        },
      });
      await tx.order.update({ where: { id: orderId }, data: { invoiceId: invoice.id } });
      return invoice.id;
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_STATE_CHANGED") return fail("This order was already changed. Refresh and try again.");
    if (isUniqueViolation(error)) return fail(NUMBER_TAKEN);
    throw error;
  }

  await logInput(staff, "orders", "order.confirmed", `Confirmed order ${order.number} for ${formatCents(totalCents)} and created its invoice`, { type: "order", id: orderId }, { invoiceId });
  revalidateOrders(orderId);
  revalidatePath("/admin/billing");
  return ok({ invoiceId }, "Order confirmed. Its invoice is ready.");
}

/** Cancels an order that has not finished. An open invoice is voided with it; a paid invoice needs a refund decided separately. */
export async function cancelOrderAction(raw: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = cancelSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const { orderId, reason } = parsed.data;

  const order = await db.order.findUnique({ where: { id: orderId }, include: { invoice: { select: { id: true, status: true, number: true } } } });
  if (!order) return fail("Order not found.");
  if (!canCancel(order.status as OrderStatus)) return fail("This order has already finished or been cancelled.");
  if (order.invoice?.status === "PAID") return fail("This order's invoice is paid. Decide the refund first, then cancel.");

  await db.$transaction(async (tx) => {
    const cancelled = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["REQUESTED", "QUOTED", "CONFIRMED"] } },
      data: { status: "CANCELLED", cancelReason: reason, cancelledAt: new Date() },
    });
    if (cancelled.count === 0) throw new Error("ORDER_STATE_CHANGED");
    if (order.invoice?.status === "OPEN") {
      await tx.invoice.update({ where: { id: order.invoice.id }, data: { status: "VOID" } });
    }
  });

  await logInput(staff, "orders", "order.cancelled", `Cancelled order ${order.number}`, { type: "order", id: orderId }, { reason, invoiceVoided: order.invoice?.status === "OPEN" });
  revalidateOrders(orderId);
  revalidatePath("/admin/billing");
  return ok(undefined, "Order cancelled.");
}
