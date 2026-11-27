import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { carrierName, trackingUrl } from "@/lib/carriers";
import { Badge, EmptyState, Notice, PageHeader, TableWrap } from "@/components/ui";
import { formatBusinessDate } from "@/lib/business-time";
import { SHIPMENT_STATUS } from "@/lib/status-display";

export const metadata: Metadata = { title: "My shipments" };
export const dynamic = "force-dynamic";

export default async function DashboardShipmentsPage() {
  const user = await requireUser();
  const shipments = await db.shipment.findMany({
    where: { customerId: user.customerId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <PageHeader title="My shipments" description="Packages you shipped with us." />
      <Notice tone="info">
        Status is updated by our staff when your package is dropped off or delivered. For live updates, use the Track link to open the carrier&apos;s own page, or{" "}
        <Link href="/track" className="font-semibold underline">
          track any package
        </Link>
        .
      </Notice>
      {shipments.length === 0 ? (
        <EmptyState title="No shipments yet">Packages you ship with us will appear here.</EmptyState>
      ) : (
        <TableWrap>
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-mist text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Date</th>
                <th scope="col" className="px-4 py-3">To</th>
                <th scope="col" className="px-4 py-3">Carrier</th>
                <th scope="col" className="px-4 py-3">Tracking number</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Track</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shipments.map((s) => {
                const status = SHIPMENT_STATUS[s.status];
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(s.createdAt)}</td>
                    <td className="px-4 py-3">
                      {s.recipientName}
                      <p className="text-ink-muted">{[s.destCity, s.destRegion, s.destCountry].filter(Boolean).join(", ")}</p>
                    </td>
                    <td className="px-4 py-3">
                      {carrierName(s.carrier)}
                      <p className="text-ink-muted">{s.serviceLevel}</p>
                    </td>
                    <td className="px-4 py-3 break-all">{s.trackingNumber ?? <span className="text-ink-muted">Assigned at counter</span>}</td>
                    <td className="px-4 py-3">
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {s.trackingNumber ? (
                        <a href={trackingUrl(s.carrier, s.trackingNumber)} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
                          Track on {carrierName(s.carrier)}
                        </a>
                      ) : (
                        <span className="text-ink-muted">Not available yet</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}
