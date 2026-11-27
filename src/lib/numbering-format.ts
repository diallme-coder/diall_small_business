/** Human-readable document number, e.g. INV-2026-000042. Pure, so seeds and tests can use it without a database. */
export function formatDocumentNumber(prefix: string, year: number, value: number): string {
  return `${prefix}-${year}-${String(value).padStart(6, "0")}`;
}
