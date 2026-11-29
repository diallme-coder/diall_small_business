import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { WORKPLACE_OFF, workplaceOn } from "@/lib/workplace";
import { presignUpload } from "@/lib/file-storage";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { can } from "@/lib/permissions";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  name: z.string().trim().min(1, "Give the form a name.").max(120),
  description: z.string().trim().max(500).optional(),
  contentType: z.literal("application/pdf", { error: "Only PDF files can be form templates." }),
  sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES, "PDFs can be up to 15 MB."),
});

/** Admins: starts uploading a fillable PDF as a Workplace form template. */
export async function POST(request: Request) {
  const admin = await getStaffForApi();
  if (!admin || !can(admin.role, "workplace.templates")) return jsonError(403, "Only admins can add form templates.");
  if (!(await workplaceOn())) return jsonError(403, WORKPLACE_OFF);
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const body = parsed.data;

  const storageKey = `forms/templates/${randomUUID()}.pdf`;
  const template = await db.formTemplate.create({
    data: { name: body.name, description: body.description || null, storageKey, sizeBytes: body.sizeBytes, fields: [], createdById: admin.id },
    select: { id: true },
  });
  const uploadUrl = await presignUpload(storageKey, "application/pdf", body.sizeBytes);
  return jsonResponse({ templateId: template.id, uploadUrl });
}
