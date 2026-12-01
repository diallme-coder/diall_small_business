import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { decryptPdf, PdfPasswordError } from "../src/lib/pdf-decrypt";
import { fillPdf, PdfFormError, readFormFields, unlockPdf } from "../src/lib/pdf-forms";

// Fixtures: the same 7-field intake form, locked by pypdf (AES-256, RC4) and qpdf (AES-128 with object streams).
const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/${name}`));
const FIELDS = ["agree", "date", "email", "first_name", "last_name", "phone", "service_requested"];

for (const name of ["locked-aes256.pdf", "locked-aes128-objstm.pdf", "locked-rc4-40.pdf"]) {
  test(`a locked form that opens without a password unlocks on its own (${name})`, async () => {
    const locked = fixture(name);
    assert.ok((await PDFDocument.load(locked, { ignoreEncryption: true })).isEncrypted);
    const { bytes, wasLocked } = await unlockPdf(locked);
    assert.ok(wasLocked);
    assert.ok(!(await PDFDocument.load(bytes)).isEncrypted);
    const { fields } = await readFormFields(locked);
    assert.deepEqual(fields.map((f) => f.name).sort(), FIELDS);
    const filled = await fillPdf(locked, fields, { first_name: "Awa", agree: true });
    const form = (await PDFDocument.load(filled)).getForm();
    assert.equal(form.getTextField("first_name").getText(), "Awa");
    assert.ok(form.getCheckBox("agree").isChecked());
  });
}

test("text that was encrypted comes back readable", async () => {
  const { bytes } = await unlockPdf(fixture("locked-aes256.pdf"));
  assert.equal((await PDFDocument.load(bytes)).getForm().getTextField("first_name").getText(), "Ünïcode (paren) test");
});

test("a PDF that needs a password opens only with it (user or owner password)", async () => {
  const locked = fixture("password-rc4.pdf");
  assert.throws(() => decryptPdf(locked), PdfPasswordError);
  assert.throws(() => decryptPdf(locked, "wrong"), PdfPasswordError);
  await assert.rejects(unlockPdf(locked), (e: unknown) => e instanceof PdfFormError && /needs a password/.test(e.message));
  await assert.rejects(unlockPdf(locked, "wrong"), (e: unknown) => e instanceof PdfFormError && /does not open/.test(e.message));
  for (const password of ["open-me", "owner-secret"]) {
    const { bytes } = await unlockPdf(locked, password);
    assert.equal((await PDFDocument.load(bytes)).getForm().getFields().length, 7);
  }
});

test("an unlocked PDF passes through untouched", async () => {
  const plain = await PDFDocument.create();
  plain.addPage();
  const bytes = await plain.save();
  assert.equal(decryptPdf(bytes), bytes);
  assert.equal((await unlockPdf(bytes)).wasLocked, false);
});
