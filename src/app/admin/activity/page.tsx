import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { formatBusinessDateTime } from "@/lib/business-time";
import { ACTIVITY_AREAS, ACTOR_ROLE_LABEL, actorRoleOf, KIND_LABEL, RETENTION_DAYS, targetHref, type ActivityArea, type ActivityKind, type ActorRole } from "@/lib/activity-rules";
import { activityQueryString, activityWhere, readActivityFilters } from "@/lib/activity-query";
import { Badge, Button, EmptyState, Field, Input, PageHeader, Select, TableWrap, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Activity history" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;
const ROLE_TONE: Record<ActorRole, "danger" | "info" | "neutral" | "warning" | "success"> = { ADMIN: "danger", STAFF: "info", USER: "neutral", GUEST: "warning", SYSTEM: "success" };
const KIND_TONE: Record<ActivityKind, "neutral" | "info" | "success"> = { input: "neutral", output: "info", access: "success" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("activity.view");
  const params = await searchParams;
  const filters = readActivityFilters((k) => params[k]);
  const page = Math.max(1, Math.min(500, Number(Array.isArray(params.page) ? params.page[0] : params.page) || 1));

  // History older than the retention period is removed as admins visit this page.
  await db.auditEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_DAYS * 864e5) } } });

  const where = activityWhere(filters);
  const [events, total, person, last24h] = await Promise.all([
    db.auditEvent.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.auditEvent.count({ where }),
    filters.person ? db.user.findUnique({ where: { id: filters.person }, select: { email: true, role: true } }) : null,
    db.auditEvent.groupBy({ by: ["kind"], where: { createdAt: { gt: new Date(Date.now() - 864e5) } }, _count: true }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const dayCount = (k: ActivityKind) => last24h.find((g) => g.kind === k)?._count ?? 0;
  const pageHref = (n: number) => `/admin/activity?${activityQueryString(filters, { page: String(n) })}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity history"
        description={`Every sign-in, change and download by users, staff and admins. Kept for ${RETENTION_DAYS / 365} years.`}
        actions={
          <a href={`/api/admin/activity/export?${activityQueryString(filters)}`} className={buttonClass("secondary", "sm")}>
            Download CSV
          </a>
        }
      />

      <ul className="grid gap-3 sm:grid-cols-3" aria-label="Last 24 hours">
        {(["access", "input", "output"] as const).map((k) => (
          <li key={k} className="rounded-xl border border-line bg-white p-4">
            <p className="text-sm text-ink-muted">{KIND_LABEL[k]}s, last 24 hours</p>
            <p className="text-2xl font-bold text-navy">{dayCount(k)}</p>
          </li>
        ))}
      </ul>

      {filters.person && (
        <p className="rounded-lg bg-mist px-4 py-2 text-sm text-ink">
          Showing activity of <span className="font-semibold">{person ? `${person.email} (${ACTOR_ROLE_LABEL[actorRoleOf(person.role)]})` : "a removed account"}</span> ·{" "}
          <Link href={`/admin/activity?${activityQueryString({ ...filters, person: undefined })}`} className="font-semibold text-navy underline">
            Show everyone
          </Link>
        </p>
      )}

      <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
        {filters.person && <input type="hidden" name="person" value={filters.person} />}
        <Field id="act-q" label="Search">
          <Input id="act-q" name="q" type="search" defaultValue={filters.q} placeholder="Email, name or words" />
        </Field>
        <Field id="act-role" label="Who">
          <Select id="act-role" name="role" defaultValue={filters.role ?? ""}>
            <option value="">Everyone</option>
            {(Object.keys(ACTOR_ROLE_LABEL) as ActorRole[]).map((r) => (
              <option key={r} value={r}>
                {ACTOR_ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="act-kind" label="Type">
          <Select id="act-kind" name="kind" defaultValue={filters.kind ?? ""}>
            <option value="">All</option>
            {(Object.keys(KIND_LABEL) as ActivityKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="act-area" label="Area">
          <Select id="act-area" name="area" defaultValue={filters.area ?? ""}>
            <option value="">All areas</option>
            {(Object.keys(ACTIVITY_AREAS) as ActivityArea[]).map((a) => (
              <option key={a} value={a}>
                {ACTIVITY_AREAS[a]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="act-from" label="From">
          <Input id="act-from" name="from" type="date" defaultValue={filters.from} />
        </Field>
        <Field id="act-to" label="To">
          <Input id="act-to" name="to" type="date" defaultValue={filters.to} />
        </Field>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      {events.length === 0 ? (
        <EmptyState title="No activity matches">Try other filters. New activity appears here as people use the site.</EmptyState>
      ) : (
        <TableWrap>
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="bg-mist text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">When</th>
                <th scope="col" className="px-4 py-3">Who</th>
                <th scope="col" className="px-4 py-3">Type</th>
                <th scope="col" className="px-4 py-3">What happened</th>
                <th scope="col" className="px-4 py-3">Area</th>
                <th scope="col" className="px-4 py-3">IP address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.map((e) => {
                const role = (e.actorRole in ACTOR_ROLE_LABEL ? e.actorRole : "GUEST") as ActorRole;
                const kind = (e.kind in KIND_LABEL ? e.kind : "input") as ActivityKind;
                const href = targetHref(e.targetType, e.targetId);
                const details = e.details && typeof e.details === "object" && !Array.isArray(e.details) ? Object.entries(e.details) : [];
                return (
                  <tr key={e.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDateTime(e.createdAt)}</td>
                    <td className="px-4 py-3">
                      {e.actorId ? (
                        <Link href={`/admin/activity?${activityQueryString({ ...filters, person: e.actorId })}`} className="font-semibold text-navy underline break-all">
                          {e.actorEmail ?? "Removed account"}
                        </Link>
                      ) : (
                        <span className="break-all text-ink">{e.actorEmail ?? (role === "SYSTEM" ? "Automatic" : "Visitor")}</span>
                      )}
                      <div className="mt-1">
                        <Badge tone={ROLE_TONE[role]}>{ACTOR_ROLE_LABEL[role]}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={KIND_TONE[kind]}>{KIND_LABEL[kind]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-ink">{e.summary}</p>
                      {details.length > 0 && <p className="mt-0.5 text-xs text-ink-muted">{details.map(([k, v]) => `${k}: ${String(v)}`).join(" · ")}</p>}
                      {href && (
                        <Link href={href} className="text-xs font-semibold text-navy underline">
                          Open
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{ACTIVITY_AREAS[e.area as ActivityArea] ?? e.area}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-muted">{e.ip ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}

      <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
        {page > 1 && (
          <Link href={pageHref(page - 1)} className="font-semibold text-navy underline">
            ← Newer
          </Link>
        )}
        <span className="text-ink-muted">
          {total.toLocaleString("en-US")} event{total === 1 ? "" : "s"} · page {page} of {pages}
        </span>
        {page < pages && (
          <Link href={pageHref(page + 1)} className="font-semibold text-navy underline">
            Older →
          </Link>
        )}
      </nav>
    </div>
  );
}
