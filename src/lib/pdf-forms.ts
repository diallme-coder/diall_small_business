// Reading and filling the fillable fields of a PDF (AcroForm) with pdf-lib. No storage here, so it is
// unit tested with PDFs made in the test itself.
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  type PDFField,
  type PDFFont,
} from "pdf-lib";
import { decryptPdf, PdfDecryptError, PdfPasswordError } from "./pdf-decrypt";
import { guessSource, labelFromFieldName, refineGuesses, type FieldKind, type FormField, type FormValues } from "./form-fields";

export class PdfFormError extends Error {}

async function parse(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch {
    throw new PdfFormError("This file could not be read as a PDF.");
  }
}

/**
 * The PDF's bytes with any lock removed. Locked forms that open without a password (most government forms)
 * unlock on their own; a PDF that needs a password to open unlocks only with that password.
 */
export async function unlockPdf(bytes: Uint8Array, password = ""): Promise<{ bytes: Uint8Array; wasLocked: boolean }> {
  const pdf = await parse(bytes);
  if (!pdf.isEncrypted) return { bytes, wasLocked: false };
  let plain: Uint8Array;
  try {
    plain = decryptPdf(bytes, password);
  } catch (error) {
    if (error instanceof PdfPasswordError) {
      throw new PdfFormError(
        password ? "That password does not open this PDF. Check it and upload again." : "This PDF needs a password to open. Enter it in the PDF password box and upload again.",
      );
    }
    throw new PdfFormError(error instanceof PdfDecryptError ? error.message : "This locked PDF could not be unlocked.");
  }
  if ((await parse(plain)).isEncrypted) throw new PdfFormError("This locked PDF could not be unlocked.");
  return { bytes: plain, wasLocked: true };
}

async function load(bytes: Uint8Array): Promise<PDFDocument> {
  return parse((await unlockPdf(bytes)).bytes);
}

function kindOf(field: PDFField): FieldKind | null {
  if (field instanceof PDFTextField) return "text";
  if (field instanceof PDFCheckBox) return "checkbox";
  if (field instanceof PDFDropdown || field instanceof PDFOptionList) return "dropdown";
  if (field instanceof PDFRadioGroup) return "radio";
  return null; // buttons and signature fields are not filled here
}

/** The page (1-based) a field's first widget sits on, when the PDF says. */
function pageOf(pdf: PDFDocument, field: PDFField): number | null {
  try {
    const ref = field.acroField.getWidgets()[0]?.P();
    if (!ref) return null;
    const index = pdf.getPages().findIndex((p) => p.ref === ref || p.ref.toString() === ref.toString());
    return index >= 0 ? index + 1 : null;
  } catch {
    return null;
  }
}

/** The fillable fields of a PDF, with first-guess labels and prefill sources. */
export async function readFormFields(bytes: Uint8Array): Promise<{ fields: FormField[]; pageCount: number }> {
  const pdf = await load(bytes);
  const form = pdf.getForm();
  const fields: FormField[] = [];
  for (const field of form.getFields()) {
    const kind = kindOf(field);
    if (!kind) continue;
    const name = field.getName();
    const options =
      field instanceof PDFDropdown || field instanceof PDFOptionList || field instanceof PDFRadioGroup ? field.getOptions().map(String).slice(0, 200) : [];
    fields.push({
      name,
      kind,
      label: labelFromFieldName(name),
      options,
      multiline: field instanceof PDFTextField ? field.isMultiline() : false,
      maxLength: field instanceof PDFTextField ? (field.getMaxLength() ?? null) : null,
      page: pageOf(pdf, field),
      source: guessSource(name, kind),
      defaultValue: "",
      hidden: field.isReadOnly(),
    });
  }
  // Reading order: by page, keeping the PDF's own order within a page.
  fields.sort((a, b) => (a.page ?? 9999) - (b.page ?? 9999));
  return { fields: refineGuesses(fields.slice(0, 500)), pageCount: pdf.getPageCount() };
}

/** Characters the standard font cannot draw become their plain letter ("ł" → "l") or "?". Line breaks stay. */
/** Letters that do not split into a base letter plus accent, so normalising alone cannot simplify them. */
const PLAIN_LETTER: Record<string, string> = { "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "Ħ": "H", "ħ": "h", "ı": "i", "Ŋ": "N", "ŋ": "n", "Ɓ": "B", "ɓ": "b", "Ɗ": "D", "ɗ": "d", "Ƙ": "K", "ƙ": "k", "Ƴ": "Y", "ƴ": "y" };

function drawable(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet());
  const ok = (s: string) => s.length === 1 && supported.has(s.codePointAt(0) ?? 0);
  return [...text]
    .map((ch) => {
      if (ch === "\n" || ok(ch)) return ch;
      const plain = PLAIN_LETTER[ch] ?? ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return ok(plain) ? plain : "?";
    })
    .join("");
}

/** A copy of the PDF with the values written into its fields. The fields stay editable. */
export async function fillPdf(bytes: Uint8Array, fields: ReadonlyArray<FormField>, values: FormValues): Promise<Uint8Array> {
  const pdf = await load(bytes);
  const form = pdf.getForm();
  // Some government PDFs carry a second, XFA copy of the form that viewers would show instead.
  try {
    form.deleteXFA();
  } catch {
    // no XFA
  }
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  for (const f of fields) {
    let field: PDFField;
    try {
      field = form.getField(f.name);
    } catch {
      continue; // the template changed; skip fields it no longer has
    }
    const value = values[f.name];
    try {
      if (field instanceof PDFTextField) {
        const text = drawable(typeof value === "string" ? value : "", font);
        const max = field.getMaxLength();
        field.setText(text ? (max ? text.slice(0, max) : text) : undefined);
      } else if (field instanceof PDFCheckBox) {
        if (value === true) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
        if (typeof value === "string" && value && field.getOptions().includes(value)) field.select(value);
        else field.clear();
      } else if (field instanceof PDFRadioGroup) {
        if (typeof value === "string" && value && field.getOptions().includes(value)) field.select(value);
        else field.clear();
      }
    } catch (error) {
      throw new PdfFormError(`Could not fill the field "${f.label}": ${error instanceof Error ? error.message : "unknown error"}.`);
    }
  }
  form.updateFieldAppearances(font);
  return pdf.save();
}
