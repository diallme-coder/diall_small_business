"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveFilledForm } from "@/app/actions/workplace";
import { Badge, Button, Card, Input, Notice, Select, Textarea } from "@/components/ui";
import { fieldsByPage, type FormField, type FormValues } from "@/lib/form-fields";

type Props = {
  templateId: string;
  /** Set when updating a saved form (option 2); missing for a new one (option 1). */
  form?: { id: string; version: number };
  customerId?: string;
  initialTitle: string;
  fields: FormField[];
  initialValues: FormValues;
  /** Values the customer, business and date sources give now, for "Fill in again" and the "Prefilled" mark. */
  prefill: FormValues;
};

/** Choices with this many options or fewer show as radio buttons, so every option is visible. */
const MAX_RADIO_OPTIONS = 5;

const isFilled = (v: string | boolean | undefined) => v !== undefined && v !== "" && v !== false;
const pageAnchor = (page: number | null) => `page-${page ?? "other"}`;

/** Narrow inputs for short answers (ZIP, state, initials); wide ones for everything else. */
function widthFor(f: FormField): string {
  if (f.multiline) return "w-full";
  if (f.maxLength && f.maxLength <= 12) return "sm:w-48!";
  if (f.maxLength && f.maxLength <= 40) return "sm:max-w-md";
  return "w-full";
}

export function FormFiller({ templateId, form, customerId, initialTitle, fields, initialValues, prefill }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [saved, setSaved] = useState({ title: initialTitle, values: initialValues });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [filter, setFilter] = useState("");
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const groups = useMemo(() => fieldsByPage(fields), [fields]);
  const dirty = title !== saved.title || JSON.stringify(values) !== JSON.stringify(saved.values);
  const changedFromRecord = fields.filter((f) => f.source && isFilled(prefill[f.name]) && prefill[f.name] !== values[f.name]);
  const filledCount = fields.filter((f) => isFilled(values[f.name])).length;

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
  const visible = (f: FormField) =>
    (!onlyEmpty || !isFilled(values[f.name])) && (!needle || f.label.toLowerCase().includes(needle) || String(values[f.name] ?? "").toLowerCase().includes(needle));
  const prefilledNow = (f: FormField) => (Boolean(f.source) || Boolean(f.defaultValue)) && isFilled(values[f.name]) && values[f.name] === prefill[f.name];

  const saveState = dirty ? (
    <span className="text-sm font-medium text-amber-800">Unsaved changes</span>
  ) : form ? (
    <span className="text-sm text-ink-muted">All changes saved</span>
  ) : (
    <span className="text-sm text-ink-muted">Not saved yet</span>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]">
      {/* Page jump list with progress, so a 7-page form is easy to move around. */}
      <nav aria-label="Pages of this form" className="hidden lg:block">
        <ol className="sticky top-6 space-y-1 text-sm">
          {groups.map((g) => {
            const filled = g.fields.filter((f) => isFilled(values[f.name])).length;
            const done = filled === g.fields.length;
            return (
              <li key={pageAnchor(g.page)}>
                <a href={`#${pageAnchor(g.page)}`} className="flex items-center justify-between rounded-lg px-3 py-2 font-semibold text-navy hover:bg-navy-50">
                  <span>{g.page ? `Page ${g.page}` : "Other"}</span>
                  <span className={done ? "text-green-800" : "font-normal text-ink-muted"}>
                    {filled}/{g.fields.length}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="min-w-0 space-y-6">
        <Card className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="form-title" className="block text-sm font-semibold text-ink">
              Title of this saved form <span className="text-red-700">*</span>
            </label>
            <Input id="form-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} aria-describedby="form-title-hint" />
            <p id="form-title-hint" className="text-sm text-ink-muted">
              Staff find the form by this title later. For example: W-7 for Jane Doe, 2026
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4 border-t border-line pt-4">
            <div className="min-w-56 flex-1 space-y-1.5">
              <label htmlFor="form-filter" className="block text-sm font-semibold text-ink">
                Find a field
              </label>
              <Input id="form-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Type part of a label or answer" />
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="size-5" checked={onlyEmpty} onChange={(e) => setOnlyEmpty(e.target.checked)} />
              Only empty fields
            </label>
          </div>
          {changedFromRecord.length > 0 && (
            <p className="text-sm text-ink-muted">
              {changedFromRecord.length} field{changedFromRecord.length === 1 ? " differs" : "s differ"} from the customer record or business details.{" "}
              <button
                type="button"
                className="font-semibold text-navy underline"
                onClick={() => setValues((v) => ({ ...v, ...Object.fromEntries(changedFromRecord.map((f) => [f.name, prefill[f.name]!])) }))}
              >
                Fill them in again
              </button>
            </p>
          )}
        </Card>

        {groups.map((group) => {
          const shown = group.fields.filter(visible);
          if (shown.length === 0) return null;
          return (
            <Card key={pageAnchor(group.page)} id={pageAnchor(group.page)} className="scroll-mt-6 space-y-5">
              <h2 className="text-lg font-bold text-ink">{group.page ? `Page ${group.page}` : "Other fields"}</h2>
              <div className="space-y-5">
                {shown.map((f) => (
                  <FieldInput
                    key={f.name}
                    field={f}
                    position={`${group.page ? `Page ${group.page}` : "Other"} · box ${group.fields.indexOf(f) + 1} of ${group.fields.length}`}
                    value={values[f.name]}
                    prefilled={prefilledNow(f)}
                    onChange={(v) => set(f.name, v)}
                  />
                ))}
              </div>
            </Card>
          );
        })}
        {groups.every((g) => g.fields.filter(visible).length === 0) && (
          <Card>
            <p className="text-ink-muted">No fields match. Clear the search{onlyEmpty ? " or untick “Only empty fields”" : ""} to see them all.</p>
          </Card>
        )}

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-mist/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <Button type="button" size="lg" disabled={pending || !title.trim()} onClick={save}>
            {pending ? "Saving…" : form ? `Save as version ${form.version + 1}` : "Save form"}
          </Button>
          <div className="flex flex-col">
            {saveState}
            <span className="text-sm text-ink-muted">
              {filledCount} of {fields.length} fields filled
            </span>
          </div>
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
        </div>
      </div>
    </div>
  );
}

type FieldInputProps = {
  field: FormField;
  /** Where the box sits on the form, e.g. "Page 2 · box 5 of 32", so staff can find it on the PDF. */
  position: string;
  value: string | boolean | undefined;
  prefilled: boolean;
  onChange: (value: string | boolean) => void;
};

/** One form field: a persistent label, a "Prefilled" mark staff should check, and a character count where the PDF has a limit. */
function FieldInput({ field: f, position, value, prefilled, onChange }: FieldInputProps) {
  const id = `f-${f.name}`;
  const text = typeof value === "string" ? value : "";
  const mark = prefilled ? <Badge tone="info">Prefilled</Badge> : null;
  const where = <span className="text-xs font-normal text-ink-muted">{position}</span>;

  if (f.kind === "checkbox") {
    return (
      <label className="flex min-h-11 items-center gap-3 text-ink">
        <input id={id} type="checkbox" className="size-5 flex-none" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        <span>{f.label}</span>
        {mark}
        {where}
      </label>
    );
  }

  if (f.kind === "radio" && f.options.length <= MAX_RADIO_OPTIONS) {
    return (
      <fieldset className="space-y-1.5">
        <legend className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
          {f.label} {mark} {where}
        </legend>
        <div className="flex flex-wrap gap-x-5">
          {["", ...f.options].map((o) => (
            <label key={o || "none"} className="flex min-h-11 items-center gap-2 text-ink">
              <input type="radio" name={id} className="size-5" checked={text === o} onChange={() => onChange(o)} />
              {o || <span className="text-ink-muted">Not chosen</span>}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  const label = (
    <div className="flex items-end justify-between gap-3">
      <label htmlFor={id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
        {f.label} {mark} {where}
      </label>
      {f.kind === "text" && f.maxLength && (
        <span id={`${id}-count`} className={`flex-none text-xs tabular-nums ${text.length >= f.maxLength ? "font-semibold text-amber-800" : "text-ink-muted"}`}>
          {text.length}/{f.maxLength}
        </span>
      )}
    </div>
  );

  if (f.kind === "dropdown" || f.kind === "radio") {
    return (
      <div className="space-y-1.5">
        {label}
        <Select id={id} className="w-full sm:max-w-md" value={text} onChange={(e) => onChange(e.target.value)}>
          <option value="">Not chosen</option>
          {f.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Select>
      </div>
    );
  }

  const described = f.maxLength ? `${id}-count` : undefined;
  return (
    <div className="space-y-1.5">
      {label}
      {f.multiline ? (
        <Textarea id={id} rows={3} className="w-full" value={text} maxLength={f.maxLength ?? undefined} aria-describedby={described} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input id={id} className={widthFor(f)} value={text} maxLength={f.maxLength ?? undefined} aria-describedby={described} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
