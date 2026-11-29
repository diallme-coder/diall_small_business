"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { logInput } from "@/lib/activity";
import { deleteObject, putObject, readObjectBytes } from "@/lib/file-storage";
import { cleanValues, fieldsSchema, PREFILL_SOURCE_KEYS, type FormField, type PrefillSource } from "@/lib/form-fields";
import { fillPdf, PdfFormError } from "@/lib/pdf-forms";
import { customerDisplayName } from "@/lib/customers";
import { WORKPLACE_OFF, workplaceOn } from "@/lib/workplace";

function templateFields(raw: Prisma.JsonValue): FormField[] {
  const parsed = fieldsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

function revalidateWorkplace(formId?: string) {
  revalidatePath("/admin/workplace");
  if (formId) revalidatePath(`/admin/workplace/forms/${formId}`);
}

// ─── Saving a filled form (staff) ──────────────────────────────────────────

const saveSchema = z.object({
  /** Missing for a new form; set when updating a saved one. */
  formId: z.string().max(40).optional(),
  /** The version the editor started from, so two people saving at once cannot overwrite each other. */
  expectedVersion: z.number().int().min(1).optional(),
  templateId: z.string().min(1).max(40),
  customerId: z.string().max(40).optional(),
  title: z.string().trim().min(1, "Give this form a title.").max(160),
  values: z.record(z.string(), z.union([z.string(), z.boolean()])),
});

/** Fills the template PDF with the values and saves it: a new form, or a new version of a saved one. */
export async function saveFilledForm(input: unknown): Promise<ActionResult<{ id: string; version: number }>> {
  const staff = await requirePermission("workplace.use");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { formId, expectedVersion, templateId, title } = parsed.data;

  const existing = formId ? await db.filledForm.findUnique({ where: { id: formId }, select: { id: true, templateId: true, version: true, customerId: true } }) : null;
  if (formId && !existing) return fail("This form no longer exists.");
  if (existing && expectedVersion && existing.version !== expectedVersion) {
    return fail(`Someone saved version ${existing.version} of this form while you were editing. Reload the page to see it, then make your changes again.`);
  }

  const template = await db.formTemplate.findUnique({ where: { id: existing?.templateId ?? templateId } });
  if (!template || template.status !== "READY") return fail("This form template is not available.");
  if (!existing && template.archived) return fail("This form template has been archived. Choose another one.");

  const customerId = existing ? existing.customerId : parsed.data.customerId || null;
  const customer = customerId ? await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true, firstName: true, lastName: true } }) : null;
  if (customerId && !customer && !existing) return fail("That customer no longer exists.");

  const fields = templateFields(template.fields);
  const values = cleanValues(fields, parsed.data.values);
  const blank = await readObjectBytes(template.storageKey);
  if (!blank) return fail("Could not open the blank form. Please try again.");

  let filled: Uint8Array;
  try {
    filled = await fillPdf(blank, fields, values);
  } catch (error) {
    return fail(error instanceof PdfFormError ? error.message : "Could not fill in this PDF.");
  }

  const id = existing?.id ?? randomUUID().replace(/-/g, "").slice(0, 25);
  const version = (existing?.version ?? 0) + 1;
  const storageKey = `forms/filled/${id}/v${version}-${randomUUID()}.pdf`;
  await putObject(storageKey, filled, "application/pdf");

  const jsonValues = values as Prisma.InputJsonObject;
  try {
    await db.$transaction(async (tx) => {
      if (existing) {
        // Only the save that moves the version forward wins; a parallel one is refused below.
        const { count } = await tx.filledForm.updateMany({
          where: { id: existing.id, version: existing.version },
          data: { title, values: jsonValues, version, storageKey, updatedById: staff.id },
        });
        if (count === 0) throw new VersionConflict();
      } else {
        await tx.filledForm.create({
          data: { id, templateId: template.id, customerId: customer?.id ?? null, title, values: jsonValues, version, storageKey, createdById: staff.id, updatedById: staff.id },
        });
      }
      await tx.filledFormVersion.create({ data: { filledFormId: id, version, storageKey, values: jsonValues, savedById: staff.id } });
    });
  } catch (error) {
    await deleteObject(storageKey).catch(() => undefined);
    if (error instanceof VersionConflict) return fail("Someone saved this form at the same moment. Reload the page and try again.");
    throw error;
  }

  const filledCount = Object.values(values).filter((v) => v !== "" && v !== false).length;
  await logInput(
    staff,
    "workplace",
    existing ? "form.updated" : "form.created",
    existing
      ? `Updated the form "${title}" and saved version ${version}`
      : `Filled out "${template.name}" as "${title}"${customer ? ` for ${customerDisplayName(customer)}` : ""}`,
    { type: "form", id },
    { fieldsFilled: filledCount },
  );
  revalidateWorkplace(id);
  return ok({ id, version }, existing ? `Saved version ${version}.` : "Form saved.");
}

class VersionConflict extends Error {}

/** Admins: deletes a saved form and every version's PDF. */
export async function deleteFilledForm(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("workplace.templates");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = z.object({ id: z.string().min(1) }).safeParse(input);
  if (!parsed.success) return fail("Form not found.");
  const form = await db.filledForm.findUnique({ where: { id: parsed.data.id }, include: { versions: { select: { storageKey: true } } } });
  if (!form) return fail("This form no longer exists.");
  await db.filledForm.delete({ where: { id: form.id } });
  for (const v of form.versions) await deleteObject(v.storageKey).catch(() => undefined);
  await logInput(admin, "workplace", "form.deleted", `Deleted the saved form "${form.title}" and its ${form.versions.length} versions`);
  revalidateWorkplace();
  return ok(undefined, "Form deleted.");
}

// ─── Templates (admins) ────────────────────────────────────────────────────

const fieldSettingsSchema = z.object({
  name: z.string().min(1).max(300),
  label: z.string().trim().min(1, "Every field needs a label.").max(120),
  source: z.string().refine((s): s is PrefillSource => (PREFILL_SOURCE_KEYS as string[]).includes(s), "Choose where the value comes from."),
  defaultValue: z.string().max(500),
  hidden: z.boolean(),
});

const templateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Give the form a name.").max(120),
  description: z.string().trim().max(500),
  fields: z.array(fieldSettingsSchema).max(500),
});

/** Admins: renames the template and sets each field's label, prefill source, default answer and visibility. */
export async function updateTemplate(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("workplace.templates");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const template = await db.formTemplate.findUnique({ where: { id: parsed.data.id } });
  if (!template || template.status !== "READY") return fail("Template not found.");

  // Only settings change: the field list itself always comes from the PDF.
  const settings = new Map(parsed.data.fields.map((f) => [f.name, f]));
  const fields = templateFields(template.fields).map((f) => {
    const s = settings.get(f.name);
    if (!s) return f;
    const defaultValue = f.kind === "dropdown" || f.kind === "radio" ? (f.options.includes(s.defaultValue) ? s.defaultValue : "") : s.defaultValue.slice(0, f.maxLength ?? 500);
    return { ...f, label: s.label, source: s.source as PrefillSource, defaultValue, hidden: s.hidden };
  });

  await db.formTemplate.update({
    where: { id: template.id },
    data: { name: parsed.data.name, description: parsed.data.description || null, fields: fields as unknown as Prisma.InputJsonArray },
  });
  await logInput(admin, "workplace", "template.updated", `Updated the form template "${parsed.data.name}"`, { type: "template", id: template.id });
  revalidatePath(`/admin/workplace/templates/${template.id}`);
  revalidateWorkplace();
  return ok(undefined, "Template saved.");
}

/** Admins: hides a template from staff (saved forms stay), or brings it back. */
export async function setTemplateArchived(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("workplace.templates");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = z.object({ id: z.string().min(1), archived: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("Template not found.");
  const template = await db.formTemplate.update({ where: { id: parsed.data.id }, data: { archived: parsed.data.archived }, select: { name: true } }).catch(() => null);
  if (!template) return fail("Template not found.");
  await logInput(admin, "workplace", parsed.data.archived ? "template.archived" : "template.restored", `${parsed.data.archived ? "Archived" : "Restored"} the form template "${template.name}"`, { type: "template", id: parsed.data.id });
  revalidatePath(`/admin/workplace/templates/${parsed.data.id}`);
  revalidateWorkplace();
  return ok(undefined, parsed.data.archived ? "Template archived. Staff no longer see it." : "Template restored.");
}
