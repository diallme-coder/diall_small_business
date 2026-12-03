"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createInvoiceAction } from "@/app/actions/billing";
import { Button, Card, Field, Input, Notice, Select } from "@/components/ui";
import { FEE_LABEL, LINE_KINDS, formatTaxRatePercent, invoiceTotals, kindFeeLabel, parseTaxRatePercent, summarize, taxMarker } from "@/lib/billing";
import { formatCents, parseDollarsToCents } from "@/lib/money";
import { LINE_KIND } from "@/lib/status-display";
import type { LineKind } from "@prisma/client";

export type CustomerOption = { id: string; name: string; detail: string };

type Draft = { key: number; kind: LineKind; description: string; quantity: string; unitPrice: string };
type Settlement = "SEND" | "CASH" | "CARD_IN_STORE";

const SETTLEMENT_LABEL: Record<Settlement, string> = {
  SEND: "Send to customer to pay online",
  CASH: "Paid in store - cash",
  CARD_IN_STORE: "Paid in store - card",
};

const emptyDraft = (key: number): Draft => ({ key, kind: "TAX_SERVICE", description: "", quantity: "1", unitPrice: "" });

function parseDraft(draft: Draft) {
  const quantity = /^\d{1,3}$/.test(draft.quantity.trim()) ? Number(draft.quantity) : 0;
  return { kind: draft.kind, description: draft.description.trim(), quantity, unitAmountCents: parseDollarsToCents(draft.unitPrice) ?? 0 };
}

export function InvoiceForm({ customers }: { customers: CustomerOption[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [settlement, setSettlement] = useState<Settlement>("SEND");
  const [drafts, setDrafts] = useState<Draft[]>([emptyDraft(1)]);
  const [nextKey, setNextKey] = useState(2);
  const [taxRate, setTaxRate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const found = needle ? customers.filter((c) => `${c.name} ${c.detail}`.toLowerCase().includes(needle)) : customers;
    const selected = customers.find((c) => c.id === customerId);
    return selected && !found.includes(selected) ? [selected, ...found] : found;
  }, [customers, search, customerId]);

  const parsed = drafts.map(parseDraft);
  // Preview only: the server recomputes the rate and every total from the line items.
  const summary = summarize(parsed);
  const ratePpm = parseTaxRatePercent(taxRate.trim() || "0");
  const totals = ratePpm === null ? null : invoiceTotals(parsed, ratePpm);

  function updateDraft(key: number, patch: Partial<Draft>) {
    setDrafts((current) => current.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  }

  function validate(): string | null {
    if (!customerId) return "Choose a customer.";
    const bad = parsed.findIndex((p) => !p.description || p.quantity < 1 || p.unitAmountCents < 1);
    if (bad >= 0) return `Line ${bad + 1}: add a description, a whole-number quantity and a price above $0.00.`;
    if (ratePpm === null) return "Enter a sales tax rate between 0 and 100, with up to three decimals.";
    return null;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    setError(null);
    startTransition(async () => {
      const result = await createInvoiceAction({ customerId, settlement, taxRatePercent: taxRate, items: parsed });
      if (result.ok) router.push(`/admin/billing/${result.data.id}`);
      else setError(result.error);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Customer</h2>
        <Field id="customer-search" label="Search customers" hint="Type a name, email or phone number.">
          <Input id="customer-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
        </Field>
        <Field id="customer" label="Customer" required>
          <Select id="customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
            <option value="">Choose a customer ({matches.length} shown)</option>
            {matches.map((c) => (
              <option key={c.id} value={c.id}>{c.name}{c.detail ? ` - ${c.detail}` : ""}</option>
            ))}
          </Select>
        </Field>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Line items</h2>
        {drafts.map((draft, index) => (
          <fieldset key={draft.key} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[10rem_1fr_6rem_8rem_auto] sm:items-end">
            <legend className="px-1 text-sm font-semibold text-ink-muted">Line {index + 1}</legend>
            <Field id={`kind-${draft.key}`} label="Type">
              <Select id={`kind-${draft.key}`} value={draft.kind} onChange={(e) => updateDraft(draft.key, { kind: e.target.value as LineKind })}>
                {LINE_KINDS.map((kind) => (
                  <option key={kind} value={kind}>{LINE_KIND[kind].label} ({taxMarker(kind).toLowerCase()})</option>
                ))}
              </Select>
            </Field>
            <Field id={`description-${draft.key}`} label="Description" hint="NYC law: list each tax form and each service on its own line (e.g. Form 1040, Schedule C, E-file).">


              <Input id={`description-${draft.key}`} value={draft.description} maxLength={200} onChange={(e) => updateDraft(draft.key, { description: e.target.value })} />
            </Field>
            <Field id={`quantity-${draft.key}`} label="Qty">
              <Input id={`quantity-${draft.key}`} inputMode="numeric" value={draft.quantity} onChange={(e) => updateDraft(draft.key, { quantity: e.target.value })} />
            </Field>
            <Field id={`price-${draft.key}`} label="Unit price ($)">
              <Input id={`price-${draft.key}`} inputMode="decimal" placeholder="0.00" value={draft.unitPrice} onChange={(e) => updateDraft(draft.key, { unitPrice: e.target.value })} />
            </Field>
            <Button type="button" variant="ghost" disabled={drafts.length === 1} onClick={() => setDrafts((c) => c.filter((d) => d.key !== draft.key))} aria-label={`Remove line ${index + 1}`}>
              Remove
            </Button>
          </fieldset>
        ))}
        <Button
          type="button"
          variant="secondary"
          disabled={drafts.length >= 50}
          onClick={() => {
            setDrafts((c) => [...c, emptyDraft(nextKey)]);
            setNextKey((k) => k + 1);
          }}
        >
          Add line
        </Button>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Totals</h2>
        <Field
          id="tax-rate"
          label="Sales tax rate (%)"
          hint="Printing is taxed; tax preparation, shipping, notary and other charges are not. Leave it empty for no tax."
          error={ratePpm === null ? "Enter a rate between 0 and 100, with up to three decimals." : undefined}
        >
          <Input id="tax-rate" inputMode="decimal" placeholder="8.875" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="max-w-40" />
        </Field>
        <dl className="max-w-sm space-y-1 text-sm" aria-live="polite">
          {LINE_KINDS.filter((kind) => kind === "TAX_SERVICE" || kind === "SHIPPING" || summary.byKind[kind] > 0).map((kind) => (
            <div key={kind} className="flex justify-between">
              <dt>{ratePpm !== null && ratePpm > 0 ? kindFeeLabel(kind) : FEE_LABEL[kind]}</dt>
              <dd className="tabular-nums">{formatCents(summary.byKind[kind])}</dd>
            </div>
          ))}
          {ratePpm !== null && ratePpm > 0 && totals && (
            <>
              <div className="flex justify-between border-t border-line pt-2">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatCents(totals.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Taxable amount</dt>
                <dd className="tabular-nums">{formatCents(totals.taxableCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Sales tax ({formatTaxRatePercent(ratePpm)}%)</dt>
                <dd className="tabular-nums">{formatCents(totals.taxCents)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between border-t border-line pt-2 text-lg font-bold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatCents(totals?.totalCents ?? summary.totalCents)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="space-y-4">
        <Field id="settlement" label="How will this be paid?">
          <Select id="settlement" value={settlement} onChange={(e) => setSettlement(e.target.value as Settlement)}>
            {(Object.keys(SETTLEMENT_LABEL) as Settlement[]).map((s) => <option key={s} value={s}>{SETTLEMENT_LABEL[s]}</option>)}
          </Select>
        </Field>
        {settlement === "SEND" ? (
          <Notice>The invoice appears in the customer&apos;s dashboard, where they can pay online. They need a login that uses the email on their customer record.</Notice>
        ) : (
          <Notice>The invoice is marked paid now and a receipt is issued.</Notice>
        )}
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : settlement === "SEND" ? "Create and send invoice" : "Create invoice and record payment"}
        </Button>
      </Card>
    </form>
  );
}
