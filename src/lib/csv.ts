// CSV output for staff downloads. Text is quoted and formula-prefixed so a customer name cannot become a
// spreadsheet formula; numbers stay numeric.

/** One CSV cell. A leading =, +, -, @, tab or carriage return would be read as a formula, so prefix it. */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** One CSV line, with no line ending. */
export function csvRow(values: ReadonlyArray<string | number | null | undefined>): string {
  return values.map(csvCell).join(",");
}

/** A complete UTF-8 CSV document, with a BOM so Excel reads accents correctly. */
export function csvDocument(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return `\uFEFF${rows.map(csvRow).join("\r\n")}`;
}
