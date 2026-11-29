import "server-only";
import type { Prisma } from "@prisma/client";
import { BUSINESS } from "./business";
import { getBusiness } from "./business-settings";
import { db } from "./db";
import { fieldsSchema, prefillValues, type FormField, type FormValues } from "./form-fields";

export const WORKPLACE_OFF = "The Workplace is turned off. An admin can turn it on in Business settings.";

/** The admin's on/off switch for the Workplace (Business settings → Staff tools). */
export async function workplaceOn(): Promise<boolean> {
  return (await getBusiness()).workplace;
}

export function parseFields(raw: Prisma.JsonValue): FormField[] {
  const parsed = fieldsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** Values the prefill sources and default answers give right now, for one customer (or none). */
export async function currentPrefill(fields: FormField[], customerId: string | null, staffEmail: string): Promise<FormValues> {
  const [business, customer] = await Promise.all([
    getBusiness(),
    customerId
      ? db.customer.findFirst({
          where: { id: customerId, deletedAt: null },
          select: { firstName: true, lastName: true, email: true, phone: true, addressLine: true, city: true, state: true, zip: true },
        })
      : null,
  ]);
  return prefillValues(fields, {
    customer,
    business: { name: business.name, phone: business.phone, email: business.email, fullAddress: business.fullAddress },
    staffEmail,
    today: new Date(),
    timeZone: BUSINESS.timeZone,
  });
}
