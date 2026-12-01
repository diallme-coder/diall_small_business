import type { ShipmentStatus } from "@prisma/client";
import { Badge } from "@/components/ui";
import { formatBusinessDateTime } from "@/lib/business-time";
import { NORMAL_STEPS } from "@/lib/niger-shipping";
import { SHIPMENT_STATUS } from "@/lib/status-display";

export type TimelineEvent = { id: string; status: ShipmentStatus; location: string; note: string | null; createdAt: Date; emailedAt?: Date | null };

/** Progress bar across the normal steps; a delay or cancellation is shown as a badge instead. */
export function ShipmentProgress({ status }: { status: ShipmentStatus }) {
  const reached = NORMAL_STEPS.indexOf(status);
  return (
    <ol aria-label="Shipping progress" className="grid grid-cols-5 gap-1.5">
      {NORMAL_STEPS.map((step, i) => {
        const done = reached >= 0 && i <= reached;
        return (
          <li key={step} className="space-y-1.5">
            <span aria-hidden className={`block h-2 rounded-full ${done ? "bg-navy" : "bg-slate-200"}`} />
            <span className={`block text-xs leading-tight ${done ? "font-semibold text-ink" : "text-ink-muted"}`}>
              {SHIPMENT_STATUS[step].label}
              <span className="sr-only">{done ? " (done)" : " (not yet)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Newest update first. `showEmailed` is for staff only. */
export function ShipmentTimeline({ events, showEmailed = false }: { events: ReadonlyArray<TimelineEvent>; showEmailed?: boolean }) {
  const ordered = [...events].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return (
    <ol className="space-y-0">
      {ordered.map((event, i) => {
        const display = SHIPMENT_STATUS[event.status];
        return (
          <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
            {i < ordered.length - 1 && <span aria-hidden className="absolute left-[7px] top-5 h-full w-0.5 bg-slate-200" />}
            <span aria-hidden className={`relative mt-1.5 size-4 shrink-0 rounded-full border-2 ${i === 0 ? "border-navy bg-navy" : "border-slate-300 bg-white"}`} />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={display.tone}>{display.label}</Badge>
                <span className="text-sm text-ink-muted">{formatBusinessDateTime(event.createdAt)}</span>
                {showEmailed && event.emailedAt ? <span className="text-xs text-ink-muted">· emailed</span> : null}
              </div>
              <p className="font-medium text-ink">{event.location}</p>
              {event.note ? <p className="whitespace-pre-line text-ink-muted">{event.note}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
