"use server";

import { revalidatePath } from "next/cache";
import { ShipmentDirection, ShipmentStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { isNotFound, isUniqueViolation } from "@/lib/prisma-errors";
import { getBusiness } from "@/lib/business-settings";
import { defaultLocation, generateTrackingNumber, MAX_WEIGHT_LB, shippingPriceCents } from "@/lib/niger-shipping";
import { sendShipmentUpdateEmail } from "@/lib/shipment-email";
import { dollarsToCents, nullableText, optionalText } from "@/lib/validation";
import { logInput } from "@/lib/activity";
import { formatCents } from "@/lib/money";
import { DIRECTION_LABEL } from "@/lib/niger-shipping";
import { SHIPMENT_STATUS } from "@/lib/status-display";

/** Any country's phone number, kept as typed: the sender may be in the US or in Niger. */
const anyPhone = (label: string) =>
  z
    .string()
    .trim()
    .max(30, "Use 30 characters or fewer.")
    .refine((v) => /^\+?[0-9 ().-]+$/.test(v) && v.replace(/\D/g, "").length >= 8 && v.replace(/\D/g, "").length <= 15, `Enter ${label}, with the country code if it is not a US number.`);

const createShipmentSchema = z.object({
  direction: z.enum(ShipmentDirection, { error: "Choose the direction." }),
  customerId: optionalText(40),
  senderName: z.string().trim().min(1, "Enter the sender's name.").max(100),
  senderPhone: anyPhone("the sender's phone"),
  senderEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address.")
    .transform((v) => v || undefined),
  recipientName: z.string().trim().min(1, "Enter the recipient's name.").max(100),
  recipientPhone: anyPhone("the recipient's phone"),
  destCity: z.string().trim().min(1, "Enter the destination city.").max(80),
  contents: optionalText(300),
  weightLb: z.coerce.number({ error: "Enter the weight." }).positive("Enter the weight.").max(MAX_WEIGHT_LB, `The limit is ${MAX_WEIGHT_LB} lb per package.`),
  // Blank means "use the price from Business settings".
  feeDollars: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const parsed = dollarsToCents.safeParse(v);
    if (!parsed.success) {
      ctx.addIssue({ code: "custom", message: "Enter an amount like 42.50, or leave it blank." });
      return z.NEVER;
    }
    return parsed.data;
  }),
  emailCustomer: z.boolean().default(false),
});

const addUpdateSchema = z.object({
  shipmentId: z.string().min(1),
  status: z.enum(ShipmentStatus, { error: "Choose a status." }),
  location: z.string().trim().min(1, "Enter where the package is.").max(100),
  note: nullableText(500),
  emailCustomer: z.boolean().default(false),
});

type EmailResult = "sent" | "skipped" | { failed: string };

/** Sends the status email when staff ticked the box and the business allows it. Never throws. */
async function maybeEmail(
  wanted: boolean,
  shipment: { trackingNumber: string; direction: ShipmentDirection; recipientName: string; destCity: string; senderEmail: string | null; customer: { email: string | null } | null },
  event: { id: string; status: ShipmentStatus; location: string; note: string | null; createdAt: Date },
): Promise<EmailResult> {
  if (!wanted) return "skipped";
  const business = await getBusiness();
  if (!business.shippingEmails) return { failed: "Shipping emails are turned off in Business settings." };
  const to = shipment.senderEmail ?? shipment.customer?.email;
  if (!to) return { failed: "This shipment has no email address." };

  const outcome = await sendShipmentUpdateEmail(to, shipment, event, business);
  if (!outcome.sent) return { failed: outcome.reason };
  await db.shipmentEvent.update({ where: { id: event.id }, data: { emailedAt: new Date() } });
  return "sent";
}

function withEmailNote(message: string, email: EmailResult): string {
  if (email === "sent") return `${message} The customer was emailed.`;
  if (email === "skipped") return message;
  return `${message} No email was sent: ${email.failed}`;
}

function revalidateShipping(id?: string) {
  revalidatePath("/admin/shipping");
  if (id) revalidatePath(`/admin/shipping/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/shipments");
}

export async function createShipment(input: unknown): Promise<ActionResult<{ id: string; trackingNumber: string }>> {
  const staff = await requireStaff();
  const parsed = createShipmentSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { feeDollars, customerId, emailCustomer, ...details } = parsed.data;

  if (customerId) {
    const customer = await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
    if (!customer) return fail("Please check the highlighted fields.", { customerId: "Choose a customer from the list." });
  }

  const business = await getBusiness();
  const feeCents = feeDollars ?? shippingPriceCents(details.direction, details.weightLb, business.shippingRates) ?? 0;
  const location = defaultLocation("RECEIVED", details.direction, business);

  // A new number almost never collides; retry a few times if it does.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const created = await db.shipment.create({
        data: {
          ...details,
          customerId,
          feeCents,
          trackingNumber: generateTrackingNumber(),
          status: "RECEIVED",
          createdById: staff.id,
          events: { create: { status: "RECEIVED", location, createdById: staff.id } },
        },
        select: {
          id: true,
          trackingNumber: true,
          direction: true,
          recipientName: true,
          destCity: true,
          senderEmail: true,
          customer: { select: { email: true } },
          events: { select: { id: true, status: true, location: true, note: true, createdAt: true } },
        },
      });
      const email = await maybeEmail(emailCustomer, created, created.events[0]!);
      await logInput(
        staff,
        "shipping",
        "shipment.created",
        `Created shipment ${created.trackingNumber} (${DIRECTION_LABEL[details.direction]}, ${details.weightLb} lb, ${formatCents(feeCents)})${email === "sent" ? ", emailed the sender" : ""}`,
        { type: "shipment", id: created.id },
      );
      revalidateShipping();
      return ok({ id: created.id, trackingNumber: created.trackingNumber }, withEmailNote(`Shipment ${created.trackingNumber} created.`, email));
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  return fail("Could not issue a tracking number. Please try again.");
}

export async function addShipmentUpdate(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = addUpdateSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { shipmentId, emailCustomer, ...update } = parsed.data;

  const saveUpdate = () =>
    db.$transaction(async (tx) => {
      const shipment = await tx.shipment.update({
        where: { id: shipmentId },
        data: { status: update.status },
        select: { trackingNumber: true, direction: true, recipientName: true, destCity: true, senderEmail: true, customer: { select: { email: true } } },
      });
      const event = await tx.shipmentEvent.create({
        data: { ...update, shipmentId, createdById: staff.id },
        select: { id: true, status: true, location: true, note: true, createdAt: true },
      });
      return { shipment, event };
    });

  let result: Awaited<ReturnType<typeof saveUpdate>>;
  try {
    result = await saveUpdate();
  } catch (error) {
    if (isNotFound(error)) return fail("That shipment no longer exists.");
    throw error;
  }

  const email = await maybeEmail(emailCustomer, result.shipment, result.event);
  await logInput(
    staff,
    "shipping",
    "shipment.updated",
    `Shipment ${result.shipment.trackingNumber}: ${SHIPMENT_STATUS[update.status].label}, ${update.location}${email === "sent" ? ", emailed the customer" : ""}`,
    { type: "shipment", id: shipmentId },
  );
  revalidateShipping(shipmentId);
  return ok(undefined, withEmailNote("Update saved.", email));
}
