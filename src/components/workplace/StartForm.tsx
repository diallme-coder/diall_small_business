"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Input } from "@/components/ui";

export type StartFormTemplate = { id: string; name: string; description: string | null; fields: number; pages: number };
export type StartFormCustomer = { id: string; name: string; email: string | null };

const MAX_MATCHES = 8;

/**
 * The Workplace's main job in one place: pick the customer once (searchable), pick the form, start.
 * Their details are filled in on the next page.
 */
export function StartForm({ templates, customers }: { templates: StartFormTemplate[]; customers: StartFormCustomer[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const [templateId, setTemplateId] = useState<string>(templates.length === 1 ? templates[0]!.id : "");
  const [starting, setStarting] = useState(false);

  const needle = query.trim().toLowerCase();
  const matches = needle ? customers.filter((c) => c.name.toLowerCase().includes(needle) || (c.email ?? "").toLowerCase().includes(needle)).slice(0, MAX_MATCHES) : [];
  const chosen = customers.find((c) => c.id === customerId);

  function start() {
    if (!templateId) return;
    setStarting(true);
    const params = new URLSearchParams({ template: templateId });
    if (customerId) params.set("customer", customerId);
    router.push(`/admin/workplace/new?${params}`);
  }

  return (
    <Card className="space-y-6">
      <h2 className="text-xl font-bold text-ink">Start a form</h2>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">
          <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-navy text-xs text-white">1</span>
          Customer
        </legend>
        {chosen ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-navy bg-navy-50 px-4 py-3">
            <div className="flex-1">
              <p className="font-semibold text-ink">{chosen.name}</p>
              {chosen.email && <p className="text-sm text-ink-muted">{chosen.email}</p>}
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setCustomerId("")}>
              Change
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Input
              type="search"
              aria-label="Search customers by name or email"
              placeholder="Search by name or email"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            {needle && (
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line" aria-label="Matching customers">
                {matches.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full flex-wrap items-baseline gap-x-2 px-4 py-2 text-left hover:bg-navy-50 focus-visible:bg-navy-50"
                      onClick={() => {
                        setCustomerId(c.id);
                        setQuery("");
                      }}
                    >
                      <span className="font-semibold text-ink">{c.name}</span>
                      {c.email && <span className="text-sm text-ink-muted">{c.email}</span>}
                    </button>
                  </li>
                ))}
                {matches.length === 0 && <li className="px-4 py-3 text-sm text-ink-muted">No customer matches “{query.trim()}”. Add them under Customers first.</li>}
              </ul>
            )}
            <p className="text-sm text-ink-muted">Optional. Without a customer, only your business details, today&apos;s date and default answers are filled in.</p>
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">
          <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-navy text-xs text-white">2</span>
          Form
        </legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <label
              key={t.id}
              className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${templateId === t.id ? "border-navy bg-navy-50 ring-1 ring-navy" : "border-line hover:border-navy"}`}
            >
              <input type="radio" name="start-template" className="mt-1 size-5 flex-none" checked={templateId === t.id} onChange={() => setTemplateId(t.id)} />
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{t.name}</span>
                {t.description && <span className="block text-sm text-ink-muted">{t.description}</span>}
                <span className="mt-1 block text-xs text-ink-muted">
                  {t.fields} fields · {t.pages} page{t.pages === 1 ? "" : "s"} ·{" "}
                  <a href={`/api/workplace/templates/${t.id}/file`} target="_blank" rel="noopener" className="font-semibold text-navy underline" onClick={(e) => e.stopPropagation()}>
                    blank PDF
                  </a>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4">
        <Button type="button" size="lg" disabled={!templateId || starting} onClick={start}>
          {starting ? "Opening…" : "Fill out form"}
        </Button>
        <p className="text-sm text-ink-muted">
          {templateId ? `${templates.find((t) => t.id === templateId)?.name}${chosen ? ` for ${chosen.name}` : ", no customer"}` : "Choose a form to continue."}
        </p>
      </div>
    </Card>
  );
}
