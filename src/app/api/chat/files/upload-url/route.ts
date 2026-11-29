import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, getStaffForApi, isStaff } from "@/lib/auth";
import { uploadsAllowed } from "@/lib/chat-rules";
import { findOpenConversation } from "@/lib/chat";
import { presignUpload } from "@/lib/file-storage";
import { sanitizeFileName } from "@/lib/file-names";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { ALLOWED_UPLOAD_TYPES, ACCEPTED_FILES_TEXT, MAX_UPLOAD_BYTES, isAllowedUploadType } from "@/lib/upload-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  fileName: z.string().max(200).transform(sanitizeFileName).refine((n) => n.length > 0, "File name is required."),
  contentType: z.string().refine(isAllowedUploadType, `Only ${ACCEPTED_FILES_TEXT}.`),
  sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES, `Only ${ACCEPTED_FILES_TEXT}.`),
  // Staff name the chat; users always send to their own open chat.
  conversationId: z.string().max(40).optional(),
});

/** Starts a file upload in a chat. Users may only send files while staff allow it for their chat. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  if (await recordHitAndCheckLimit(`chat-file:${user.id}`, 20, 10 * 60 * 1000)) return jsonError(429, "Too many files. Please wait a few minutes.");

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const body = parsed.data;

  let conversationId: string;
  let sender: "USER" | "STAFF";
  if (body.conversationId && isStaff(user)) {
    if (!(await getStaffForApi())) return jsonError(403, "Turn on two-step sign-in to use the staff chat.");
    const conversation = await db.chatConversation.findUnique({ where: { id: body.conversationId }, select: { id: true, status: true } });
    if (!conversation || conversation.status !== "OPEN") return jsonError(404, "That chat is closed.");
    conversationId = conversation.id;
    sender = "STAFF";
  } else {
    const conversation = await findOpenConversation(user.id);
    if (!conversation || !uploadsAllowed(conversation.uploadsAllowedUntil)) {
      return jsonError(403, "Sending files is not turned on for this chat. Ask us in the chat and a team member can allow it.");
    }
    conversationId = conversation.id;
    sender = "USER";
  }

  const contentType = body.contentType as keyof typeof ALLOWED_UPLOAD_TYPES;
  const fileKey = `chat/${conversationId}/${randomUUID()}.${ALLOWED_UPLOAD_TYPES[contentType]}`;
  const message = await db.chatMessage.create({
    data: { conversationId, sender, senderUserId: user.id, fileKey, fileName: body.fileName, fileType: contentType, fileSize: body.sizeBytes, fileStatus: "UPLOADING" },
    select: { id: true },
  });
  const uploadUrl = await presignUpload(fileKey, contentType, body.sizeBytes);
  return jsonResponse({ messageId: message.id, uploadUrl });
}
