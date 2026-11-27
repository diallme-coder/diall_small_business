import type { Metadata } from "next";
import Link from "next/link";
import { Carrier, ShipmentStatus, type Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { businessDayRange, formatBusinessDate } from "@/lib/business-time";
import { CARRIERS, carrierName, trackingUrl } from "@/lib/carriers";
import { customerDisplayName } from "@/lib/customers";
import { formatCents } from "@/lib/money";
import { SHIPMENT_STATUS } from "@/lib/status-display";
import { Badge, Button, EmptyState, Field, Input, PageHeader, Select, TableWrap, buttonClass } from "@/components/ui";
import { AdminShipmentForm } from "@/components/shipping/AdminShipmentForm";
import { ShipmentRowEditor } from "@/components/shipping/ShipmentRowEditor";

export const metadata: Metadata = { title: "Shipping" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

type SearchParams = Promise<Record<"status" | "carrier" | "from" | "to" | "customerId", string | string[] | undefined>>;

/** A query value may repeat (`?a=1&a=2`); take the first. */
const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

type Filters = { status?: ShipmentStatus; carrier?: Carrier; from: string; to: string; customerId?: string };

function readFilters(params: Awaited<SearchParams>): Filters {
  const status = first(params.status);
  const carrier = first(params.carrier);
  return {
    status: Object.values(ShipmentStatus).find((s) => s === status),
    carrier: Object.values(Carrier).find((c) => c === carrier),
    from: first(params.from) ?? "",
    to: first(params.to) ?? "",
    customerId: first(params.customerId) || undefined,
  };
}

function toWhere({ status, carrier, from, to, customerId }: Filters): Prisma.ShipmentWhereInput {
  const createdAt = businessDayRange(from, to);
  return {
    ...(status ? { status } : {}),
    ...(carrier ? { carrier } : {}),
    ...(customerId ? { customerId } : {}),
    ...(createdAt.gte || createdAt.lt ? { createdAt } : {}),
  };
}

export default async function AdminShippingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff();
  const filters = readFilters(await searchParams);

  const [customers, shipments, filteredCustomer] = await Promise.all([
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
      <PageHeader title="Shipping" description="Create shipments, update status, add tracking numbers and print in-store labels." />
      <AdminShipmentForm customers={customerOptions} />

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
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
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
          <Field id="filter-carrier" label="Carrier">
            <Select id="filter-carrier" name="carrier" defaultValue={filters.carrier ?? ""}>
              <option value="">All</option>
              {CARRIERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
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
                  <th scope="col" className="px-4 py-3">Created</th>
                  <th scope="col" className="px-4 py-3">Recipient</th>
                  <th scope="col" className="px-4 py-3">Carrier</th>
                  <th scope="col" className="px-4 py-3">Tracking</th>
                  <th scope="col" className="px-4 py-3">Weight / fee</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Update</th>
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
  createdAt: Date;
  recipientName: string;
  destCity: string;
  destRegion: string | null;
  destCountry: string;
  carrier: Carrier;
  serviceLevel: string;
  trackingNumber: string | null;
  weightLb: { toString(): string };
  feeCents: number;
  status: ShipmentStatus;
};

function ShipmentRow({ shipment: s }: { shipment: ShipmentRowData }) {
  const status = SHIPMENT_STATUS[s.status];
  return (
    <tr className="align-top">
      <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(s.createdAt)}</td>
      <td className="px-4 py-3">
        <p className="font-semibold text-ink">{s.recipientName}</p>
        <p className="text-ink-muted">{[s.destCity, s.destRegion, s.destCountry].filter(Boolean).join(", ")}</p>
      </td>
      <td className="px-4 py-3">
        {carrierName(s.carrier)}
        <p className="text-ink-muted">{s.serviceLevel}</p>
      </td>
      <td className="px-4 py-3">
        {s.trackingNumber ? (
          <>
            <p className="break-all">{s.trackingNumber}</p>
            <a href={trackingUrl(s.carrier, s.trackingNumber)} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
              Track
            </a>
          </>
        ) : (
          <span className="text-ink-muted">Not added yet</span>
        )}
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        {s.weightLb.toString()} lb
        <p className="text-ink-muted">{formatCents(s.feeCents)}</p>
      </td>
      <td className="px-4 py-3">
        <Badge tone={status.tone}>{status.label}</Badge>
      </td>
      <td className="px-4 py-3">
        <ShipmentRowEditor id={s.id} status={s.status} hasTracking={s.trackingNumber !== null} />
      </td>
      <td className="px-4 py-3">
        <a href={`/api/labels/${s.id}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "whitespace-nowrap")}>
          Print label
        </a>
      </td>
    </tr>
  );
}
