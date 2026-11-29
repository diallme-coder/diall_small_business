import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";

/** Shown in place of any Workplace page while an admin has it turned off. */
export function WorkplaceOff({ canTurnOn }: { canTurnOn: boolean }) {
  return (
    <div className="space-y-6">
      <PageHeader title="Workplace" />
      <EmptyState title="The Workplace is turned off">
        {canTurnOn ? (
          <>
            Turn it on under{" "}
            <Link href="/admin/settings" className="font-semibold text-navy underline">
              Business settings → Staff tools
            </Link>
            . Saved forms and templates are kept while it is off.
          </>
        ) : (
          "An admin has turned it off. Ask an admin if you need it."
        )}
      </EmptyState>
    </div>
  );
}
