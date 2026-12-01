import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { VISIBLE_MESSAGE } from "@/lib/chat";
import { customerDisplayName } from "@/lib/customers";
import { jsonError, jsonResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff inbox: open chats (or closed ones), newest activity first, with an unread flag. */
export async function GET(request: Request) {
  const staff = await getStaffForApi();
  if (!staff) return jsonError(403, "Staff only. Turn on two-step sign-in if you have not.");
  const status = new URL(request.url).searchParams.get("status") === "CLOSED" ? "CLOSED" : "OPEN";

  const conversations = await db.chatConversation.findMany({
    where: { status },
    orderBy: [{ lastUserMessageAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take: 100,
    include: {
      user: { select: { email: true, customer: { select: { id: true, firstName: true, lastName: true } } } },
      messages: { where: { ...VISIBLE_MESSAGE, sender: { not: "SYSTEM" } }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  const openCount = status === "OPEN" ? conversations.length : await db.chatConversation.count({ where: { status: "OPEN" } });

  // People waiting for a person come first, longest wait at the top.
  const waiting = conversations.filter((c) => c.mode === "WAITING").sort((a, b) => (a.handoffRequestedAt?.getTime() ?? 0) - (b.handoffRequestedAt?.getTime() ?? 0));
  const ordered = [...waiting, ...conversations.filter((c) => c.mode !== "WAITING")];
  const waitingCount = status === "OPEN" ? waiting.length : await db.chatConversation.count({ where: { status: "OPEN", mode: "WAITING" } });

  return jsonResponse({
    openCount,
    waitingCount,
    conversations: ordered.map((c) => {
      const last = c.messages[0];
      const name = c.user.customer ? customerDisplayName(c.user.customer) : "";
      return {
        id: c.id,
        name: name || c.user.email,
        email: c.user.email,
        customerId: c.user.customer?.id ?? null,
        status: c.status,
        mode: c.mode,
        waitingSince: c.mode === "WAITING" ? (c.handoffRequestedAt ?? c.createdAt).toISOString() : null,
        unread: c.lastUserMessageAt !== null && (c.staffReadAt === null || c.lastUserMessageAt > c.staffReadAt),
        uploadsAllowedUntil: c.uploadsAllowedUntil?.toISOString() ?? null,
        lastAt: (last?.createdAt ?? c.createdAt).toISOString(),
        preview: last ? (last.fileName ? `📎 ${last.fileName}` : (last.body ?? "")).slice(0, 120) : "",
      };
    }),
  });
}
