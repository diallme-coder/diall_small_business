import { db } from "@/lib/db";
import { getStaffForApi } from "@/lib/auth";
import { logOutput } from "@/lib/activity";
import { activityWhere, readActivityFilters } from "@/lib/activity-query";
import { ACTIVITY_AREAS, ACTOR_ROLE_LABEL, KIND_LABEL, type ActivityArea, type ActivityKind, type ActorRole } from "@/lib/activity-rules";
import { formatBusinessDateTime } from "@/lib/business-time";
import { jsonError } from "@/lib/http";
import { can } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ROWS = 20000;

/** A cell safe for spreadsheets: quoted, and never read as a formula. */
function cell(value: string): string {
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Admins only: the filtered activity history as a CSV file. The export itself is recorded too. */
export async function GET(request: Request) {
  const admin = await getStaffForApi();
  if (!admin || !can(admin.role, "activity.view")) return jsonError(403, "Admins only.");
  const url = new URL(request.url);
  const filters = readActivityFilters((k) => url.searchParams.get(k));
  const events = await db.auditEvent.findMany({ where: activityWhere(filters), orderBy: { createdAt: "desc" }, take: MAX_ROWS });

  const header = ["When (New York time)", "Who", "Role", "Type", "Area", "What happened", "Record type", "Record id", "IP address"];
  const rows = events.map((e) =>
    [
      formatBusinessDateTime(e.createdAt),
      e.actorEmail ?? (e.actorRole === "SYSTEM" ? "Automatic" : "Visitor"),
      ACTOR_ROLE_LABEL[e.actorRole as ActorRole] ?? e.actorRole,
      KIND_LABEL[e.kind as ActivityKind] ?? e.kind,
      ACTIVITY_AREAS[e.area as ActivityArea] ?? e.area,
      e.summary,
      e.targetType ?? "",
      e.targetId ?? "",
      e.ip ?? "",
    ]
      .map(cell)
      .join(","),
  );
  await logOutput(admin, "activity", "activity.exported", `Downloaded the activity history as CSV (${events.length} rows)`);

  const date = new Date().toISOString().slice(0, 10);
  return new Response(`﻿${[header.map(cell).join(","), ...rows].join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="activity-history-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
