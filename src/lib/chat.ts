import "server-only";
import type { ChatMessage, ChatSender } from "@prisma/client";
import { db } from "./db";
import { hoursSummary } from "@/components/site/hours";
import { BUSINESS } from "./business";
import { getBusiness } from "./business-settings";
import type { BotContext, ChatModeName } from "./chat-bot";
import { isOfficeOpen } from "./chat-rules";
import { deleteObject } from "./file-storage";
import { SHIPMENT_STATUS } from "./status-display";

export type ChatMessageView = {
  id: string;
  sender: ChatSender;
  body: string | null;
  file: { name: string; type: string; size: number; url: string } | null;
  /** Quick-reply buttons offered by the assistant. */
  options: string[];
  createdAt: string;
};

/** Messages a viewer may see: text and finished files, never half-uploaded ones. */
export const VISIBLE_MESSAGE = { OR: [{ fileStatus: null }, { fileStatus: "READY" as const }] };

export function toMessageView(m: ChatMessage): ChatMessageView {
  return {
    id: m.id,
    sender: m.sender,
    body: m.body,
    file: m.fileKey && m.fileStatus === "READY" ? { name: m.fileName ?? "file", type: m.fileType ?? "", size: m.fileSize ?? 0, url: `/api/chat/files/${m.id}` } : null,
    options: m.options,
    createdAt: m.createdAt.toISOString(),
  };
}

/** Polling cursor: messages at or after `after` (clients drop ids they already have). */
export function sinceCursor(after: string | null): { createdAt?: { gte: Date } } {
  if (!after) return {};
  const date = new Date(after);
  return Number.isNaN(date.getTime()) ? {} : { createdAt: { gte: date } };
}

export function findOpenConversation(userId: string) {
  return db.chatConversation.findFirst({ where: { userId, status: "OPEN" }, orderBy: { createdAt: "desc" } });
}

export function addSystemMessage(conversationId: string, body: string) {
  return db.chatMessage.create({ data: { conversationId, sender: "SYSTEM", body } });
}

/** File messages whose upload never finished are removed after an hour. */
export async function removeAbandonedChatUploads(): Promise<void> {
  const stale = await db.chatMessage.findMany({
    where: { fileStatus: "UPLOADING", createdAt: { lt: new Date(Date.now() - 60 * 60 * 1000) } },
    select: { id: true, fileKey: true },
    take: 50,
  });
  for (const m of stale) {
    if (m.fileKey) await deleteObject(m.fileKey).catch(() => undefined);
    await db.chatMessage.delete({ where: { id: m.id } }).catch(() => undefined);
  }
}

/** The assistant's context for a chat: saved business details, hours and whether the office is open. */
export async function botContextFor(mode: ChatModeName): Promise<BotContext> {
  const business = await getBusiness();
  return {
    business,
    hoursText: hoursSummary(business.hours),
    officeOpen: isOfficeOpen(business.weeklyHours, BUSINESS.timeZone, new Date(), business.closedDates),
    mode,
  };
}

/** Looks up a DN tracking number for the assistant: only what the public tracking page shows. */
export async function lookUpShipmentForBot(trackingNumber: string) {
  const shipment = await db.shipment.findUnique({
    where: { trackingNumber },
    select: { trackingNumber: true, status: true, destCity: true, events: { orderBy: { createdAt: "desc" }, take: 1, select: { location: true } } },
  });
  if (!shipment) return null;
  return { trackingNumber: shipment.trackingNumber, statusLabel: SHIPMENT_STATUS[shipment.status].label, location: shipment.events[0]?.location ?? "", destCity: shipment.destCity };
}
