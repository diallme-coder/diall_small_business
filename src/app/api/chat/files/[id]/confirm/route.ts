import { logInput } from "@/lib/activity";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { toMessageView } from "@/lib/chat";
import { deleteObject, headObject, readObjectPrefix } from "@/lib/file-storage";
import { jsonError, jsonResponse } from "@/lib/http";
import { isAllowedUploadType, matchesMagicBytes, type AllowedUploadType } from "@/lib/upload-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The sender confirms the upload finished; the file is checked, then shown in the chat. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  const { id } = await params;
  const message = await db.chatMessage.findUnique({ where: { id } });
  if (!message || message.senderUserId !== user.id || !message.fileKey) return jsonError(404, "File not found.");
  if (message.fileStatus === "READY") return jsonResponse({ message: toMessageView(message) });

  const object = await headObject(message.fileKey);
  if (!object) return jsonError(409, "The file has not finished uploading.");
  const prefix = await readObjectPrefix(message.fileKey);
  if (!prefix) return jsonError(502, "Could not check the file. Please try again.");
  const genuine =
    object.sizeBytes === message.fileSize && object.contentType === message.fileType && isAllowedUploadType(message.fileType ?? "") && matchesMagicBytes(message.fileType as AllowedUploadType, prefix);
  if (!genuine) {
    await deleteObject(message.fileKey).catch(() => undefined);
    await db.chatMessage.delete({ where: { id } });
    return jsonError(422, "That file does not match its type, so it was not sent.");
  }

  // Dated now, so clients polling since an earlier time still pick it up.
  const now = new Date();
  const ready = await db.chatMessage.update({ where: { id }, data: { fileStatus: "READY", createdAt: now } });
  await logInput(user, "chat", "chat.file_sent", `Sent the file "${message.fileName}" in a chat`, { type: "chat", id: message.conversationId });
  await db.chatConversation.update({
    where: { id: message.conversationId },
    data: message.sender === "USER" ? { lastUserMessageAt: now } : { lastStaffMessageAt: now },
  });
  return jsonResponse({ message: toMessageView(ready) });
}
