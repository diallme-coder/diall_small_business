import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { BUSINESS } from "./business";
import { getBusiness } from "./business-settings";
import { db } from "./db";
import { cleanValues, fieldsSchema, prefillValues, type FormField, type FormValues } from "./form-fields";

export const WORKPLACE_OFF = "The Workplace is turned off. An admin can turn it on in Business settings.";

/** The admin's on/off switch for the Workplace (Business settings → Staff tools). */
export async function workplaceOn(): Promise<boolean> {
  return (await getBusiness()).workplace;
}

/** Where blank templates and filled forms live in private storage. Each upload or save gets its own key. */
export const templateStorageKey = () => `forms/templates/${randomUUID()}.pdf`;
export const filledFormStorageKey = (formId: string, version: number) => `forms/filled/${formId}/v${version}-${randomUUID()}.pdf`;

/** A template's stored field list; anything unreadable counts as no fields. */
export function parseFields(raw: Prisma.JsonValue): FormField[] {
  const parsed = fieldsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** A saved form's values for the editor. Fields added to the template since it was saved start from their prefill. */
export function savedFormValues(fields: FormField[], saved: Prisma.JsonValue, prefill: FormValues): FormValues {
  const stored = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  return cleanValues(fields, { ...prefill, ...stored });
}

/** Turns user ids into the email to show; people who were removed show as "a former staff member". */
export async function staffEmailLookup(ids: Iterable<string>): Promise<(id: string) => string> {
  const users = await db.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, email: true } });
  const emails = new Map(users.map((u) => [u.id, u.email]));
  return (id) => emails.get(id) ?? "a former staff member";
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
