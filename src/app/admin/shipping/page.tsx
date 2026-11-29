import type { Metadata } from "next";
import Link from "next/link";
import { ShipmentDirection, ShipmentStatus, type Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { businessDayRange, formatBusinessDate } from "@/lib/business-time";
import { getBusiness } from "@/lib/business-settings";
import { DIRECTION_LABEL, DIRECTIONS } from "@/lib/niger-shipping";
import { customerDisplayName } from "@/lib/customers";
import { formatCents } from "@/lib/money";
import { SHIPMENT_STATUS } from "@/lib/status-display";
import { Badge, Button, EmptyState, Field, Input, PageHeader, Select, TableWrap, buttonClass } from "@/components/ui";
import { AdminShipmentForm } from "@/components/shipping/AdminShipmentForm";

export const metadata: Metadata = { title: "Shipping" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

type SearchParams = Promise<Record<"status" | "direction" | "q" | "from" | "to" | "customerId", string | string[] | undefined>>;

/** A query value may repeat (`?a=1&a=2`); take the first. */
const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

type Filters = { status?: ShipmentStatus; direction?: ShipmentDirection; q: string; from: string; to: string; customerId?: string };

function readFilters(params: Awaited<SearchParams>): Filters {
  const status = first(params.status);
  const direction = first(params.direction);
  return {
    status: Object.values(ShipmentStatus).find((s) => s === status),
    direction: Object.values(ShipmentDirection).find((d) => d === direction),
    q: (first(params.q) ?? "").trim().slice(0, 100),
    from: first(params.from) ?? "",
    to: first(params.to) ?? "",
    customerId: first(params.customerId) || undefined,
  };
}

function toWhere({ status, direction, q, from, to, customerId }: Filters): Prisma.ShipmentWhereInput {
  const createdAt = businessDayRange(from, to);
  const contains = { contains: q, mode: "insensitive" as const };
  return {
    ...(status ? { status } : {}),
    ...(direction ? { direction } : {}),
    ...(q ? { OR: [{ trackingNumber: { contains: q.replace(/[\s-]/g, "").toUpperCase() } }, { senderName: contains }, { recipientName: contains }, { senderPhone: contains }, { recipientPhone: contains }] } : {}),
    ...(customerId ? { customerId } : {}),
    ...(createdAt.gte || createdAt.lt ? { createdAt } : {}),
  };
}

export default async function AdminShippingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff();
  const filters = readFilters(await searchParams);

  const [business, customers, shipments, filteredCustomer] = await Promise.all([
    getBusiness(),
    db.customer.findMany({
      where: { deletedAt: null },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: 500,
      select: { id: true, firstName: true, lastName: true, email: true },
    }),
    db.shipment.findMany({ where: toWhere(filters), orderBy: { createdAt: "desc" }, take: PAGE_SIZE }),
    filters.customerId
      ? db.customer.findUnique({ where: { id: filters.customerId }, select: { firstName: true, lastName: true } })
      : null,
  ]);

  const customerOptions = customers.map((c) => ({
    id: c.id,
    label: customerDisplayName(c) + (c.email ? ` (${c.email})` : ""),
  }));

  return (
    <div className="space-y-8">
      <PageHeader title="Shipping" description="United States ⇄ Niger packages: create a shipment, then open it to post tracking updates." />
      <AdminShipmentForm
        customers={customerOptions}
        rates={business.shippingRates}
        defaultCities={{ US_TO_NIGER: business.nigerOffice.city, NIGER_TO_US: business.address.city }}
        emailsEnabled={business.shippingEmails}
      />

      <section aria-labelledby="shipments-heading" className="space-y-4">
        <h2 id="shipments-heading" className="text-xl font-bold text-ink">
          Shipments
        </h2>
        {filters.customerId && (
          <p className="rounded-lg bg-mist px-4 py-2 text-sm text-ink">
            Showing records for <span className="font-semibold">{filteredCustomer ? customerDisplayName(filteredCustomer) : "an unknown customer"}</span> ·{" "}
            <Link href="/admin/shipping" className="font-semibold text-navy underline">
              Clear
            </Link>
          </p>
        )}
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <Field id="filter-status" label="Status">
            <Select id="filter-status" name="status" defaultValue={filters.status ?? ""}>
              <option value="">All</option>
              {Object.entries(SHIPMENT_STATUS).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="filter-direction" label="Direction">
            <Select id="filter-direction" name="direction" defaultValue={filters.direction ?? ""}>
              <option value="">Both</option>
              {DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {DIRECTION_LABEL[d]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="filter-q" label="Search">
            <Input id="filter-q" name="q" defaultValue={filters.q} placeholder="Tracking no., name, phone" />
          </Field>
          <Field id="filter-from" label="From date">
            <Input id="filter-from" name="from" type="date" defaultValue={filters.from} />
          </Field>
          <Field id="filter-to" label="To date">
            <Input id="filter-to" name="to" type="date" defaultValue={filters.to} />
          </Field>
          {filters.customerId && <input type="hidden" name="customerId" value={filters.customerId} />}
          <Button type="submit" variant="secondary">
            Filter
          </Button>
        </form>

        {shipments.length === 0 ? (
          <EmptyState title="No shipments match" />
        ) : (
          <TableWrap>
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="bg-mist text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Tracking no.</th>
                  <th scope="col" className="px-4 py-3">Created</th>
                  <th scope="col" className="px-4 py-3">Direction</th>
                  <th scope="col" className="px-4 py-3">Sender → recipient</th>
                  <th scope="col" className="px-4 py-3">Weight / price</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Label</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shipments.map((s) => (
                  <ShipmentRow key={s.id} shipment={s} />
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
        {shipments.length === PAGE_SIZE && <p className="text-sm text-ink-muted">Showing the {PAGE_SIZE} most recent. Narrow the filters to see others.</p>}
      </section>
    </div>
  );
}

type ShipmentRowData = {
  id: string;
  trackingNumber: string;
  createdAt: Date;
  direction: ShipmentDirection;
  senderName: string;
  recipientName: string;
  destCity: string;
  weightLb: { toString(): string };
  feeCents: number;
  status: ShipmentStatus;
};

function ShipmentRow({ shipment: s }: { shipment: ShipmentRowData }) {
  const status = SHIPMENT_STATUS[s.status];
  return (
    <tr className="align-top">
      <td className="px-4 py-3 whitespace-nowrap">
        <Link href={`/admin/shipping/${s.id}`} className="font-mono font-semibold text-navy underline">
          {s.trackingNumber}
        </Link>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(s.createdAt)}</td>
      <td className="px-4 py-3 whitespace-nowrap">{DIRECTION_LABEL[s.direction]}</td>
      <td className="px-4 py-3">
        <p className="font-semibold text-ink">
          {s.senderName} → {s.recipientName}
        </p>
        <p className="text-ink-muted">to {s.destCity}</p>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        {s.weightLb.toString()} lb
        <p className="text-ink-muted">{formatCents(s.feeCents)}</p>
      </td>
      <td className="px-4 py-3">
        <Badge tone={status.tone}>{status.label}</Badge>
        <p className="mt-1">
          <Link href={`/admin/shipping/${s.id}`} className="text-sm font-semibold text-navy underline">
            Update
          </Link>
        </p>
      </td>
      <td className="px-4 py-3">
        <a href={`/api/labels/${s.id}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "whitespace-nowrap")}>
          Print label
        </a>
      </td>
    </tr>
  );
}
