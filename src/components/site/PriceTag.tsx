import { getBusiness } from "@/lib/business-settings";
import { formatDollars } from "@/lib/money";

export function SampleMark() {
  return <span className="rounded bg-kraft-light px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-kraft-ink">Sample price</span>;
}

export function priceLabel(amount: number): string {
  return amount === 0 ? "No extra fee" : formatDollars(amount);
}

/** "starting at" price with a sample marker while the business facts are placeholders. */
export async function PriceTag({ amount }: { amount: number }) {
  const { isSample } = await getBusiness();
  return (
    <span className="flex flex-none flex-col items-end gap-1 text-right leading-tight">
      {amount === 0 ? (
        <span className="font-display text-lg font-extrabold text-navy">{priceLabel(amount)}</span>
      ) : (
        <>
          <span className="text-xs text-ink-muted">starting at</span>
          <span className="font-display text-xl font-extrabold text-navy">{priceLabel(amount)}</span>
        </>
      )}
      {isSample && <SampleMark />}
    </span>
  );
}
