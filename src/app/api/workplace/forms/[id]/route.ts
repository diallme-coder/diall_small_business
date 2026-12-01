import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { WORKPLACE_OFF, workplaceOn } from "@/lib/workplace";
import { logOutput } from "@/lib/activity";
import { openObject } from "@/lib/file-storage";
import { contentDispositionName } from "@/lib/file-names";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff: a saved form as a PDF, the latest version or `?version=N`. `?download=1` saves it as a file. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await getStaffForApi();
  if (!staff) return jsonError(403, "Staff only.");
  if (!(await workplaceOn())) return jsonError(403, WORKPLACE_OFF);
  const { id } = await params;
  const url = new URL(request.url);
  const wanted = Number(url.searchParams.get("version")) || null;

  const form = await db.filledForm.findUnique({ where: { id }, select: { id: true, title: true, version: true, storageKey: true, customerId: true } });
  if (!form) return jsonError(404, "Form not found.");
  const version = wanted && wanted !== form.version ? await db.filledFormVersion.findUnique({ where: { filledFormId_version: { filledFormId: id, version: wanted } } }) : null;
  if (wanted && wanted !== form.version && !version) return jsonError(404, "That version does not exist.");
  const key = version?.storageKey ?? form.storageKey;
  const number = version?.version ?? form.version;

  const stream = await openObject(key);
  if (!stream) return jsonError(404, "Form not found.");
  const download = url.searchParams.get("download") === "1";
  await logOutput(staff, "workplace", "form.downloaded", `${download ? "Downloaded" : "Opened"} the form "${form.title}" (version ${number})`, { type: "form", id });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${contentDispositionName(`${form.title} v${number}.pdf`)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
