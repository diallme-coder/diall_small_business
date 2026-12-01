"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { BUSINESS } from "@/lib/business";
import { fail, fromZodError, type ActionResult } from "@/lib/action-result";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { containsSsnLike } from "@/lib/sensitive-data";
import { nullableText } from "@/lib/validation";
import { logInput } from "@/lib/activity";
import { customerDisplayName } from "@/lib/customers";

const customerFields = {
  firstName: z.string().trim().min(1, "Enter a first name.").max(60, "Use 60 characters or fewer."),
  lastName: z.string().trim().min(1, "Enter a last name.").max(60, "Use 60 characters or fewer."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, "Use 200 characters or fewer.")
    .optional()
    .transform((v) => v || null)
    .pipe(z.string().email("Enter a valid email address.").nullable()),
  phone: nullableText(30).pipe(z.string().regex(/^[0-9+().\-\s]{7,30}$/, "Enter a valid phone number.").nullable()),
  whatsapp: z.string().optional().transform((v) => v === "on"),
  addressLine: nullableText(200),
  city: nullableText(80),
  state: nullableText(2).pipe(
    z.string().regex(/^[A-Za-z]{2}$/, "Use the 2-letter state code.").transform((v) => v.toUpperCase()).nullable(),
  ),
  zip: nullableText(10).pipe(z.string().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code.").nullable()),
  preferredLanguage: z.enum(BUSINESS.languages, { error: "Choose a language." }),
  notes: nullableText(1000).pipe(
    z.string().refine((v) => !containsSsnLike(v), "Remove anything that looks like a Social Security number.").nullable(),
  ),
};

const createSchema = z.object(customerFields);
const updateSchema = z.object({ id: z.string().min(1), ...customerFields });
const idSchema = z.object({ id: z.string().min(1) });

const DUPLICATE_EMAIL = fail("Please check the highlighted fields.", { email: "A customer with this email already exists." });

function revalidateCustomer(id: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
}

export async function createCustomer(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff();

  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fromZodError(parsed.error);

  let id: string;
  try {
    ({ id } = await db.customer.create({ data: parsed.data, select: { id: true } }));
  } catch (err) {
    if (isUniqueViolation(err)) return DUPLICATE_EMAIL;
    throw err;
  }
  await logInput(staff, "customers", "customer.created", `Added customer ${customerDisplayName(parsed.data)}`, { type: "customer", id });

  revalidateCustomer(id);
  redirect(`/admin/customers/${id}`);
}

export async function updateCustomer(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff();

  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, ...data } = parsed.data;
  const before = await db.customer.findUnique({ where: { id } });

  try {
    const { count } = await db.customer.updateMany({ where: { id, deletedAt: null }, data });
    if (count === 0) return fail("That customer no longer exists.");
  } catch (err) {
    if (isUniqueViolation(err)) return DUPLICATE_EMAIL;
    throw err;
  }
  // Field names only: the history shows what was edited, not the customer's details.
  const changed = before ? (Object.keys(data) as Array<keyof typeof data>).filter((k) => String(before[k] ?? "") !== String(data[k] ?? "")) : [];
  if (changed.length > 0) {
    await logInput(staff, "customers", "customer.updated", `Edited customer ${customerDisplayName(data)}: ${changed.join(", ")}`, { type: "customer", id }, { fields: changed });
  }

  revalidateCustomer(id);
  redirect(`/admin/customers/${id}`);
}

/** Soft delete. Admin only, and blocked while the customer still owes an open invoice. */
export async function deleteCustomer(formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();

  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Missing customer.");
  const { id } = parsed.data;

  const outcome = await db.$transaction(async (tx) => {
    const openInvoices = await tx.invoice.count({ where: { customerId: id, status: "OPEN" } });
    if (openInvoices > 0) return { openInvoices };

    const { count } = await tx.customer.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) return { missing: true as const };

    // A deleted customer's logins must not keep access to the record.
    await tx.user.updateMany({ where: { customerId: id }, data: { customerId: null } });
    return {};
  });

  if ("openInvoices" in outcome) {
    const n = outcome.openInvoices;
    return fail(`This customer has ${n} open invoice${n === 1 ? "" : "s"}. Void or collect them before deleting.`);
  }
  if ("missing" in outcome) return fail("That customer no longer exists.");
  await logInput(admin, "customers", "customer.deleted", "Deleted a customer record", { type: "customer", id });

  revalidateCustomer(id);
  redirect("/admin/customers");
}
