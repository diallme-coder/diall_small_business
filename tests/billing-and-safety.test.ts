import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCardSummary, summarize } from "../src/lib/billing";
import { parseDollarsToCents } from "../src/lib/money";
import { formatDocumentNumber } from "../src/lib/numbering-format";
import { containsCardLike, containsSsnLike } from "../src/lib/sensitive-data";
import { isAllowedUploadType, matchesMagicBytes } from "../src/lib/upload-rules";
import { contentDispositionName, sanitizeFileName } from "../src/lib/file-names";

test("receipt summary separates tax service and shipping fees", () => {
  const s = summarize([
    { kind: "TAX_SERVICE", quantity: 1, unitAmountCents: 12_000 },
    { kind: "SHIPPING", quantity: 2, unitAmountCents: 2_500 },
    { kind: "NOTARY", quantity: 1, unitAmountCents: 1_000 },
  ]);
  assert.equal(s.taxServiceCents, 12_000);
  assert.equal(s.shippingCents, 5_000);
  assert.equal(s.otherCents, 1_000);
  assert.equal(s.totalCents, 18_000);
  assert.equal(s.serviceType, "Tax preparation + Shipping + Notary");
  assert.equal(summarize([]).totalCents, 0);
});

test("dollar amounts parse to exact cents and reject bad input", () => {
  assert.equal(parseDollarsToCents("12.50"), 1_250);
  assert.equal(parseDollarsToCents("$1,234.5"), 123_450);
  assert.equal(parseDollarsToCents("0.1"), 10);
  assert.equal(parseDollarsToCents("1.234"), null);
  assert.equal(parseDollarsToCents("abc"), null);
});

test("document numbers are zero-padded per year", () => {
  assert.equal(formatDocumentNumber("INV", 2026, 42), "INV-2026-000042");
});

test("card summary shows brand and last four only", () => {
  assert.equal(formatCardSummary("amex", "0005"), "American Express ending 0005");
});

test("SSN/ITIN-like numbers are caught; phones, ZIPs and tracking numbers are not", () => {
  assert.ok(containsSsnLike("my ssn is 123-45-6789"));
  assert.ok(containsSsnLike("123456789"));
  assert.ok(!containsSsnLike("call (718) 555-0142"));
  assert.ok(!containsSsnLike("zip 10451"));
  assert.ok(!containsSsnLike("tracking 794644790138"));
});

test("card-like numbers are caught; phones and long tracking-style numbers are not", () => {
  assert.ok(containsCardLike("4242 4242 4242 4242"));
  assert.ok(containsCardLike("4242-4242-4242-4242"));
  assert.ok(!containsCardLike("(718) 555-0142"));
  assert.ok(!containsCardLike("9400111899223197428490"));
});

test("only PDF, JPG and PNG uploads are allowed, checked by their first bytes", () => {
  assert.ok(isAllowedUploadType("application/pdf"));
  assert.ok(!isAllowedUploadType("image/gif"));
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(matchesMagicBytes("application/pdf", pdf));
  assert.ok(matchesMagicBytes("image/png", png));
  assert.ok(!matchesMagicBytes("image/png", pdf));
});

test("file names can't carry paths or header-breaking characters", () => {
  const cleaned = sanitizeFileName("../../etc/passwd");
  assert.ok(!cleaned.includes("/") && !cleaned.includes("\\"));
  assert.ok(!cleaned.startsWith("."));
  const header = contentDispositionName('W-2 "2026"\r\n.pdf');
  assert.ok(!/["\r\n]/.test(header));
});
