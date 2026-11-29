import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getBusiness } from "@/lib/business-settings";
import { hoursSummary } from "@/components/site/hours";
import { findOpenConversation, toMessageView } from "@/lib/chat";
import { chatMessageProblem, MAX_CHAT_MESSAGE } from "@/lib/chat-rules";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ body: z.string().max(MAX_CHAT_MESSAGE * 2) });

/** A user's message. The first one opens a new chat with a short automatic welcome. */
export async function POST(request: Request) {
  const business = await getBusiness();
  if (!business.services.liveChat) return jsonError(403, "Live chat is turned off right now. Please call us.");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in to chat with us.");
  if (await recordHitAndCheckLimit(`chat:${user.id}`, 20, 60 * 1000)) return jsonError(429, "You are sending messages very fast. Please wait a moment.");

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, "Type a message.");
  const problem = chatMessageProblem(parsed.data.body);
  if (problem) return jsonError(422, problem);

  const now = new Date();
  let conversation = await findOpenConversation(user.id);
  const isNew = !conversation;
  if (!conversation) conversation = await db.chatConversation.create({ data: { userId: user.id } });

  const message = await db.chatMessage.create({ data: { conversationId: conversation.id, sender: "USER", senderUserId: user.id, body: parsed.data.body.trim(), createdAt: now } });
  await db.chatConversation.update({ where: { id: conversation.id }, data: { lastUserMessageAt: now } });
  if (isNew) {
    await db.chatMessage.create({
      data: {
        conversationId: conversation.id,
        sender: "SYSTEM",
        body: `Thanks for your message! A member of our team will reply here. Office hours: ${hoursSummary(business.hours)}. You can close this window; your messages are saved.`,
        createdAt: new Date(now.getTime() + 1),
      },
    });
  }
  return jsonResponse({ message: toMessageView(message), conversationId: conversation.id });
}
