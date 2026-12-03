import type { ReturnStatus, ReturnType } from "@prisma/client";
import { Card } from "@/components/ui";
import { RETURN_STATUS, RETURN_TYPE } from "@/lib/status-display";
import { TaxReturnTimeline } from "./TaxReturnTimeline";

type TaxReturnStatusCardProps = {
  /** Shown above the status when the card stands alone, as in the dashboard summary; omitted under a heading. */
  label?: string;
  taxYear: number;
  returnType: ReturnType;
  status: ReturnStatus;
  /** Only used to keep a rejected return from showing "Filed" as done when no filing was recorded. */
  filedAt?: Date | null;
};

/**
 * Read-only progress for one tax return, for the signed-in customer. The status leads, because "where is my
 * return" is the question this card answers; the year and type sit under it, and the timeline shows what is
 * done and what comes next. It takes no staff note on purpose: that field stays with staff.
 */
export function TaxReturnStatusCard({ label, taxYear, returnType, status, filedAt }: TaxReturnStatusCardProps) {
  return (
    <Card className="space-y-3">
      <div>
        {label && <p className="text-sm font-semibold text-ink-muted">{label}</p>}
        <p className="mt-1 text-xl font-bold tracking-tight text-navy">{RETURN_STATUS[status].label}</p>
        <p className="mt-1 text-sm text-ink-muted">
          Tax year {taxYear} · {RETURN_TYPE[returnType].title}
        </p>
      </div>
      <TaxReturnTimeline status={status} filedAt={filedAt} />
    </Card>
  );
}
