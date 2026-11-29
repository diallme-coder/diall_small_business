"use client";

import { useState } from "react";
import { setTemplateArchived, updateTemplate } from "@/app/actions/workplace";
import { Button, Card, Field, Input, Select, TableWrap } from "@/components/ui";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";
import { PREFILL_SOURCES, type FormField, type PrefillSource } from "@/lib/form-fields";

type Props = { id: string; name: string; description: string; archived: boolean; fields: FormField[] };

const KIND_LABEL = { text: "Text", checkbox: "Checkbox", dropdown: "List", radio: "Choice" } as const;

/** Admins set what each field is called, what fills it in ahead of time, and which fields staff see. */
export function TemplateEditor({ id, name: initialName, description: initialDescription, archived, fields: initialFields }: Props) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [fields, setFields] = useState(initialFields);
  const [filter, setFilter] = useState("");
  const save = useActionRunner(updateTemplate);
  const archive = useActionRunner(setTemplateArchived);
  const patch = (fieldName: string, change: Partial<FormField>) => setFields((list) => list.map((f) => (f.name === fieldName ? { ...f, ...change } : f)));
  const needle = filter.trim().toLowerCase();
  const shown = fields.filter((f) => !needle || f.label.toLowerCase().includes(needle) || f.name.toLowerCase().includes(needle));
  const prefilled = fields.filter((f) => f.source || f.defaultValue).length;

  function submit() {
    save.run({ id, name, description, fields: fields.map((f) => ({ name: f.name, label: f.label, source: f.source, defaultValue: f.defaultValue, hidden: f.hidden })) });
  }

  return (
    <div className="space-y-6">
      <Card className="grid gap-4 sm:grid-cols-2">
        <Field id="tpl-name" label="Form name" required error={fieldError(save.result, "name")}>
          <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </Field>
        <Field id="tpl-desc" label="Short description">
          <Input id="tpl-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Fields ({fields.length})</h2>
            <p className="text-sm text-ink-muted">
              {prefilled} fill in ahead of time. Give fields clear labels: staff see these, not the PDF&apos;s internal names. A hidden field keeps its prefilled value but is not shown.
            </p>
          </div>
          <div className="w-64">
            <Field id="tpl-filter" label="Find a field">
              <Input id="tpl-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </Field>
          </div>
        </div>
        <TableWrap>
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="bg-mist text-ink-muted">
              <tr>
                <th scope="col" className="px-3 py-2">Page</th>
                <th scope="col" className="px-3 py-2">Label staff see</th>
                <th scope="col" className="px-3 py-2">Type</th>
                <th scope="col" className="px-3 py-2">Fills in from</th>
                <th scope="col" className="px-3 py-2">Default answer</th>
                <th scope="col" className="px-3 py-2">Hidden</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((f) => (
                <tr key={f.name} className="align-top">
                  <td className="px-3 py-2 text-ink-muted">{f.page ?? "?"}</td>
                  <td className="px-3 py-2">
                    <Input aria-label={`Label for ${f.name}`} value={f.label} onChange={(e) => patch(f.name, { label: e.target.value })} maxLength={120} />
                    <p className="mt-1 break-all text-[11px] text-ink-muted">PDF name: {f.name}</p>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{KIND_LABEL[f.kind]}</td>
                  <td className="px-3 py-2">
                    {f.kind === "text" ? (
                      <Select aria-label={`Source for ${f.label}`} value={f.source} onChange={(e) => patch(f.name, { source: e.target.value as PrefillSource })}>
                        {(Object.keys(PREFILL_SOURCES) as PrefillSource[]).map((s) => (
                          <option key={s} value={s}>
                            {PREFILL_SOURCES[s]}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <span className="text-ink-muted">Default answer only</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {f.kind === "dropdown" || f.kind === "radio" ? (
                      <Select aria-label={`Default for ${f.label}`} value={f.defaultValue} onChange={(e) => patch(f.name, { defaultValue: e.target.value })}>
                        <option value="">None</option>
                        {f.options.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </Select>
                    ) : f.kind === "checkbox" ? (
                      <label className="flex items-center gap-2">
                        <input type="checkbox" className="size-5" checked={f.defaultValue === "yes"} onChange={(e) => patch(f.name, { defaultValue: e.target.checked ? "yes" : "" })} />
                        Ticked
                      </label>
                    ) : (
                      <Input aria-label={`Default for ${f.label}`} value={f.defaultValue} onChange={(e) => patch(f.name, { defaultValue: e.target.value })} maxLength={f.maxLength ?? 500} placeholder="Used when the source is empty" />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <input type="checkbox" className="size-5" aria-label={`Hide ${f.label}`} checked={f.hidden} onChange={(e) => patch(f.name, { hidden: e.target.checked })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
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
