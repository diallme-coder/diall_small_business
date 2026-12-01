import "server-only";
import type { Prisma } from "@prisma/client";
import { businessDayRange, isValidDateISO } from "./business-time";
import { ACTIVITY_AREAS, KIND_LABEL, ACTOR_ROLE_LABEL, type ActivityArea, type ActivityKind, type ActorRole } from "./activity-rules";

export type ActivityFilters = { q: string; person?: string; role?: ActorRole; area?: ActivityArea; kind?: ActivityKind; from: string; to: string };

const first = (v: string | string[] | null | undefined) => (Array.isArray(v) ? v[0] : (v ?? undefined));
const oneOf = <T extends string>(value: string | undefined, options: Record<T, unknown>): T | undefined =>
  value && Object.prototype.hasOwnProperty.call(options, value) ? (value as T) : undefined;

/** Reads filters from page search params or an export URL; anything unknown is ignored. */
export function readActivityFilters(get: (key: string) => string | string[] | null | undefined): ActivityFilters {
  const from = first(get("from")) ?? "";
  const to = first(get("to")) ?? "";
  return {
    q: (first(get("q")) ?? "").trim().slice(0, 100),
    person: first(get("person"))?.slice(0, 40) || undefined,
    role: oneOf(first(get("role")), ACTOR_ROLE_LABEL),
    area: oneOf(first(get("area")), ACTIVITY_AREAS),
    kind: oneOf(first(get("kind")), KIND_LABEL),
    from: isValidDateISO(from) ? from : "",
    to: isValidDateISO(to) ? to : "",
  };
}

export function activityWhere(f: ActivityFilters): Prisma.AuditEventWhereInput {
  const createdAt = businessDayRange(f.from || undefined, f.to || undefined);
  const contains = { contains: f.q, mode: "insensitive" as const };
  return {
    ...(f.person ? { actorId: f.person } : {}),
    ...(f.role ? { actorRole: f.role } : {}),
    ...(f.area ? { area: f.area } : {}),
    ...(f.kind ? { kind: f.kind } : {}),
    ...(createdAt.gte || createdAt.lt ? { createdAt } : {}),
    ...(f.q ? { OR: [{ summary: contains }, { actorEmail: contains }, { action: contains }] } : {}),
  };
}

export function activityQueryString(f: ActivityFilters, extra: Record<string, string> = {}): string {
  const entries = Object.entries({ q: f.q, person: f.person, role: f.role, area: f.area, kind: f.kind, from: f.from, to: f.to, ...extra }).filter((e): e is [string, string] => Boolean(e[1]));
  return new URLSearchParams(entries).toString();
}
