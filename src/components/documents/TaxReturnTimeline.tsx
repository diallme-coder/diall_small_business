import type { ReturnStatus } from "@prisma/client";
import { RETURN_STATUS } from "@/lib/status-display";

const STEPS: ReturnStatus[] = ["DOCUMENTS_NEEDED", "IN_PREPARATION", "READY_FOR_REVIEW", "FILED"];

/** Read-only progress line. The last step is Accepted, or Rejected when the return was turned down. */
export function TaxReturnTimeline({ status }: { status: ReturnStatus }) {
  const steps = [...STEPS, status === "REJECTED" ? "REJECTED" : "ACCEPTED"] as ReturnStatus[];
  const currentIndex = steps.indexOf(status);
  return (
    <ol className="flex flex-wrap gap-2 text-sm">
      {steps.map((step, index) => {
        const reached = index <= currentIndex;
        const tone = !reached ? "bg-slate-100 text-ink-muted" : step === "REJECTED" ? "bg-red-100 text-red-900" : "bg-green-100 text-green-900";
        return (
          <li key={step} aria-current={index === currentIndex ? "step" : undefined} className={`rounded-full px-3 py-1 font-medium ${tone} ${index === currentIndex ? "ring-2 ring-navy" : ""}`}>
            {RETURN_STATUS[step].label}
          </li>
        );
      })}
    </ol>
  );
}
