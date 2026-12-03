import type { ReturnStatus } from "@prisma/client";
import { Badge } from "@/components/ui";
import { RETURN_STATUS } from "@/lib/status-display";

const STEPS: ReturnStatus[] = ["DOCUMENTS_NEEDED", "IN_PREPARATION", "READY_FOR_REVIEW", "FILED"];

/**
 * Read-only progress line. Green is done, the ringed badge is where the return is now (in that status's own
 * tone, so "documents needed" reads as a warning and "rejected" as a problem), grey is still ahead. A rejected
 * return only shows Filed as done when a filing date was actually recorded.
 */
export function TaxReturnTimeline({ status, filedAt }: { status: ReturnStatus; filedAt?: Date | null }) {
  const steps: ReturnStatus[] = [...STEPS, status === "REJECTED" ? "REJECTED" : "ACCEPTED"];
  const currentIndex = steps.indexOf(status);
  return (
    <ol aria-label="Return progress" className="flex flex-wrap items-center gap-2">
      {steps.map((step, index) => {
        const current = index === currentIndex;
        const unfiledRejection = step === "FILED" && status === "REJECTED" && !filedAt;
        const reached = index < currentIndex && !unfiledRejection;
        const tone = index < currentIndex && !unfiledRejection ? "success" : current ? RETURN_STATUS[step].tone : "neutral";
        return (
          <li key={step} aria-current={current ? "step" : undefined} className={current ? "rounded-full ring-2 ring-navy" : undefined}>
            <Badge tone={tone}>{RETURN_STATUS[step].label}</Badge>
          </li>
        );
      })}
    </ol>
  );
}
