import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { ShipmentProgress, ShipmentTimeline } from "@/components/shipping/ShipmentTimeline";
import { formatBusinessDate } from "@/lib/business-time";
import { formatCents } from "@/lib/money";
import { DIRECTION_LABEL } from "@/lib/niger-shipping";
import { SHIPMENT_STATUS } from "@/lib/status-display";

export const metadata: Metadata = { title: "My shipments" };
export const dynamic = "force-dynamic";

export default async function DashboardShipmentsPage() {
  const user = await requireUser();
  const shipments = await db.shipment.findMany({
    where: { customerId: user.customerId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      trackingNumber: true,
      direction: true,
      recipientName: true,
      destCity: true,
      weightLb: true,
      feeCents: true,
      status: true,
      createdAt: true,
      events: { select: { id: true, status: true, location: true, note: true, createdAt: true }, orderBy: { createdAt: "desc" } },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="My shipments" description="Packages you sent with us between the United States and Niger." />
      {shipments.length === 0 ? (
        <EmptyState title="No shipments yet">
          Packages you send with us will appear here. You can also{" "}
          <Link href="/track" className="font-semibold text-navy underline">
            track a package
          </Link>{" "}
          by its number.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {shipments.map((s) => {
            const status = SHIPMENT_STATUS[s.status];
            return (
              <li key={s.id}>
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-lg font-bold text-ink">{s.trackingNumber}</p>
                      <p className="text-sm text-ink-muted">
                        {DIRECTION_LABEL[s.direction]} · to {s.recipientName}, {s.destCity} · {s.weightLb.toString()} lb · {formatCents(s.feeCents)} · sent {formatBusinessDate(s.createdAt)}
                      </p>
                    </div>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>
                  {s.status !== "CANCELLED" && s.status !== "EXCEPTION" && <ShipmentProgress status={s.status} />}
                  <details>
                    <summary className="cursor-pointer text-sm font-semibold text-navy">History ({s.events.length})</summary>
                    <div className="mt-4">
                      <ShipmentTimeline events={s.events} />
                    </div>
                  </details>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
