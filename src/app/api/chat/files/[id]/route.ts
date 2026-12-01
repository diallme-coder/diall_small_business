import { logOutput } from "@/lib/activity";
import { db } from "@/lib/db";
import { getCurrentUser, getStaffForApi } from "@/lib/auth";
import { openObject } from "@/lib/file-storage";
import { contentDispositionName } from "@/lib/file-names";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Streams a chat file to the chat's user or to staff. Files have no public link. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  const { id } = await params;
  const message = await db.chatMessage.findUnique({ where: { id }, include: { conversation: { select: { userId: true } } } });
  if (!message?.fileKey || message.fileStatus !== "READY") return jsonError(404, "File not found.");
  const allowed = message.conversation.userId === user.id || (await getStaffForApi()) !== null;
  if (!allowed) return jsonError(404, "File not found.");

  const stream = await openObject(message.fileKey);
  if (stream) await logOutput(user, "chat", "chat.file_downloaded", `Downloaded the chat file "${message.fileName}"`, { type: "chat", id: message.conversationId });
  if (!stream) return jsonError(404, "File not found.");
  return new Response(stream, {
    headers: {
      "Content-Type": message.fileType ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${contentDispositionName(message.fileName ?? "file")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
