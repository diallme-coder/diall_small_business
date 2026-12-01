import { logInput } from "@/lib/activity";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getBusiness } from "@/lib/business-settings";
import { botContextFor, findOpenConversation, lookUpShipmentForBot, toMessageView } from "@/lib/chat";
import { botGreeting, botReply, findTrackingNumber, isBotTopic, topicLabel, type BotReply } from "@/lib/chat-bot";
import { chatMessageProblem, MAX_CHAT_MESSAGE } from "@/lib/chat-rules";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A typed message, or a tapped quick-reply button (`option`, a topic id from src/lib/chat-bot.ts).
const bodySchema = z.object({ body: z.string().max(MAX_CHAT_MESSAGE * 2).optional(), option: z.string().max(20).refine(isBotTopic).optional() });

/**
 * A user's message. The first one opens a chat with the assistant's greeting. Until a staff member
 * joins, the assistant answers every message; asking for a person puts the chat in the staff queue.
 */
export async function POST(request: Request) {
  const business = await getBusiness();
  if (!business.services.liveChat) return jsonError(403, "Live chat is turned off right now. Please call us.");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in to chat with us.");
  if (await recordHitAndCheckLimit(`chat:${user.id}`, 20, 60 * 1000)) return jsonError(429, "You are sending messages very fast. Please wait a moment.");

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success || (!parsed.data.body && !parsed.data.option)) return jsonError(400, "Type a message.");
  const option = parsed.data.option && isBotTopic(parsed.data.option) ? parsed.data.option : undefined;
  const text = option ? (topicLabel(option) ?? option) : (parsed.data.body ?? "");
  if (!option) {
    const problem = chatMessageProblem(text);
    if (problem) return jsonError(422, problem);
  }

  let conversation = await findOpenConversation(user.id);
  const isNew = !conversation;
  if (!conversation) conversation = await db.chatConversation.create({ data: { userId: user.id } });

  // Timestamps 1 ms apart keep the user's message, the greeting and the answer in order.
  let at = Date.now();
  const next = () => new Date(at++);
  const sentAt = next();
  const message = await db.chatMessage.create({ data: { conversationId: conversation.id, sender: "USER", senderUserId: user.id, body: text.trim(), createdAt: sentAt } });

  const ctx = await botContextFor(conversation.mode);
  const replies: BotReply[] = [];
  if (isNew) replies.push(botGreeting(ctx));
  const hasTracking = !option && findTrackingNumber(text);
  const reply = botReply({ text: option ? undefined : text, option }, { ...ctx, ...(hasTracking ? { shipment: await lookUpShipmentForBot(hasTracking) } : {}) });
  // A brand-new chat whose first message the assistant didn't understand gets just the greeting and its menu.
  if (reply && !(isNew && !reply.understood)) replies.push(reply);

  for (const r of replies) {
    await db.chatMessage.create({ data: { conversationId: conversation.id, sender: "BOT", body: r.body, options: r.options, createdAt: next() } });
  }
  const handoff = replies.some((r) => r.requestHandoff);
  await logInput(user, "chat", option ? "chat.topic" : "chat.message", option ? `Chose "${text}" in the chat${handoff ? " and asked for a person" : ""}` : `Sent a chat message${handoff ? " asking for a person" : ""}`, { type: "chat", id: conversation.id });
  await db.chatConversation.update({
    where: { id: conversation.id },
    data: { lastUserMessageAt: sentAt, ...(handoff ? { mode: "WAITING", handoffRequestedAt: sentAt } : {}) },
  });
  return jsonResponse({ message: toMessageView(message), conversationId: conversation.id });
}
