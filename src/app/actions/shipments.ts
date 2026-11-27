"use server";

import { revalidatePath } from "next/cache";
import { Carrier, ShipmentStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { isNotFound, isUniqueViolation } from "@/lib/prisma-errors";
import { normalizeTrackingNumber } from "@/lib/carriers";
import { COUNTRIES, LIMITS } from "@/lib/shipping-estimate";
import { dollarsToCents, optionalText } from "@/lib/validation";

const trackingNumber = z
  .string()
  .trim()
  .transform(normalizeTrackingNumber)
  .refine((v) => v === "" || /^[A-Z0-9]{8,35}$/.test(v), "Use 8 to 35 letters and numbers.")
  .transform((v) => v || undefined)
  .optional();

const createShipmentSchema = z.object({
  customerId: optionalText(40),
  carrier: z.nativeEnum(Carrier),
  serviceLevel: z.string().trim().min(1, "Enter the service level.").max(60),
  trackingNumber,
  recipientName: z.string().trim().min(1, "Enter the recipient name.").max(100),
  destCity: z.string().trim().min(1, "Enter the destination city.").max(80),
  destRegion: optionalText(60),
  destPostalCode: optionalText(20),
  destCountry: z.string().refine((v) => COUNTRIES.some((c) => c.code === v), "Choose a country."),
  weightLb: z.coerce.number({ invalid_type_error: "Enter the weight." }).positive("Enter the weight.").max(LIMITS.maxWeightLb),
  // A blank fee means no charge.
  feeDollars: z
    .string()
    .trim()
    .transform((v) => v || "0")
    .pipe(dollarsToCents),
});

const updateShipmentSchema = z.object({
  id: z.string().min(1),
  status: z.nativeEnum(ShipmentStatus),
  trackingNumber,
});

const DUPLICATE_TRACKING = "That tracking number is already on another shipment.";

export async function createShipment(input: unknown): Promise<ActionResult<{ id: string }>> {
  const staff = await requireStaff();
  const parsed = createShipmentSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { feeDollars, customerId, ...shipment } = parsed.data;

  if (customerId) {
    const customer = await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true } });
    if (!customer) return fail("Please check the highlighted fields.", { customerId: "Choose a customer from the list." });
  }

  try {
    const created = await db.shipment.create({
      data: { ...shipment, customerId, feeCents: feeDollars, createdById: staff.id },
      select: { id: true },
    });
    revalidatePath("/admin/shipping");
    revalidatePath("/dashboard/shipments");
    return ok(created, "Shipment created.");
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Please check the highlighted fields.", { trackingNumber: DUPLICATE_TRACKING });
    throw error;
  }
}

export async function updateShipment(input: unknown): Promise<ActionResult> {
  await requireStaff();
  const parsed = updateShipmentSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, status, trackingNumber: tracking } = parsed.data;

  try {
    await db.shipment.update({ where: { id }, data: { status, ...(tracking ? { trackingNumber: tracking } : {}) } });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(DUPLICATE_TRACKING);
    if (isNotFound(error)) return fail("That shipment no longer exists.");
    throw error;
  }
  revalidatePath("/admin/shipping");
  revalidatePath("/dashboard/shipments");
  return ok(undefined, "Shipment updated.");
}
