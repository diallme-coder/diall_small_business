"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createGuestLinkAction, revokeGuestLinkAction } from "@/app/actions/guest-links";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { Badge, Button, Field, Input, Select } from "@/components/ui";
import { GUEST_LINK_DAY_OPTIONS, DEFAULT_GUEST_LINK_DAYS } from "@/lib/guest-link-rules";

type CreatedGuestLink = { url: string; expiresAt: string };

export type GuestLinkRow = {
  id: string;
  tokenHint: string;
  createdAt: string;
  expiresAt: string;
  lastUsedAt: string | null;
  createdBy: string;
};

function dayLabel(days: number) {
  return `${days} ${days === 1 ? "day" : "days"}${days === DEFAULT_GUEST_LINK_DAYS ? " (default)" : ""}`;
}

export function GuestLinkManager({ customerId, invoiceId, links }: { customerId: string; invoiceId?: string; links: GuestLinkRow[] }) {
  const router = useRouter();
  const [days, setDays] = useState(String(DEFAULT_GUEST_LINK_DAYS));
  const [copied, setCopied] = useState(false);
  const create = useActionRunner(createGuestLinkAction);
  const revoke = useActionRunner(revokeGuestLinkAction);
  const created = create.result?.ok ? (create.result.data as CreatedGuestLink) : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCopied(false);
    create.run({ customerId, days: Number(days), ...(invoiceId ? { invoiceId } : {}) }, () => router.refresh());
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function revokeLink(link: GuestLinkRow) {
    if (!window.confirm("Revoke this secure link? It will stop working immediately.")) return;
    revoke.run({ linkId: link.id }, () => router.refresh());
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-muted">
        Use this for a customer who does not have an online account. Anyone with the link can pay the customer&rsquo;s
        open invoices and upload tax documents until it expires. Send it only to the customer.
      </p>

      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Field id={`guest-link-days-${customerId}`} label="Link expires after">
          <Select
            id={`guest-link-days-${customerId}`}
            value={days}
            onChange={(event) => setDays(event.target.value)}
            disabled={create.pending}
          >
            {GUEST_LINK_DAY_OPTIONS.map((option) => (
              <option key={option} value={option}>{dayLabel(option)}</option>
            ))}
          </Select>
        </Field>
        <Button type="submit" disabled={create.pending}>
          {create.pending ? "Creating…" : "Create secure link"}
        </Button>
      </form>

      {create.result && !create.result.ok && <ActionNotice result={create.result} />}

      {created && (
        <div className="space-y-2 rounded-lg border border-green-200 bg-green-50 p-3">
          <p className="text-sm font-semibold text-green-950">Copy this link now. It is not shown again.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              readOnly
              value={created.url}
              aria-label="New secure link"
              className="min-w-0 flex-1 font-mono text-sm"
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button type="button" variant="secondary" size="sm" onClick={() => void copy(created.url)}>
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="text-sm text-green-950">
            Expires {new Date(created.expiresAt).toLocaleString("en-US", { timeZone: "America/New_York" })} (New York time).
          </p>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold text-ink">Active links</h3>
        {links.length === 0 ? (
          <p className="mt-1 text-sm text-ink-muted">No active links for this customer.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
            {links.map((link) => (
              <li key={link.id} className="flex flex-wrap items-start justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                    <span className="font-mono">…{link.tokenHint}</span>
                    <Badge tone="success">Active</Badge>
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Expires {link.expiresAt} · created {link.createdAt} by {link.createdBy}
                  </p>
                  <p className="text-sm text-ink-muted">
                    {link.lastUsedAt ? `Last used ${link.lastUsedAt}` : "Not used yet"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={revoke.pending}
                  onClick={() => revokeLink(link)}
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2"><ActionNotice result={revoke.result} /></div>
      </div>
    </div>
  );
}
