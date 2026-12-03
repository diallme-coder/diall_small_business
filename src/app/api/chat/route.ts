import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { BUSINESS } from "@/lib/business";
import { getBusiness } from "@/lib/business-settings";
import { sinceCursor, toMessageView, VISIBLE_MESSAGE } from "@/lib/chat";
import { isOfficeOpen } from "@/lib/chat-rules";
import { jsonError, jsonResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in user's latest chat and its messages since `after`. `read=1` marks staff replies as read. */
export async function GET(request: Request) {
  const business = await getBusiness();
  if (!business.services.liveChat) return jsonResponse({ enabled: false });
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in to chat with us.");

  const url = new URL(request.url);
  const conversation = await db.chatConversation.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const officeOpen = isOfficeOpen(business.weeklyHours, BUSINESS.timeZone, new Date(), business.closedDates);
  if (!conversation) return jsonResponse({ enabled: true, officeOpen, conversation: null, messages: [], unread: 0 });

  const [messages, unread] = await Promise.all([
    db.chatMessage.findMany({
      where: { conversationId: conversation.id, ...VISIBLE_MESSAGE, ...sinceCursor(url.searchParams.get("after")) },
      orderBy: { createdAt: "asc" },
      take: 200,
    }),
    db.chatMessage.count({
      where: { conversationId: conversation.id, sender: { not: "USER" }, ...VISIBLE_MESSAGE, ...(conversation.userReadAt ? { createdAt: { gt: conversation.userReadAt } } : {}) },
    }),
  ]);
  if (url.searchParams.get("read") === "1" && unread > 0) {
    await db.chatConversation.update({ where: { id: conversation.id }, data: { userReadAt: new Date() } });
  }

  return jsonResponse({
    enabled: true,
    officeOpen,
    conversation: { id: conversation.id, status: conversation.status, mode: conversation.mode, uploadsAllowedUntil: conversation.uploadsAllowedUntil?.toISOString() ?? null },
    messages: messages.map(toMessageView),
    unread: url.searchParams.get("read") === "1" ? 0 : unread,
  });
}
