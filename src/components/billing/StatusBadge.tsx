import type { InvoiceStatus } from "@prisma/client";
import { Badge } from "@/components/ui";
import { INVOICE_STATUS } from "@/lib/status-display";

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const { label, tone } = INVOICE_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
