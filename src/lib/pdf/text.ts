// Text helpers for pdf-lib's standard fonts. Pure: no IO.
import type { PDFFont } from "pdf-lib";

/** Standard PDF fonts only encode WinAnsi; replace anything else so drawing never throws. */
export function toWinAnsi(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet());
  return [...text.replace(/\s+/g, " ")]
    .map((ch) => {
      if (supported.has(ch.codePointAt(0) ?? 0)) return ch;
      const ascii = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return ascii.length === 1 && supported.has(ascii.codePointAt(0) ?? 0) ? ascii : "?";
    })
    .join("");
}

/** Greedy word wrap on single spaces; pass text already cleaned by `toWinAnsi`. */
export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}
