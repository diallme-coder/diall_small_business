import type { Metadata } from "next";
import { EmptyState, PageHeader, TableWrap } from "@/components/ui";
import { StatCard } from "@/components/shell/StatCard";
import { ANALYTICS_RECENT_DAYS, ANALYTICS_REPORT_DAYS, summarizeCounters } from "@/lib/analytics";
import { requirePermission } from "@/lib/auth";
import { addDaysISO, formatBusinessDateISO, todayISO } from "@/lib/business-time";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Site analytics" };
export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requirePermission("analytics.view");

  const today = todayISO();
  const from = addDaysISO(today, -(ANALYTICS_REPORT_DAYS - 1));
  const rows = await db.analyticsCounter.findMany({
    where: { day: { gte: from, lte: today } },
    select: { day: true, name: true, count: true },
    orderBy: { day: "desc" },
  });
  const summary = summarizeCounters(rows);
  const countOf = (name: string) => summary.events.find((event) => event.name === name)?.count ?? 0;
  const views = summary.pages.reduce((sum, page) => sum + page.count, 0);
  const number = (value: number) => value.toLocaleString("en-US");
  const percent = (rate: number | null) => {
    if (rate === null) return "—";
    const rounded = Math.round(rate * 100);
    return rounded === 0 && rate > 0 ? "<1%" : `${rounded}%`;
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Site analytics"
        description={`Totals for the last ${ANALYTICS_REPORT_DAYS} days, counted on our own server. No cookies, no visitor identifiers, and nothing typed into a form is stored.`}
      />

      {summary.total === 0 ? (
        <EmptyState title="No counts yet">
          Visits and funnel steps appear here, one row per day, as soon as the site is used. If this stays empty after a day of visits, check
          that the database migration for this release has run.
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Page views" value={number(views)} />
            <StatCard label="Booking requests" value={number(countOf("booking.submitted"))} />
            <StatCard label="Quote requests" value={number(countOf("quote.requested"))} />
            <StatCard label="Tracking lookups" value={number(countOf("tracking.lookup"))} />
            <StatCard label="Refund estimates" value={number(countOf("refund.calculated"))} />
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Page views</h2>
            <TableWrap>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Views per public page in the last {ANALYTICS_REPORT_DAYS} days</caption>
                <thead className="bg-mist text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Page</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Path</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Views</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {summary.pages.map((page) => (
                    <tr key={page.path}>
                      <td className="px-4 py-3 font-semibold text-ink">{page.label}</td>
                      <td className="px-4 py-3 font-mono text-ink-muted">{page.path}</td>
                      <td className="px-4 py-3">{number(page.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Funnel steps</h2>
            <TableWrap>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Counts for each booking, quote, tracking and refund step</caption>
                <thead className="bg-mist text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Step</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {summary.events.map((event) => (
                    <tr key={event.name}>
                      <td className="px-4 py-3 font-semibold text-ink">{event.label}</td>
                      <td className="px-4 py-3">{number(event.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
            <p className="text-sm text-ink-muted">
              The steps show where people stop: a page with views but no further steps needs different wording or a different offer, not more
              traffic.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-ink">Where people drop off</h2>
            <div className="grid gap-6 xl:grid-cols-2">
              {summary.funnels.map((funnel) => (
                <div key={funnel.key} className="space-y-2">
                  <h3 className="font-semibold text-ink">
                    {funnel.label}
                    <span className="ml-2 font-normal text-ink-muted">
                      {funnel.entered === 0
                        ? "no entries counted yet"
                        : `${number(funnel.completed)} of ${number(funnel.entered)} reached the end (${percent(funnel.conversion)})`}
                    </span>
                  </h3>
                  <TableWrap>
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">
                        {funnel.label}: counts and share of the previous step in the last {ANALYTICS_REPORT_DAYS} days
                      </caption>
                      <thead className="bg-mist text-ink-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3 font-semibold">Step</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Count</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Of previous step</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {funnel.steps.map((step, index) => (
                          <tr key={step.name}>
                            <td className="px-4 py-3 font-semibold text-ink">{step.label}</td>
                            <td className="px-4 py-3">{number(step.count)}</td>
                            <td className="px-4 py-3">{index === 0 ? <span className="text-ink-muted">Start</span> : percent(step.fromPrevious)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableWrap>
                </div>
              ))}
            </div>
            <p className="text-sm text-ink-muted">
              Each rate is that step&rsquo;s count divided by the step before it over the same {ANALYTICS_REPORT_DAYS} days. These are counts of
              actions, not of people: someone who changes the service twice counts twice, so a rate can pass 100%. Nothing extra is stored for
              this &mdash; the same daily totals are compared, still with no cookies and no visitor identifiers.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Recent days</h2>
            <TableWrap>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Daily totals for the last {ANALYTICS_RECENT_DAYS} days with counts</caption>
                <thead className="bg-mist text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Day</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Page views</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Funnel steps</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {summary.days.slice(0, ANALYTICS_RECENT_DAYS).map((day) => (
                    <tr key={day.day}>
                      <td className="px-4 py-3 font-semibold text-ink">{formatBusinessDateISO(day.day)}</td>
                      <td className="px-4 py-3">{number(day.views)}</td>
                      <td className="px-4 py-3">{number(day.events)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </section>
        </>
      )}
    </div>
  );
}
