# Spec: Tax Preparation & Shipping Center — one-page website

All business facts come from one `CONFIG` object (name, phone, phoneDisplay, email, address, mapsQuery, hours[], languages[], prices{}, isSample:true). While `isSample` is true a small banner reads "Sample details shown — replace before going live."

## Service groups (all 14 names verbatim)
- A. Tax & Accounting: Personal Tax Preparation, Business Tax Preparation, ITIN Application Assistance, Tax Filing Services, Bookkeeping
- B. Shipping & Packages: FedEx Shipping, UPS Shipping, USPS Shipping, DHL International Shipping, Package Drop-Off Services
- C. Notary & Money Transfer: Notary Public Services, Money Transfer Services
- D. Print & Office: Printing & Scanning, Copy Services

## Sections (in order)
1. Hero — name, "Tax · Shipping · Notary · Money Transfer", languages spoken, live open/closed badge from CONFIG.hours. CTAs: Book appointment, Call (number visible as text).
2. Services — 4 group panels, every service with a one-line description and "Ask about this" (pre-selects service in form).
3. Tax season + What to bring — checklist (below).
4. ITIN — who needs one, Form W-7, what to bring; CAA wording controlled by CONFIG.isCAA (default false).
5. Shipping — carrier comparison table (text names only, no logos): carrier, best for, domestic/international, drop-off, rates "quoted in store".
6. Notary & Money Transfer — bring valid photo ID, signer present, provider from CONFIG.moneyProvider.
7. Pricing "starting at" — from CONFIG.prices, labelled sample.
8. How it works — 3 steps.
9. FAQ — 6–8 `<details>`.
10. Appointment / quote form.
11. Hours & location — hours table, address text, "Open in Maps" link.
12. Footer — name/address/phone, languages, all disclaimers.

## What to bring (tax)
Photo ID (you and spouse); SSN cards or ITIN letters for everyone on the return, dependents' dates of birth; W-2s; 1099s (NEC, MISC, K, INT, DIV, B, R, G); SSA-1099; 1095-A; 1098, 1098-T, 1098-E; childcare provider name/address/tax ID/amount; last year's return, IRS/state letters, IP PIN letter; estimated tax payments; self-employed: income records, expense receipts, mileage log, EIN, P&L, payroll reports; direct deposit: bring a voided check (never enter bank details on the site); ITIN: completed or blank W-7 plus passport or other IRS-accepted originals/certified copies.

## Form
Service (required select, optgroups A–D + "Other / not sure"), Full name (required, 2–80 chars), Phone (required, 10 digits or 11 starting with 1), Preferred language (required, from CONFIG.languages), Date (optional, not past, not a closed day), Time (optional, within that day's hours), Notes (optional, max 500 with live counter; reject 9-digit SSN/ITIN-like patterns: "Please don't include SSN, ITIN or bank numbers").
Inline errors via aria-describedby, focus first invalid, aria-live region. Success: replace form with summary + "Your request has NOT been sent online. Please call {phoneDisplay} or visit {address} to confirm." + tel link (number as text) + "Edit request" button. No storage, no network.

## Acceptance criteria
1. All 14 service names verbatim in services section AND form select.
2. 360px viewport: no horizontal page scroll; table stacks or scrolls in its own wrapper.
3. Interactive targets ≥ 44×44 px.
4. Logical tab order, visible focus, skip link.
5. Text contrast ≥ 4.5:1 both themes.
6. Theme follows prefers-color-scheme; also honours data-theme="light"/"dark" on <html>. No theme toggle.
7. prefers-reduced-motion: no smooth scroll / animation.
8. Every validation rule rejects bad input visibly; valid input shows confirmation.
9. CONFIG drives every business fact (hero, nav, confirmation, hours, footer, open badge). HTML hard-codes no name/phone/address/hours.
10. tel:/mailto: links also show the number/address as text.
11. No carrier logos or trade dress.
12. No remote images, no fetch/XHR; only Google Fonts.
13. Sample values marked as sample.
14. One <h1>, landmarks, every input labelled.
15. Disclaimers from a single DISCLAIMERS object: sample, tax, itin, immigration, notary (EN + ES), money, carrier, pricing, privacy.
