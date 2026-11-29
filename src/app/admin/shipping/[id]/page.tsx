import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ShipmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { getBusiness } from "@/lib/business-settings";
import { formatBusinessDateTime } from "@/lib/business-time";
import { customerDisplayName } from "@/lib/customers";
import { formatCents } from "@/lib/money";
import { defaultLocation, DIRECTION_LABEL, pickupOffice, SHIPMENT_STATUSES } from "@/lib/niger-shipping";
import { SHIPMENT_STATUS } from "@/lib/status-display";
import { Badge, Card, PageHeader, buttonClass } from "@/components/ui";
import { ShipmentProgress, ShipmentTimeline } from "@/components/shipping/ShipmentTimeline";
import { ShipmentUpdateForm } from "@/components/shipping/ShipmentUpdateForm";

export const metadata: Metadata = { title: "Shipment" };
export const dynamic = "force-dynamic";

export default async function AdminShipmentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const [shipment, business] = await Promise.all([
    db.shipment.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, firstName: true, lastName: true, email: true } },
        events: { orderBy: { createdAt: "desc" } },
      },
    }),
    getBusiness(),
  ]);
  if (!shipment) notFound();

  const locations = Object.fromEntries(SHIPMENT_STATUSES.map((s) => [s, defaultLocation(s, shipment.direction, business)])) as Record<ShipmentStatus, string>;
  const email = shipment.senderEmail ?? shipment.customer?.email ?? null;
  const status = SHIPMENT_STATUS[shipment.status];

  const details: ReadonlyArray<[string, string]> = [
    ["Direction", DIRECTION_LABEL[shipment.direction]],
    ["Created", formatBusinessDateTime(shipment.createdAt)],
    ["Sender", `${shipment.senderName} · ${shipment.senderPhone}`],
    ["Status emails to", email ?? "No email address"],
    ["Recipient", `${shipment.recipientName} · ${shipment.recipientPhone}`],
    ["Destination", shipment.destCity],
    ["Pickup office", pickupOffice(shipment.direction, business)],
    ["Weight", `${shipment.weightLb.toString()} lb`],
    ["Price", formatCents(shipment.feeCents)],
    ["Contents", shipment.contents ?? "Not given"],
  ];

  return (
    <div className="space-y-8">
      <p>
        <Link href="/admin/shipping" className="text-sm font-semibold text-navy underline">
          ← All shipments
        </Link>
      </p>
      <PageHeader
        title={shipment.trackingNumber}
        description={`${shipment.senderName} → ${shipment.recipientName}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/track?number=${shipment.trackingNumber}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
              Customer view
            </a>
            <a href={`/api/labels/${shipment.id}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
              Print label
            </a>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">Status</h2>
              <Badge tone={status.tone}>{status.label}</Badge>
            </div>
            <ShipmentProgress status={shipment.status} />
          </Card>
          <ShipmentUpdateForm shipmentId={shipment.id} currentStatus={shipment.status} locations={locations} emailsEnabled={business.shippingEmails} hasEmail={email !== null} />
          <Card className="space-y-4">
            <h2 className="text-lg font-bold text-ink">History</h2>
            <ShipmentTimeline events={shipment.events} showEmailed />
          </Card>
        </div>
        <Card className="self-start lg:col-span-2">
          <h2 className="text-lg font-bold text-ink">Details</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="font-semibold text-ink-muted">{label}</dt>
                <dd className="text-ink">{value}</dd>
              </div>
            ))}
            {shipment.customer && (
              <div>
                <dt className="font-semibold text-ink-muted">Customer account</dt>
                <dd>
                  <Link href={`/admin/customers/${shipment.customer.id}`} className="font-semibold text-navy underline">
                    {customerDisplayName(shipment.customer)}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        </Card>
      </div>
    </div>
  );
}
