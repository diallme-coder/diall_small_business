// Workplace form fields: what a template's fillable fields are, how they are labelled, and what
// information fills them in ahead of time. Client-safe and pure, so it is unit tested.
import { z } from "zod";

export type FieldKind = "text" | "checkbox" | "dropdown" | "radio";

/** Where a field's value comes from when a form is started. */
export const PREFILL_SOURCES = {
  "": "Nothing (staff type it)",
  "customer.fullName": "Customer: full name",
  "customer.firstName": "Customer: first name",
  "customer.lastName": "Customer: last name",
  "customer.email": "Customer: email",
  "customer.phone": "Customer: phone",
  "customer.address": "Customer: street address",
  "customer.city": "Customer: city",
  "customer.state": "Customer: state",
  "customer.zip": "Customer: ZIP code",
  "customer.cityStateZip": "Customer: city, state ZIP",
  "business.name": "Business: name",
  "business.phone": "Business: phone",
  "business.email": "Business: email",
  "business.address": "Business: full address",
  "staff.email": "Staff member: email",
  today: "Today's date (MM/DD/YYYY)",
} as const;
export type PrefillSource = keyof typeof PREFILL_SOURCES;
export const PREFILL_SOURCE_KEYS = Object.keys(PREFILL_SOURCES) as PrefillSource[];

export const fieldSchema = z.object({
  name: z.string().min(1).max(300),
  kind: z.enum(["text", "checkbox", "dropdown", "radio"]),
  label: z.string().trim().min(1, "Give the field a label.").max(120),
  options: z.array(z.string().max(200)).max(200).default([]),
  multiline: z.boolean().default(false),
  maxLength: z.number().int().positive().nullable().default(null),
  page: z.number().int().min(1).nullable().default(null),
  source: z.enum(PREFILL_SOURCE_KEYS as [PrefillSource, ...PrefillSource[]]).default(""),
  /** A fixed answer filled in when the form starts ("predefined information"). */
  defaultValue: z.string().max(500).default(""),
  /** Hidden fields keep their default or prefilled value but are not shown to staff. */
  hidden: z.boolean().default(false),
});
export type FormField = z.infer<typeof fieldSchema>;
export const fieldsSchema = z.array(fieldSchema).max(500);

/** "topmostSubform[0].Page1[0].f1_01[0]" → "F1 01"; "first_name" → "First name"; "Pt2Line7_CityOrTown" → "Part 2 line 7 city or town". */
export function labelFromFieldName(name: string): string {
  const last = name.split(".").at(-1) ?? name;
  const words = last
    .replace(/\[\d+\]/g, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/(\d)([a-zA-Z]{3,})/g, "$1 $2") // "2line" → "2 line"
    .replace(/([a-zA-Z]{2,})(\d)/g, "$1 $2") // "Line1a" → "Line 1a" ("f1" stays)
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!words) return name.slice(0, 120);
  const sentence = words[0]!.toUpperCase() + words.slice(1).toLowerCase();
  return sentence.replace(/^Pt (?=\d)/, "Part ").slice(0, 120);
}

/** A first guess at where a field's value comes from, from its name. Admins can change it. */
export function guessSource(name: string, kind: FieldKind): PrefillSource {
  if (kind !== "text") return "";
  const n = ` ${labelFromFieldName(name).toLowerCase()} `;
  const has = (...words: string[]) => words.some((w) => n.includes(` ${w} `) || n.includes(` ${w}`));
  if (has("birth", "dob")) return "";
  if (has("email", "e-mail")) return "customer.email";
  if (has("phone", "telephone", "tel", "mobile", "cell")) return "customer.phone";
  if (has("first name", "firstname", "given name", "fname")) return "customer.firstName";
  if (has("last name", "lastname", "surname", "family name", "lname")) return "customer.lastName";
  if (has("full name") || n.trim() === "name") return "customer.fullName";
  if (has("zip", "postal")) return "customer.zip";
  if (has("city state zip", "city state")) return "customer.cityStateZip";
  if (has("city", "town")) return "customer.city";
  if (n.trim() === "state" || has("state code")) return "customer.state";
  if (has("street", "address")) return "customer.address";
  if (n.trim() === "date" || has("todays date", "today", "date signed", "signature date")) return "today";
  return "";
}

/**
 * Second pass over a whole form's first guesses, in reading order. Long government forms repeat the same
 * kinds of fields for other people, so only the first one is the customer's:
 * - a customer detail fills only the first field that asks for it ("other names used" stays empty);
 * - interpreter fields are never filled; the preparer's phone, email and address are the business's;
 * - barcode fields are hidden; labels that repeat are numbered ("Part 1 checkbox (2 of 3)").
 */
export function refineGuesses(fields: FormField[]): FormField[] {
  const used = new Set<PrefillSource>();
  const refined = fields.map((f) => {
    const n = f.label.toLowerCase();
    if (/bar ?code|pdf ?417/.test(n)) return { ...f, source: "" as const, hidden: true };
    let source = f.source;
    if (/interpreter/.test(n)) source = "";
    else if (/preparer/.test(n)) {
      source =
        source === "customer.phone" ? "business.phone" : source === "customer.email" ? "business.email" : source === "customer.address" ? "business.address" : "";
    } else if (source.startsWith("customer.")) {
      if (used.has(source)) source = "";
      else used.add(source);
    }
    return { ...f, source };
  });
  const totals = new Map<string, number>();
  for (const f of refined) totals.set(f.label, (totals.get(f.label) ?? 0) + 1);
  const seen = new Map<string, number>();
  return refined.map((f) => {
    const total = totals.get(f.label)!;
    if (total < 2) return f;
    const nth = (seen.get(f.label) ?? 0) + 1;
    seen.set(f.label, nth);
    return { ...f, label: `${f.label} (${nth} of ${total})`.slice(0, 120) };
  });
}

export type PrefillData = {
  customer?: { firstName: string; lastName: string; email: string | null; phone: string | null; addressLine: string | null; city: string | null; state: string | null; zip: string | null } | null;
  business: { name: string; phone: string; email: string; fullAddress: string };
  staffEmail: string;
  today: Date;
  timeZone: string;
};

function sourceValue(source: PrefillSource, data: PrefillData): string {
  const c = data.customer;
  switch (source) {
    case "":
      return "";
    case "customer.fullName":
      return c ? `${c.firstName} ${c.lastName}`.trim() : "";
    case "customer.firstName":
      return c?.firstName ?? "";
    case "customer.lastName":
      return c?.lastName ?? "";
    case "customer.email":
      return c?.email ?? "";
    case "customer.phone":
      return c?.phone ?? "";
    case "customer.address":
      return c?.addressLine ?? "";
    case "customer.city":
      return c?.city ?? "";
    case "customer.state":
      return c?.state ?? "";
    case "customer.zip":
      return c?.zip ?? "";
    case "customer.cityStateZip":
      return c ? [c.city, [c.state, c.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "";
    case "business.name":
      return data.business.name;
    case "business.phone":
      return data.business.phone;
    case "business.email":
      return data.business.email;
    case "business.address":
      return data.business.fullAddress;
    case "staff.email":
      return data.staffEmail;
    case "today":
      return new Intl.DateTimeFormat("en-US", { timeZone: data.timeZone, month: "2-digit", day: "2-digit", year: "numeric" }).format(data.today);
  }
}

export type FormValues = Record<string, string | boolean>;

/** The starting values of a new form: each field's source if it has data, else its default answer. */
export function prefillValues(fields: ReadonlyArray<FormField>, data: PrefillData): FormValues {
  const values: FormValues = {};
  for (const f of fields) {
    const fromSource = sourceValue(f.source, data);
    const raw = fromSource || f.defaultValue;
    if (f.kind === "checkbox") values[f.name] = /^(yes|true|on|x|1)$/i.test(raw.trim());
    else if ((f.kind === "dropdown" || f.kind === "radio") && raw && !f.options.includes(raw)) values[f.name] = "";
    else values[f.name] = f.maxLength ? raw.slice(0, f.maxLength) : raw;
  }
  return values;
}

/** Keeps only known fields with values of the right kind and length. Never trusts the browser's values. */
export function cleanValues(fields: ReadonlyArray<FormField>, input: Record<string, unknown>): FormValues {
  const values: FormValues = {};
  for (const f of fields) {
    const v = input[f.name];
    if (f.kind === "checkbox") values[f.name] = v === true || v === "true" || v === "on";
    else {
      const text = typeof v === "string" ? v.replace(/\r\n/g, "\n").slice(0, f.maxLength ?? 5000) : "";
      values[f.name] = (f.kind === "dropdown" || f.kind === "radio") && text && !f.options.includes(text) ? "" : f.multiline ? text : text.replace(/\n/g, " ");
    }
  }
  return values;
}

/** Fields shown in the fill form, grouped by PDF page. */
export function fieldsByPage(fields: ReadonlyArray<FormField>): Array<{ page: number | null; fields: FormField[] }> {
  const groups = new Map<number | null, FormField[]>();
  for (const f of fields) {
    if (f.hidden) continue;
    const list = groups.get(f.page) ?? [];
    list.push(f);
    groups.set(f.page, list);
  }
  return [...groups.entries()].sort((a, b) => (a[0] ?? 9999) - (b[0] ?? 9999)).map(([page, list]) => ({ page, fields: list }));
}
