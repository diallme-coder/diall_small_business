import { NYC_TAX_BILL_OF_RIGHTS_URL } from "@/lib/business";
import { DISCLAIMERS } from "@/lib/disclaimers";

/** NYC requires giving tax clients the Consumer Bill of Rights before any tax discussion; link it wherever tax service starts. */
export function TaxRightsNotice() {
  return (
    <div className="rounded-lg border border-line bg-mist p-4 text-sm text-ink-muted">
      <p>
        {DISCLAIMERS.billOfRights}{" "}
        <a className="font-semibold text-navy underline underline-offset-4" href={NYC_TAX_BILL_OF_RIGHTS_URL} target="_blank" rel="noopener noreferrer">
          Read the Consumer Bill of Rights Regarding Tax Preparers<span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        (English, Español, Français and more).
      </p>
      <p className="mt-2">{DISCLAIMERS.audit}</p>
    </div>
  );
}
