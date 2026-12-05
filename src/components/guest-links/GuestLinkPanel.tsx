import { db } from "@/lib/db";
import { Card } from "@/components/ui";
import { formatBusinessDateTime } from "@/lib/business-time";
import { GuestLinkManager } from "./GuestLinkManager";

/** Staff controls for one customer's bearer links. Each link can pay open invoices and upload documents. */
export async function GuestLinkPanel({ customerId, invoiceId }: { customerId: string; invoiceId?: string }) {
  const now = new Date();
  const links = await db.guestAccessLink.findMany({
    where: { customerId, revokedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      tokenHint: true,
      createdAt: true,
      expiresAt: true,
      lastUsedAt: true,
      createdBy: { select: { email: true } },
    },
  });

  return (
    <Card>
      <h2 className="text-lg font-bold text-ink">Secure link for this customer</h2>
      <p className="mb-4 mt-1 text-sm text-ink-muted">
        A link for paying invoices and uploading tax documents without an account.
      </p>
      <GuestLinkManager
        customerId={customerId}
        invoiceId={invoiceId}
        links={links.map((link) => ({
          id: link.id,
          tokenHint: link.tokenHint,
          createdAt: formatBusinessDateTime(link.createdAt),
          expiresAt: formatBusinessDateTime(link.expiresAt),
          lastUsedAt: link.lastUsedAt ? formatBusinessDateTime(link.lastUsedAt) : null,
          createdBy: link.createdBy.email,
        }))}
      />
    </Card>
  );
}
