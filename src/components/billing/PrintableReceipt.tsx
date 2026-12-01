import { getBusiness } from "@/lib/business-settings";
import { FEE_LABEL, detailRows, type ReceiptData } from "@/lib/billing";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { formatCents } from "@/lib/money";

// Printing shows only the receipt, hiding the site header and dashboard navigation around it.
const printCss = `
@media print {
  body * { visibility: hidden; }
  .printable-receipt, .printable-receipt * { visibility: visible; }
  .printable-receipt { position: absolute; left: 0; top: 0; width: 100%; border: 0; box-shadow: none; }
  @page { margin: 0.6in; }
}`;

export async function PrintableReceipt({ data }: { data: ReceiptData }) {
  const business = await getBusiness();
  const money = (cents: number) => formatCents(cents, data.currency);
  const { summary } = data;
  return (
    <article className="printable-receipt mx-auto max-w-3xl rounded-xl border border-line bg-white p-6 text-ink shadow-sm sm:p-10" aria-label={`${data.title} ${data.number}`}>
      <style>{printCss}</style>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="text-xl font-bold">{business.name}</p>
          <p className="text-sm text-ink-muted">{business.fullAddress}</p>
          <p className="text-sm text-ink-muted">{business.phone}</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold uppercase">{data.title}</p>
          <p className="text-sm font-semibold">No. {data.number}</p>
        </div>
      </header>

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        {detailRows(data).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-ink-muted">{label}</dt>
            <dd className={label === "Customer Name" ? "font-semibold" : undefined}>{value}</dd>
          </div>
        ))}
      </dl>

      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
            <th scope="col" className="py-2 pr-2 font-semibold">Description</th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">Qty</th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">Unit</th>
            <th scope="col" className="py-2 pl-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {data.lines.map((line, index) => (
            <tr key={index} className="border-b border-line/60 align-top">
              <td className="py-2 pr-2">{line.description}</td>
              <td className="px-2 py-2 text-right tabular-nums">{line.quantity}</td>
              <td className="px-2 py-2 text-right tabular-nums">{money(line.unitAmountCents)}</td>
              <td className="py-2 pl-2 text-right tabular-nums">{money(line.totalCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto w-full max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><dt>{FEE_LABEL.TAX_SERVICE}</dt><dd className="tabular-nums">{money(summary.taxServiceCents)}</dd></div>
        <div className="flex justify-between"><dt>{FEE_LABEL.SHIPPING}</dt><dd className="tabular-nums">{money(summary.shippingCents)}</dd></div>
        {summary.otherCents > 0 && (
          <div className="flex justify-between"><dt>Other Charges</dt><dd className="tabular-nums">{money(summary.otherCents)}</dd></div>
        )}
        <div className="flex justify-between border-t border-line pt-2 text-lg font-bold"><dt>Total Amount</dt><dd className="tabular-nums">{money(summary.totalCents)}</dd></div>
      </dl>

      <footer className="mt-8">
        <p className="font-semibold">Thank you for your business!</p>
        <p className="mt-3 text-xs text-ink-muted">{DISCLAIMERS.tax}</p>
      </footer>
    </article>
  );
}
