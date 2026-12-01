import { z } from "zod";
import { logInput } from "@/lib/activity";
import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { addSystemMessage, sinceCursor, toMessageView, VISIBLE_MESSAGE } from "@/lib/chat";
import { chatMessageProblem, MAX_CHAT_MESSAGE, UPLOAD_WINDOW_MINUTES, UPLOAD_WINDOWS } from "@/lib/chat-rules";
import { customerDisplayName } from "@/lib/customers";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";

export const runtime = "nodejs";

/** How staff are introduced to customers: their first name from their own customer record, if any. */
async function staffIntro(userId: string): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { customer: { select: { firstName: true } } } });
  const first = user?.customer?.firstName?.trim();
  return first ? `${first} from our team` : "A member of our team";
}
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
      mode: conversation.mode,
      joinedByMe: conversation.joinedById === staff.id,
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
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("handBack") }),
  z.object({ action: z.literal("reopen") }),
]);

/** Staff reply, allow or stop file uploads, close or reopen the chat. Each change is noted in the chat. */
export async function POST(request: Request, { params }: Params) {
  const staff = await getStaffForApi();
  if (!staff) return jsonError(403, "Staff only.");
  const { id } = await params;
  const parsed = actionSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const conversation = await db.chatConversation.findUnique({ where: { id }, select: { id: true, status: true, mode: true, user: { select: { email: true } } } });
  if (!conversation) return jsonError(404, "Chat not found.");
  const input = parsed.data;
  const now = new Date();

  if (input.action === "reopen") {
    if (conversation.status === "OPEN") return jsonResponse({ ok: true });
    // A user has at most one open chat; reopening an older one is refused while a newer one is open.
    const user = await db.chatConversation.findUnique({ where: { id }, select: { userId: true } });
    const other = user && (await db.chatConversation.findFirst({ where: { userId: user.userId, status: "OPEN" }, select: { id: true } }));
    if (other) return jsonError(409, "This person already has an open chat. Continue there.");
    await db.chatConversation.update({ where: { id }, data: { status: "OPEN", closedAt: null, mode: "STAFF", joinedById: staff.id, joinedAt: now } });
    await addSystemMessage(id, `This chat was reopened. ${await staffIntro(staff.id)} is here.`);
    await logInput(staff, "chat", "chat.reopened", `Reopened the chat with ${conversation.user.email}`, { type: "chat", id });
    return jsonResponse({ ok: true });
  }
  if (conversation.status !== "OPEN") return jsonError(409, "This chat is closed. Reopen it first.");

  switch (input.action) {
    case "join": {
      if (conversation.mode === "STAFF") return jsonResponse({ ok: true });
      // Only one staff member joins: the update applies only if nobody joined in the meantime.
      const { count } = await db.chatConversation.updateMany({ where: { id, mode: { not: "STAFF" } }, data: { mode: "STAFF", joinedById: staff.id, joinedAt: now } });
      if (count === 0) return jsonError(409, "Another team member just joined this chat.");
      await addSystemMessage(id, `${await staffIntro(staff.id)} joined the chat.`);
      await logInput(staff, "chat", "chat.joined", `Joined the chat with ${conversation.user.email}`, { type: "chat", id });
      return jsonResponse({ ok: true });
    }
    case "handBack":
      await db.chatConversation.update({ where: { id }, data: { mode: "BOT", joinedById: null, joinedAt: null, handoffRequestedAt: null } });
      await addSystemMessage(id, "Our team member left the chat. The assistant is back; tap “Talk to a person” any time to get a team member again.");
      await logInput(staff, "chat", "chat.handed_back", `Handed the chat with ${conversation.user.email} back to the assistant`, { type: "chat", id });
      return jsonResponse({ ok: true });
    case "message": {
      if (conversation.mode !== "STAFF") return jsonError(409, "Join the chat first.");
      const problem = chatMessageProblem(input.body);
      if (problem) return jsonError(422, problem.replace("Ask us to allow file uploads and send the document instead.", "Use a secure file instead."));
      const message = await db.chatMessage.create({ data: { conversationId: id, sender: "STAFF", senderUserId: staff.id, body: input.body.trim(), createdAt: now } });
      await db.chatConversation.update({ where: { id }, data: { lastStaffMessageAt: now, staffReadAt: now } });
      await logInput(staff, "chat", "chat.reply", `Replied in the chat with ${conversation.user.email}`, { type: "chat", id });
      return jsonResponse({ message: toMessageView(message) });
    }
    case "allowUploads": {
      const label = UPLOAD_WINDOWS.find((w) => w.minutes === input.minutes)!.label;
      await db.chatConversation.update({ where: { id }, data: { uploadsAllowedUntil: new Date(now.getTime() + input.minutes * 60_000), uploadsAllowedById: staff.id } });
      await addSystemMessage(id, `You can now send files in this chat for ${label} (PDF, JPG or PNG, up to 15 MB). Use the paperclip button.`);
      await logInput(staff, "chat", "chat.files_allowed", `Allowed ${conversation.user.email} to send files for ${label}`, { type: "chat", id });
      return jsonResponse({ ok: true });
    }
    case "stopUploads":
      await db.chatConversation.update({ where: { id }, data: { uploadsAllowedUntil: null, uploadsAllowedById: null } });
      await addSystemMessage(id, "Sending files is turned off for this chat.");
      await logInput(staff, "chat", "chat.files_stopped", `Turned off file sending for ${conversation.user.email}`, { type: "chat", id });
      return jsonResponse({ ok: true });
    case "close":
      await db.chatConversation.update({ where: { id }, data: { status: "CLOSED", closedAt: now, uploadsAllowedUntil: null } });
      await addSystemMessage(id, "This chat was closed by our team. Send a new message any time to start another one.");
      await logInput(staff, "chat", "chat.closed", `Closed the chat with ${conversation.user.email}`, { type: "chat", id });
      return jsonResponse({ ok: true });
  }
}
