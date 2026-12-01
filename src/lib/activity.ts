import "server-only";
import { Prisma, type User } from "@prisma/client";
import { db } from "./db";
import { actorRoleOf, safeDetails, type ActivityArea, type ActivityKind, type ActorRole } from "./activity-rules";
import { clientIp } from "./rate-limit";

type Actor = Pick<User, "id" | "email" | "role"> | { guestEmail?: string | null } | "system";

export type ActivityEntry = {
  actor: Actor;
  kind: ActivityKind;
  area: ActivityArea;
  action: string;
  summary: string;
  target?: { type: string; id: string };
  details?: Record<string, unknown>;
};

/**
 * Records one event in the activity history. Never throws and never blocks the user's action:
 * a failure to record is logged to the server console instead.
 */
export async function logActivity(entry: ActivityEntry): Promise<void> {
  try {
    const actor = entry.actor;
    const who: { actorId: string | null; actorEmail: string | null; actorRole: ActorRole } =
      actor === "system"
        ? { actorId: null, actorEmail: null, actorRole: "SYSTEM" }
        : "id" in actor
          ? { actorId: actor.id, actorEmail: actor.email, actorRole: actorRoleOf(actor.role) }
          : { actorId: null, actorEmail: actor.guestEmail?.toLowerCase().slice(0, 200) ?? null, actorRole: "GUEST" };
    const details = safeDetails(entry.details);
    await db.auditEvent.create({
      data: {
        ...who,
        kind: entry.kind,
        area: entry.area,
        action: entry.action.slice(0, 60),
        summary: entry.summary.replace(/\s+/g, " ").trim().slice(0, 300),
        targetType: entry.target?.type.slice(0, 40) ?? null,
        targetId: entry.target?.id.slice(0, 60) ?? null,
        details: details ?? Prisma.DbNull,
        ip: actor === "system" ? null : await clientIp().catch(() => null),
      },
    });
  } catch (error) {
    console.error("Activity: could not record", entry.action, error instanceof Error ? error.message : error);
  }
}

/** Shorthand for a signed-in person changing something. */
export const logInput = (actor: Pick<User, "id" | "email" | "role">, area: ActivityArea, action: string, summary: string, target?: ActivityEntry["target"], details?: Record<string, unknown>) =>
  logActivity({ actor, kind: "input", area, action, summary, target, details });

/** Shorthand for a signed-in person downloading or opening something. */
export const logOutput = (actor: Pick<User, "id" | "email" | "role">, area: ActivityArea, action: string, summary: string, target?: ActivityEntry["target"], details?: Record<string, unknown>) =>
  logActivity({ actor, kind: "output", area, action, summary, target, details });

/**
 * Records that someone opened a record, at most once per person and record every 10 minutes:
 * pages re-render after each save, and one visit should read as one line in the history.
 */
export async function logView(actor: Pick<User, "id" | "email" | "role">, area: ActivityArea, action: string, summary: string, target: { type: string; id: string }): Promise<void> {
  try {
    const recent = await db.auditEvent.findFirst({
      where: { actorId: actor.id, action, targetType: target.type, targetId: target.id, createdAt: { gt: new Date(Date.now() - 10 * 60 * 1000) } },
      select: { id: true },
    });
    if (!recent) await logActivity({ actor, kind: "output", area, action, summary, target });
  } catch (error) {
    console.error("Activity: could not record view", action, error instanceof Error ? error.message : error);
  }
}
