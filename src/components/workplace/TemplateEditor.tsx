"use client";

import { useMemo, useState } from "react";
import { redetectTemplateFields, setTemplateArchived, updateTemplate } from "@/app/actions/workplace";
import { Badge, Button, Card, Field, Input, Select } from "@/components/ui";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";
import { fieldsByPage, PREFILL_SOURCES, type FormField, type PrefillSource } from "@/lib/form-fields";

type Props = { id: string; name: string; description: string; archived: boolean; fields: FormField[] };

const KIND_LABEL = { text: "Text", checkbox: "Checkbox", dropdown: "List", radio: "Choice" } as const;
const VIEWS = { all: "All fields", prefilled: "Fill in ahead", hidden: "Hidden" } as const;
type View = keyof typeof VIEWS;

const fillsInAhead = (f: FormField) => Boolean(f.source || f.defaultValue);

/** Admins set what each field is called, what fills it in ahead of time, and which fields staff see. */
export function TemplateEditor({ id, name: initialName, description: initialDescription, archived, fields: initialFields }: Props) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [fields, setFields] = useState(initialFields);
  const [filter, setFilter] = useState("");
  const [view, setView] = useState<View>("all");
  const [confirmRedetect, setConfirmRedetect] = useState(false);
  const save = useActionRunner(updateTemplate);
  const archive = useActionRunner(setTemplateArchived);
  const redetect = useActionRunner(redetectTemplateFields);
  const patch = (fieldName: string, change: Partial<FormField>) => setFields((list) => list.map((f) => (f.name === fieldName ? { ...f, ...change } : f)));

  const needle = filter.trim().toLowerCase();
  const matches = (f: FormField) =>
    (view === "all" || (view === "prefilled" ? fillsInAhead(f) : f.hidden)) && (!needle || f.label.toLowerCase().includes(needle) || f.name.toLowerCase().includes(needle));
  const groups = useMemo(() => fieldsByPage(fields), [fields]);
  const filtering = Boolean(needle) || view !== "all";
  const counts = { all: fields.length, prefilled: fields.filter(fillsInAhead).length, hidden: fields.filter((f) => f.hidden).length };

  function submit() {
    save.run({ id, name, description, fields: fields.map((f) => ({ name: f.name, label: f.label, source: f.source, defaultValue: f.defaultValue, hidden: f.hidden })) });
  }

  return (
    <div className="space-y-6">
      <Card className="grid gap-4 sm:grid-cols-2">
        <Field id="tpl-name" label="Form name" required error={fieldError(save.result, "name")}>
          <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </Field>
        <Field id="tpl-desc" label="Short description" hint="Shown to staff when they choose a form.">
          <Input id="tpl-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-ink">Fields</h2>
          <p className="max-w-3xl text-sm text-ink-muted">
            Staff see the labels, not the PDF&apos;s internal names, so make them clear. “Fills in from” puts the customer&apos;s or your business&apos;s details in ahead of
            time; check long government forms, where the same kind of field can be about someone else (an interpreter, a preparer, other names used).
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-56 flex-1">
            <Field id="tpl-filter" label="Find a field">
              <Input id="tpl-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Label or PDF name" />
            </Field>
          </div>
          <fieldset className="flex flex-wrap gap-1 rounded-lg bg-mist p-1" aria-label="Show">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <label key={v} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-semibold ${view === v ? "bg-white text-navy shadow-sm" : "text-ink-muted"}`}>
                <input type="radio" name="tpl-view" className="sr-only" checked={view === v} onChange={() => setView(v)} />
                {VIEWS[v]} <span className="font-normal">({counts[v]})</span>
              </label>
            ))}
          </fieldset>
        </div>

        <div className="space-y-3">
          {groups.map((group, index) => {
            const shown = group.fields.filter(matches);
            if (shown.length === 0) return null;
            return (
              <details key={group.page ?? "other"} open={filtering || index === 0} className="group rounded-xl border border-line">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 font-semibold text-ink hover:bg-mist">
                  <span>{group.page ? `Page ${group.page}` : "Other fields"}</span>
                  <span className="text-sm font-normal text-ink-muted">
                    {shown.length} field{shown.length === 1 ? "" : "s"} · {shown.filter(fillsInAhead).length} fill in ahead
                    <span aria-hidden className="ml-2 inline-block transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <ul className="divide-y divide-line border-t border-line">
                  {shown.map((f) => (
                    <FieldSettings key={f.name} field={f} onChange={(change) => patch(f.name, change)} />
                  ))}
                </ul>
              </details>
            );
          })}
          {groups.every((g) => g.fields.filter(matches).length === 0) && <p className="text-ink-muted">No fields match.</p>}
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-ink">Detect fields again</h2>
        <p className="max-w-3xl text-sm text-ink-muted">
          Reads the PDF again and replaces every label, prefill, default answer and hidden setting with fresh first guesses. Use it for forms added before the guesses
          improved. Saved forms are not changed.
        </p>
        {confirmRedetect ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="danger" disabled={redetect.pending} onClick={() => redetect.run({ id }, () => window.location.reload())}>
              {redetect.pending ? "Detecting…" : "Yes, replace my field settings"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirmRedetect(false)}>
              Keep them
            </Button>
          </div>
        ) : (
          <Button type="button" variant="secondary" onClick={() => setConfirmRedetect(true)}>
            Detect fields again
          </Button>
        )}
        <ActionNotice result={redetect.result} />
      </Card>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-4 border-t border-line bg-mist/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <Button type="button" size="lg" disabled={save.pending} onClick={submit}>
          {save.pending ? "Saving…" : "Save template"}
        </Button>
        <Button type="button" variant="ghost" disabled={archive.pending} onClick={() => archive.run({ id, archived: !archived })}>
          {archived ? "Restore template" : "Archive template"}
        </Button>
        <ActionNotice result={save.result} />
        <ActionNotice result={archive.result} />
      </div>
    </div>
  );
}

/** One field's settings, laid out to wrap on narrow screens instead of scrolling sideways. */
function FieldSettings({ field: f, onChange }: { field: FormField; onChange: (change: Partial<FormField>) => void }) {
  const idBase = `tpl-${f.name}`;
  return (
    <li className={`grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-start ${f.hidden ? "bg-mist/60" : ""}`}>
      <div className="space-y-1">
        <label htmlFor={`${idBase}-label`} className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Label staff see <Badge>{KIND_LABEL[f.kind]}</Badge>
        </label>
        <Input id={`${idBase}-label`} value={f.label} onChange={(e) => onChange({ label: e.target.value })} maxLength={120} />
        <p className="break-all text-[11px] text-ink-muted">PDF name: {f.name}</p>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${idBase}-source`} className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Fills in from
        </label>
        {f.kind === "text" ? (
          <Select id={`${idBase}-source`} value={f.source} onChange={(e) => onChange({ source: e.target.value as PrefillSource })}>
            {(Object.keys(PREFILL_SOURCES) as PrefillSource[]).map((s) => (
              <option key={s} value={s}>
                {PREFILL_SOURCES[s]}
              </option>
            ))}
          </Select>
        ) : (
          <p className="flex min-h-11 items-center text-sm text-ink-muted">Default answer only</p>
        )}
      </div>
      <div className="space-y-1">
        <label htmlFor={`${idBase}-default`} className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Default answer
        </label>
        {f.kind === "dropdown" || f.kind === "radio" ? (
          <Select id={`${idBase}-default`} value={f.defaultValue} onChange={(e) => onChange({ defaultValue: e.target.value })}>
            <option value="">None</option>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        ) : f.kind === "checkbox" ? (
          <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
            <input id={`${idBase}-default`} type="checkbox" className="size-5" checked={f.defaultValue === "yes"} onChange={(e) => onChange({ defaultValue: e.target.checked ? "yes" : "" })} />
            Ticked
          </label>
        ) : (
          <Input
            id={`${idBase}-default`}
            value={f.defaultValue}
            onChange={(e) => onChange({ defaultValue: e.target.value })}
            maxLength={f.maxLength ?? 500}
            placeholder="When the source is empty"
          />
        )}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink md:mt-5">
        <input type="checkbox" className="size-5" checked={f.hidden} onChange={(e) => onChange({ hidden: e.target.checked })} />
        Hide
      </label>
    </li>
  );
}
