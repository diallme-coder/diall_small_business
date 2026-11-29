import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { cleanValues, fieldsByPage, guessSource, labelFromFieldName, prefillValues, type FormField } from "../src/lib/form-fields";
import { fillPdf, PdfFormError, readFormFields } from "../src/lib/pdf-forms";
import { can } from "../src/lib/permissions";

async function samplePdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page1 = pdf.addPage([612, 792]);
  const page2 = pdf.addPage([612, 792]);
  const form = pdf.getForm();
  form.createTextField("first_name").addToPage(page1, { x: 50, y: 700, width: 200, height: 20 });
  form.createTextField("LastName").addToPage(page1, { x: 50, y: 660, width: 200, height: 20 });
  form.createTextField("Email").addToPage(page1, { x: 50, y: 620, width: 200, height: 20 });
  const notes = form.createTextField("notes");
  notes.enableMultiline();
  notes.addToPage(page2, { x: 50, y: 500, width: 300, height: 80 });
  form.createCheckBox("agree").addToPage(page2, { x: 50, y: 450, width: 15, height: 15 });
  const state = form.createDropdown("state");
  state.addOptions(["NY", "NJ"]);
  state.addToPage(page2, { x: 50, y: 400, width: 100, height: 20 });
  form.createTextField("date").addToPage(page2, { x: 50, y: 350, width: 100, height: 20 });
  return pdf.save();
}

test("staff use the Workplace; only admins manage templates", () => {
  assert.ok(can("STAFF", "workplace.use"));
  assert.ok(can("ADMIN", "workplace.templates"));
  assert.ok(!can("STAFF", "workplace.templates"));
  assert.ok(!can("CUSTOMER", "workplace.use"));
});

test("labels and prefill guesses come from field names", () => {
  assert.equal(labelFromFieldName("topmostSubform[0].Page1[0].first_name[0]"), "First name");
  assert.equal(labelFromFieldName("LastName"), "Last name");
  assert.equal(guessSource("first_name", "text"), "customer.firstName");
  assert.equal(guessSource("Email", "text"), "customer.email");
  assert.equal(guessSource("ZIP_code", "text"), "customer.zip");
  assert.equal(guessSource("date_of_birth", "text"), "");
  assert.equal(guessSource("date", "text"), "today");
  assert.equal(guessSource("agree", "checkbox"), "");
});

test("a fillable PDF's fields are read with their pages and options", async () => {
  const { fields, pageCount } = await readFormFields(await samplePdf());
  assert.equal(pageCount, 2);
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]));
  assert.equal(byName.first_name?.page, 1);
  assert.equal(byName.notes?.page, 2);
  assert.equal(byName.notes?.multiline, true);
  assert.equal(byName.agree?.kind, "checkbox");
  assert.deepEqual(byName.state?.options, ["NY", "NJ"]);
  assert.equal(byName.first_name?.source, "customer.firstName");
  assert.deepEqual(fieldsByPage(fields).map((g) => g.page), [1, 2]);
});

test("option 1: predefined information fills in; option 2: saved values fill the PDF and can be changed", async () => {
  const blank = await samplePdf();
  const { fields } = await readFormFields(blank);
  const withDefaults: FormField[] = fields.map((f) => (f.name === "state" ? { ...f, defaultValue: "NY" } : f.name === "agree" ? { ...f, defaultValue: "yes" } : f));
  const values = prefillValues(withDefaults, {
    customer: { firstName: "Awa", lastName: "Diallo", email: "awa@example.com", phone: null, addressLine: null, city: null, state: null, zip: null },
    business: { name: "Shop", phone: "(718) 555-0142", email: "shop@example.com", fullAddress: "1 Main St" },
    staffEmail: "staff@example.com",
    today: new Date("2026-11-29T15:00:00Z"),
    timeZone: "America/New_York",
  });
  assert.equal(values.first_name, "Awa");
  assert.equal(values.Email, "awa@example.com");
  assert.equal(values.state, "NY");
  assert.equal(values.agree, true);
  assert.equal(values.date, "11/29/2026");

  const first = await fillPdf(blank, withDefaults, { ...values, notes: "Line one\nLine two" });
  const reread = (await PDFDocument.load(first)).getForm();
  assert.equal(reread.getTextField("first_name").getText(), "Awa");
  assert.equal(reread.getTextField("notes").getText(), "Line one\nLine two");
  assert.ok(reread.getCheckBox("agree").isChecked());

  // Updating: fill the blank again with changed values (each version is made from the template).
  const second = await fillPdf(blank, withDefaults, { ...values, first_name: "Awa Marie", agree: false, state: "NJ" });
  const updated = (await PDFDocument.load(second)).getForm();
  assert.equal(updated.getTextField("first_name").getText(), "Awa Marie");
  assert.ok(!updated.getCheckBox("agree").isChecked());
  assert.deepEqual(updated.getDropdown("state").getSelected(), ["NJ"]);
});

test("values from the browser are cleaned against the template", async () => {
  const { fields } = await readFormFields(await samplePdf());
  const clean = cleanValues(fields, { first_name: "A\nB", agree: "on", state: "CA", injected: "x", notes: "x\ny" });
  assert.equal(clean.first_name, "A B");
  assert.equal(clean.agree, true);
  assert.equal(clean.state, "");
  assert.equal(clean.notes, "x\ny");
  assert.ok(!("injected" in clean));
});

test("characters the PDF font cannot draw are replaced, not fatal", async () => {
  const blank = await samplePdf();
  const { fields } = await readFormFields(blank);
  const out = await fillPdf(blank, fields, { first_name: "Łukasz 漢", LastName: "Ndiaye" });
  assert.equal((await PDFDocument.load(out)).getForm().getTextField("first_name").getText(), "Lukasz ?");
});

test("a file that is not a PDF is refused clearly", async () => {
  await assert.rejects(readFormFields(new TextEncoder().encode("not a pdf")), PdfFormError);
});

test("the Workplace switch is on by default, including for settings saved before it existed", async () => {
  const { DEFAULT_PROFILE, parseStoredProfile } = await import("../src/lib/business-profile");
  assert.equal(DEFAULT_PROFILE.workplace, true);
  const { workplace: _workplace, ...savedEarlier } = DEFAULT_PROFILE;
  assert.equal(parseStoredProfile(savedEarlier)?.workplace, true);
  assert.equal(parseStoredProfile({ ...DEFAULT_PROFILE, workplace: false })?.workplace, false);
});

test("a saved form's values keep what was saved and fill new fields from their prefill", async () => {
  // savedFormValues lives in a server-only module; its rule is cleanValues over prefill + saved.
  const { fields } = await readFormFields(await samplePdf());
  const prefill = { first_name: "Prefilled", LastName: "Diallo", agree: false } as const;
  const merged = cleanValues(fields, { ...prefill, ...{ first_name: "Saved", agree: true } });
  assert.equal(merged.first_name, "Saved");
  assert.equal(merged.LastName, "Diallo");
  assert.equal(merged.agree, true);
});
