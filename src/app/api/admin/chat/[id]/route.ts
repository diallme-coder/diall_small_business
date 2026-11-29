import { z } from "zod";
import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { addSystemMessage, sinceCursor, toMessageView, VISIBLE_MESSAGE } from "@/lib/chat";
import { chatMessageProblem, MAX_CHAT_MESSAGE, UPLOAD_WINDOW_MINUTES, UPLOAD_WINDOWS } from "@/lib/chat-rules";
import { customerDisplayName } from "@/lib/customers";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** One chat for staff: details and messages since `after`. Opening it marks the user's messages read. */
export async function GET(request: Request, { params }: Params) {
  const staff = await getStaffForApi();
  if (!staff) return jsonError(403, "Staff only.");
  const { id } = await params;
  const conversation = await db.chatConversation.findUnique({
    where: { id },
    include: { user: { select: { email: true, customer: { select: { id: true, firstName: true, lastName: true, phone: true } } } } },
  });
  if (!conversation) return jsonError(404, "Chat not found.");

  const messages = await db.chatMessage.findMany({
    where: { conversationId: id, ...VISIBLE_MESSAGE, ...sinceCursor(new URL(request.url).searchParams.get("after")) },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  if (conversation.lastUserMessageAt && (!conversation.staffReadAt || conversation.lastUserMessageAt > conversation.staffReadAt)) {
    await db.chatConversation.update({ where: { id }, data: { staffReadAt: new Date() } });
  }
  const customer = conversation.user.customer;
  return jsonResponse({
    conversation: {
      id,
      status: conversation.status,
      uploadsAllowedUntil: conversation.uploadsAllowedUntil?.toISOString() ?? null,
      email: conversation.user.email,
      name: customer ? customerDisplayName(customer) : conversation.user.email,
      phone: customer?.phone ?? null,
      customerId: customer?.id ?? null,
    },
    messages: messages.map(toMessageView),
  });
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("message"), body: z.string().max(MAX_CHAT_MESSAGE * 2) }),
  z.object({ action: z.literal("allowUploads"), minutes: z.number().refine((m) => UPLOAD_WINDOW_MINUTES.includes(m), "Choose how long.") }),
  z.object({ action: z.literal("stopUploads") }),
  z.object({ action: z.literal("close") }),
  z.object({ action: z.literal("reopen") }),
]);

/** Staff reply, allow or stop file uploads, close or reopen the chat. Each change is noted in the chat. */
export async function POST(request: Request, { params }: Params) {
  const staff = await getStaffForApi();
  if (!staff) return jsonError(403, "Staff only.");
  const { id } = await params;
  const parsed = actionSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const conversation = await db.chatConversation.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!conversation) return jsonError(404, "Chat not found.");
  const input = parsed.data;
  const now = new Date();

  if (input.action === "reopen") {
    if (conversation.status === "OPEN") return jsonResponse({ ok: true });
    // A user has at most one open chat; reopening an older one is refused while a newer one is open.
    const user = await db.chatConversation.findUnique({ where: { id }, select: { userId: true } });
    const other = user && (await db.chatConversation.findFirst({ where: { userId: user.userId, status: "OPEN" }, select: { id: true } }));
    if (other) return jsonError(409, "This person already has an open chat. Continue there.");
    await db.chatConversation.update({ where: { id }, data: { status: "OPEN", closedAt: null } });
    await addSystemMessage(id, "This chat was reopened.");
    return jsonResponse({ ok: true });
  }
  if (conversation.status !== "OPEN") return jsonError(409, "This chat is closed. Reopen it first.");

  switch (input.action) {
    case "message": {
      const problem = chatMessageProblem(input.body);
      if (problem) return jsonError(422, problem.replace("Ask us to allow file uploads and send the document instead.", "Use a secure file instead."));
      const message = await db.chatMessage.create({ data: { conversationId: id, sender: "STAFF", senderUserId: staff.id, body: input.body.trim(), createdAt: now } });
      await db.chatConversation.update({ where: { id }, data: { lastStaffMessageAt: now, staffReadAt: now } });
      return jsonResponse({ message: toMessageView(message) });
    }
    case "allowUploads": {
      const label = UPLOAD_WINDOWS.find((w) => w.minutes === input.minutes)!.label;
      await db.chatConversation.update({ where: { id }, data: { uploadsAllowedUntil: new Date(now.getTime() + input.minutes * 60_000), uploadsAllowedById: staff.id } });
      await addSystemMessage(id, `You can now send files in this chat for ${label} (PDF, JPG or PNG, up to 15 MB). Use the paperclip button.`);
      return jsonResponse({ ok: true });
    }
    case "stopUploads":
      await db.chatConversation.update({ where: { id }, data: { uploadsAllowedUntil: null, uploadsAllowedById: null } });
      await addSystemMessage(id, "Sending files is turned off for this chat.");
      return jsonResponse({ ok: true });
    case "close":
      await db.chatConversation.update({ where: { id }, data: { status: "CLOSED", closedAt: now, uploadsAllowedUntil: null } });
      await addSystemMessage(id, "This chat was closed by our team. Send a new message any time to start another one.");
      return jsonResponse({ ok: true });
  }
}
