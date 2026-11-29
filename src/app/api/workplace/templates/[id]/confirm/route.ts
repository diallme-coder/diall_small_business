import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { WORKPLACE_OFF, workplaceOn } from "@/lib/workplace";
import { logInput } from "@/lib/activity";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { deleteObject, headObject, putObject, readObjectBytes } from "@/lib/file-storage";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { can } from "@/lib/permissions";
import { PdfFormError, readFormFields, unlockPdf } from "@/lib/pdf-forms";
import { matchesMagicBytes } from "@/lib/upload-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The password is used once to unlock the PDF and is never stored or logged.
const bodySchema = z.object({ password: z.string().max(200).optional() }).nullable();

/** Admins: checks the uploaded PDF, unlocks it if locked, reads its fillable fields and makes the template ready. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getStaffForApi();
  if (!admin || !can(admin.role, "workplace.templates")) return jsonError(403, "Only admins can add form templates.");
  if (!(await workplaceOn())) return jsonError(403, WORKPLACE_OFF);
  const { id } = await params;
  const parsedBody = bodySchema.safeParse(await readJsonBody(request));
  const password = parsedBody.success ? (parsedBody.data?.password ?? "") : "";
  const template = await db.formTemplate.findUnique({ where: { id } });
  if (!template) return jsonError(404, "Template not found.");
  if (template.status === "READY") return jsonResponse({ templateId: id, fields: (template.fields as unknown[]).length });

  const discard = async (message: string) => {
    await deleteObject(template.storageKey).catch(() => undefined);
    await db.formTemplate.delete({ where: { id } }).catch(() => undefined);
    return jsonError(422, message);
  };

  const object = await headObject(template.storageKey);
  if (!object) return jsonError(409, "The file has not finished uploading.");
  if (object.sizeBytes !== template.sizeBytes) return discard("The upload did not match the file you chose, so it was discarded.");
  const bytes = await readObjectBytes(template.storageKey);
  if (!bytes) return jsonError(502, "Could not read the uploaded file. Please try again.");
  if (!matchesMagicBytes("application/pdf", bytes.subarray(0, 8))) return discard("That file is not a PDF.");

  let unlocked: Awaited<ReturnType<typeof unlockPdf>>;
  let read;
  try {
    unlocked = await unlockPdf(bytes, password);
    read = await readFormFields(unlocked.bytes);
  } catch (error) {
    return discard(error instanceof PdfFormError ? error.message : "This PDF could not be read.");
  }
  if (read.fields.length === 0) {
    return discard("This PDF has no fillable fields, so there is nothing to fill in. Use the fillable version of the form (most IRS and state forms have one).");
  }

  // A locked PDF is kept as its unlocked copy, so filling it never needs the password again.
  let storage = { storageKey: template.storageKey, sizeBytes: template.sizeBytes };
  if (unlocked.wasLocked) {
    const storageKey = `forms/templates/${randomUUID()}.pdf`;
    await putObject(storageKey, unlocked.bytes, "application/pdf");
    await deleteObject(template.storageKey).catch(() => undefined);
    storage = { storageKey, sizeBytes: unlocked.bytes.length };
  }

  await db.formTemplate.update({
    where: { id },
    data: { status: "READY", fields: read.fields as unknown as Prisma.InputJsonArray, pageCount: read.pageCount, ...storage },
  });
  const lockNote = unlocked.wasLocked ? ", unlocked" : "";
  await logInput(admin, "workplace", "template.added", `Added the form template "${template.name}" (${read.fields.length} fields, ${read.pageCount} pages${lockNote})`, { type: "template", id });
  return jsonResponse({ templateId: id, fields: read.fields.length, unlocked: unlocked.wasLocked });
}
