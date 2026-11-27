import type { Metadata } from "next";
import Link from "next/link";
import type { Carrier } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { carrierName } from "@/lib/carriers";
import { formatBusinessDate, formatBusinessDateTime } from "@/lib/business-time";
import { formatCents } from "@/lib/money";
import { MESSAGE_STATUS, QUOTE_STATUS } from "@/lib/status-display";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { CopyEmailsButton } from "@/components/contact/CopyEmailsButton";
import { MessageStatusButtons } from "@/components/contact/MessageStatusButtons";
import { QuoteResponseForm } from "@/components/contact/QuoteResponseForm";

export const metadata: Metadata = { title: "Inbox" };
export const dynamic = "force-dynamic";

const TABS = [
  { id: "quotes", label: "Quote requests" },
  { id: "messages", label: "Contact messages" },
  { id: "newsletter", label: "Newsletter" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const LIST_LIMIT = 200;

type SearchParams = Promise<Record<"tab" | "archived", string | string[] | undefined>>;

/** A query value may repeat (`?a=1&a=2`); take the first. */
const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

export default async function AdminInboxPage({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff();
  const params = await searchParams;
  const requestedTab = first(params.tab);
  const tab: TabId = TABS.find((t) => t.id === requestedTab)?.id ?? "quotes";

  const [newQuotes, newMessages] = await Promise.all([
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
  ]);
  const badges: Record<TabId, number> = { quotes: newQuotes, messages: newMessages, newsletter: 0 };

  return (
    <div className="space-y-6">
      <PageHeader title="Inbox" description="Quote requests, contact messages and newsletter subscribers." />
      <nav aria-label="Inbox sections" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/admin/inbox?tab=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-semibold ${t.id === tab ? "border-navy bg-navy text-white" : "border-line-strong bg-white text-navy hover:bg-navy-50"}`}
          >
            {t.label}
            {badges[t.id] > 0 && <span className="rounded-full bg-signal px-2 text-xs text-white">{badges[t.id]} new</span>}
          </Link>
        ))}
      </nav>
      {tab === "quotes" && <QuotesTab />}
      {tab === "messages" && <MessagesTab showArchived={first(params.archived) === "1"} />}
      {tab === "newsletter" && <NewsletterTab />}
    </div>
  );
}

async function QuotesTab() {
  const quotes = await db.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT });
  if (quotes.length === 0) return <EmptyState title="No quote requests yet" />;

  return (
    <ul className="space-y-4">
      {quotes.map((q) => (
        <li key={q.id}>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-lg font-bold text-ink">{q.name}</p>
                <p className="text-ink-muted">
                  <a href={`mailto:${q.email}`} className="underline">
                    {q.email}
                  </a>
                  {q.phone && <> · {q.phone}</>}
                </p>
              </div>
              <div className="text-right text-sm text-ink-muted">
                <Badge tone={QUOTE_STATUS[q.status].tone}>{QUOTE_STATUS[q.status].label}</Badge>
                <p className="mt-1">{formatBusinessDateTime(q.createdAt)}</p>
              </div>
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div>
                <dt className="inline font-semibold">Route: </dt>
                <dd className="inline">
                  {q.fromZip} → {q.destCountry} {q.destPostalCode ?? ""}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">Package: </dt>
                <dd className="inline">
                  {q.weightLb.toString()} lb, {q.lengthIn.toString()} × {q.widthIn.toString()} × {q.heightIn.toString()} in
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">Carrier preference: </dt>
                <dd className="inline">{q.carrierPref === "Any" ? "Any" : carrierName(q.carrierPref as Carrier)}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Website estimate: </dt>
                <dd className="inline">{q.estimateCents === null ? "None" : formatCents(q.estimateCents)}</dd>
              </div>
            </dl>
            <QuoteResponseForm
              id={q.id}
              status={q.status}
              quotedDollars={q.quotedCents === null ? "" : (q.quotedCents / 100).toFixed(2)}
              quotedCarrier={q.quotedCarrier ?? ""}
              staffNote={q.staffNote ?? ""}
            />
          </Card>
        </li>
      ))}
    </ul>
  );
}

async function MessagesTab({ showArchived }: { showArchived: boolean }) {
  const messages = await db.contactMessage.findMany({
    where: showArchived ? {} : { status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: LIST_LIMIT,
  });

  return (
    <div className="space-y-4">
      <Link href={`/admin/inbox?tab=messages${showArchived ? "" : "&archived=1"}`} className="inline-block font-semibold text-navy underline">
        {showArchived ? "Hide archived" : "Show archived"}
      </Link>
      {messages.length === 0 ? (
        <EmptyState title="No messages" />
      ) : (
        <ul className="space-y-4">
          {messages.map((m) => (
            <li key={m.id}>
              <Card className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-bold text-ink">{m.name}</p>
                    <p className="text-ink-muted">
                      <a href={`mailto:${m.email}`} className="underline">
                        {m.email}
                      </a>
                      {m.phone && <> · {m.phone}</>}
                    </p>
                    <p className="text-sm text-ink-muted">
                      {m.topic} · {m.language}
                    </p>
                  </div>
                  <div className="text-right text-sm text-ink-muted">
                    <Badge tone={MESSAGE_STATUS[m.status].tone}>{MESSAGE_STATUS[m.status].label}</Badge>
                    <p className="mt-1">{formatBusinessDateTime(m.createdAt)}</p>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-ink">{m.message}</p>
                <MessageStatusButtons id={m.id} status={m.status} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function NewsletterTab() {
  const [subscribers, unsubscribed] = await Promise.all([
    db.newsletterSubscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { consentAt: "desc" } }),
    db.newsletterSubscriber.count({ where: { unsubscribedAt: { not: null } } }),
  ]);
  const rows = subscribers.map((s) => ({ email: s.email, consentDate: s.consentAt.toISOString().slice(0, 10) }));

  return (
    <div className="space-y-4">
      <p className="text-lg text-ink">
        <span className="font-bold">{subscribers.length}</span> active subscribers
        {unsubscribed > 0 && <span className="text-ink-muted"> · {unsubscribed} unsubscribed</span>}
      </p>
      <CopyEmailsButton rows={rows} />
      {subscribers.length === 0 ? (
        <EmptyState title="No subscribers yet" />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {subscribers.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="break-all">{s.email}</span>
                <span className="text-sm text-ink-muted">Agreed {formatBusinessDate(s.consentAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
