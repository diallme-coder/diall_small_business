"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveFilledForm } from "@/app/actions/workplace";
import { Button, Card, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { fieldsByPage, type FormField, type FormValues } from "@/lib/form-fields";

type Props = {
  templateId: string;
  /** Set when updating a saved form (option 2); missing for a new one (option 1). */
  form?: { id: string; version: number };
  customerId?: string;
  initialTitle: string;
  fields: FormField[];
  initialValues: FormValues;
  /** Values the customer, business and date sources give now, for "Fill in again". */
  prefill: FormValues;
};

export function FormFiller({ templateId, form, customerId, initialTitle, fields, initialValues, prefill }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [saved, setSaved] = useState({ title: initialTitle, values: initialValues });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [filter, setFilter] = useState("");
  const groups = useMemo(() => fieldsByPage(fields), [fields]);
  const dirty = title !== saved.title || JSON.stringify(values) !== JSON.stringify(saved.values);
  const sourced = fields.filter((f) => f.source && prefill[f.name] !== undefined && prefill[f.name] !== "" && prefill[f.name] !== values[f.name]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (name: string, value: string | boolean) => setValues((v) => ({ ...v, [name]: value }));

  async function save() {
    setPending(true);
    setMessage(null);
    const result = await saveFilledForm({ formId: form?.id, expectedVersion: form?.version, templateId, customerId, title, values });
    setPending(false);
    if (!result.ok) return setMessage({ tone: "danger", text: result.error });
    setSaved({ title, values });
    setMessage({ tone: "success", text: result.message ?? "Saved." });
    // The saved-form page shows the new version and a "saved" notice.
    if (result.data) router.replace(`/admin/workplace/forms/${result.data.id}?saved=${result.data.version}`);
  }

  const needle = filter.trim().toLowerCase();
  const visible = (f: FormField) => !needle || f.label.toLowerCase().includes(needle) || String(values[f.name] ?? "").toLowerCase().includes(needle);

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_16rem]">
          <Field id="form-title" label="Title of this saved form" required hint="For example: W-7 for Jane Doe, 2026">
            <Input id="form-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
          </Field>
          <Field id="form-filter" label="Find a field">
            <Input id="form-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Type a label" />
          </Field>
        </div>
        {sourced.length > 0 && (
          <p className="text-sm text-ink-muted">
            {sourced.length} field{sourced.length === 1 ? " differs" : "s differ"} from the customer record or business details.{" "}
            <button type="button" className="font-semibold text-navy underline" onClick={() => setValues((v) => ({ ...v, ...Object.fromEntries(sourced.map((f) => [f.name, prefill[f.name]!])) }))}>
              Fill them in again
            </button>
          </p>
        )}
      </Card>

      {groups.map((group) => {
        const shown = group.fields.filter(visible);
        if (shown.length === 0) return null;
        return (
          <Card key={group.page ?? "other"} className="space-y-4">
            <h2 className="text-lg font-bold text-ink">{group.page ? `Page ${group.page}` : "Other fields"}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {shown.map((f) => {
                const id = `f-${f.name}`;
                const value = values[f.name];
                const wide = f.multiline ? "sm:col-span-2" : "";
                if (f.kind === "checkbox") {
                  return (
                    <label key={f.name} className={`flex min-h-11 items-center gap-3 text-ink ${wide}`}>
                      <input type="checkbox" className="size-5" checked={value === true} onChange={(e) => set(f.name, e.target.checked)} />
                      {f.label}
                    </label>
                  );
                }
                if (f.kind === "dropdown" || f.kind === "radio") {
                  return (
                    <Field key={f.name} id={id} label={f.label}>
                      <Select id={id} value={typeof value === "string" ? value : ""} onChange={(e) => set(f.name, e.target.value)}>
                        <option value="">Not chosen</option>
                        {f.options.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  );
                }
                return (
                  <div key={f.name} className={wide}>
                    <Field id={id} label={f.label} hint={f.maxLength ? `Up to ${f.maxLength} characters` : undefined}>
                      {f.multiline ? (
                        <Textarea id={id} rows={3} value={typeof value === "string" ? value : ""} maxLength={f.maxLength ?? undefined} onChange={(e) => set(f.name, e.target.value)} />
                      ) : (
                        <Input id={id} value={typeof value === "string" ? value : ""} maxLength={f.maxLength ?? undefined} onChange={(e) => set(f.name, e.target.value)} />
                      )}
                    </Field>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-4 border-t border-line bg-mist/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <Button type="button" size="lg" disabled={pending || !title.trim()} onClick={save}>
          {pending ? "Saving…" : form ? `Save as version ${form.version + 1}` : "Save form"}
        </Button>
        {dirty ? <span className="text-sm font-medium text-amber-800">Unsaved changes</span> : <span className="text-sm text-ink-muted">All changes saved</span>}
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </div>
    </div>
  );
}
