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
import { cleanValues, PREFILL_SOURCE_KEYS, type PrefillSource } from "@/lib/form-fields";
import { fillPdf, PdfFormError, readFormFields } from "@/lib/pdf-forms";
import { customerDisplayName } from "@/lib/customers";
import { filledFormStorageKey, parseFields, WORKPLACE_OFF, workplaceOn } from "@/lib/workplace";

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
type SaveInput = z.output<typeof saveSchema>;

type SaveTarget = {
  /** The saved form being updated, or null for a new one. */
  existing: { id: string; templateId: string; version: number; customerId: string | null } | null;
  template: { id: string; name: string; storageKey: string; fields: Prisma.JsonValue };
  customer: { id: string; firstName: string; lastName: string } | null;
};

/** The form, template and customer a save is for, or the reason it cannot go ahead. */
async function findSaveTarget(input: SaveInput): Promise<SaveTarget | string> {
  const { formId, expectedVersion, templateId } = input;
  const existing = formId ? await db.filledForm.findUnique({ where: { id: formId }, select: { id: true, templateId: true, version: true, customerId: true } }) : null;
  if (formId && !existing) return "This form no longer exists.";
  if (existing && expectedVersion && existing.version !== expectedVersion) {
    return `Someone saved version ${existing.version} of this form while you were editing. Reload the page to see it, then make your changes again.`;
  }

  const template = await db.formTemplate.findUnique({ where: { id: existing?.templateId ?? templateId } });
  if (!template || template.status !== "READY") return "This form template is not available.";
  if (!existing && template.archived) return "This form template has been archived. Choose another one.";

  // An update keeps the form's customer; a new form takes the one chosen.
  const customerId = existing ? existing.customerId : input.customerId || null;
  const customer = customerId ? await db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true, firstName: true, lastName: true } }) : null;
  if (customerId && !customer && !existing) return "That customer no longer exists.";
  return { existing, template, customer };
}

class VersionConflict extends Error {}

/** Records the new version (and creates the form if it is new). Throws VersionConflict when another save won. */
async function recordVersion(target: SaveTarget, row: { id: string; version: number; storageKey: string; title: string; values: Prisma.InputJsonObject; staffId: string }) {
  const { existing, template, customer } = target;
  await db.$transaction(async (tx) => {
    if (existing) {
      // Only the save that moves the version forward wins.
      const { count } = await tx.filledForm.updateMany({
        where: { id: existing.id, version: existing.version },
        data: { title: row.title, values: row.values, version: row.version, storageKey: row.storageKey, updatedById: row.staffId },
      });
      if (count === 0) throw new VersionConflict();
    } else {
      await tx.filledForm.create({
        data: {
          id: row.id,
          templateId: template.id,
          customerId: customer?.id ?? null,
          title: row.title,
          values: row.values,
          version: row.version,
          storageKey: row.storageKey,
          createdById: row.staffId,
          updatedById: row.staffId,
        },
      });
    }
    await tx.filledFormVersion.create({ data: { filledFormId: row.id, version: row.version, storageKey: row.storageKey, values: row.values, savedById: row.staffId } });
  });
}

/** Fills the template PDF with the values and saves it: a new form, or a new version of a saved one. */
export async function saveFilledForm(input: unknown): Promise<ActionResult<{ id: string; version: number }>> {
  const staff = await requirePermission("workplace.use");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const target = await findSaveTarget(parsed.data);
  if (typeof target === "string") return fail(target);
  const { existing, template, customer } = target;
  const { title } = parsed.data;

  // Fill a fresh copy of the blank template, so every version is built the same way.
  const fields = parseFields(template.fields);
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
  const storageKey = filledFormStorageKey(id, version);
  await putObject(storageKey, filled, "application/pdf");
  try {
    await recordVersion(target, { id, version, storageKey, title, values: values as Prisma.InputJsonObject, staffId: staff.id });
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
  const fields = parseFields(template.fields).map((f) => {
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

/**
 * Admins: deletes a template and its blank PDF. Refused while saved forms use it, so no saved form
 * loses its template; archive the template instead.
 */
export async function deleteTemplate(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("workplace.templates");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = z.object({ id: z.string().min(1) }).safeParse(input);
  if (!parsed.success) return fail("Template not found.");
  const template = await db.formTemplate.findUnique({ where: { id: parsed.data.id }, select: { name: true, storageKey: true, _count: { select: { filledForms: true } } } });
  if (!template) return fail("This template no longer exists.");
  if (template._count.filledForms > 0) return fail("Saved forms use this template, so it cannot be deleted. Archive it instead; staff will no longer see it.");
  await db.formTemplate.delete({ where: { id: parsed.data.id } });
  await deleteObject(template.storageKey).catch(() => undefined);
  await logInput(admin, "workplace", "template.deleted", `Deleted the form template "${template.name}"`, { type: "template", id: parsed.data.id });
  revalidateWorkplace();
  return ok(undefined, "Template deleted.");
}

/**
 * Admins: reads the template's PDF again and replaces its field settings with fresh first guesses
 * (labels, prefill sources, hidden barcodes). For templates added before the guesses improved.
 */
export async function redetectTemplateFields(input: unknown): Promise<ActionResult<{ fields: number }>> {
  const admin = await requirePermission("workplace.templates");
  if (!(await workplaceOn())) return fail(WORKPLACE_OFF);
  const parsed = z.object({ id: z.string().min(1) }).safeParse(input);
  if (!parsed.success) return fail("Template not found.");
  const template = await db.formTemplate.findUnique({ where: { id: parsed.data.id } });
  if (!template || template.status !== "READY") return fail("Template not found.");
  const bytes = await readObjectBytes(template.storageKey);
  if (!bytes) return fail("Could not open the template's PDF. Please try again.");
  let read;
  try {
    read = await readFormFields(bytes);
  } catch (error) {
    return fail(error instanceof PdfFormError ? error.message : "This PDF could not be read.");
  }
  await db.formTemplate.update({ where: { id: template.id }, data: { fields: read.fields as unknown as Prisma.InputJsonArray, pageCount: read.pageCount } });
  await logInput(admin, "workplace", "template.updated", `Detected the fields of the form template "${template.name}" again (${read.fields.length} fields)`, { type: "template", id: template.id });
  revalidatePath(`/admin/workplace/templates/${template.id}`);
  revalidateWorkplace();
  return ok({ fields: read.fields.length }, `Fields detected again: ${read.fields.length} found. Check the labels and prefills below.`);
}
