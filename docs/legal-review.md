# Legal review packet: for a licensed New York attorney

**Status:** a pre-review prepared on 2026-11-27 by checking official sources. It is **not legal advice** and does not replace review by a licensed New York attorney. Each item below is phrased as a question to confirm or a decision to make. Bring this file to the attorney, together with `/privacy`, `/terms`, `src/lib/disclaimers.ts` and `docs/compliance-notes.md`.

**Open:** a second, independent source check of every statement in the privacy policy and terms was started but did not finish (usage limit). Run it again, or have the attorney check the citations in section 1 directly.

Assumed jurisdiction: a storefront in the Bronx (New York City, New York State, USA), serving individuals and small businesses.

## 1. Rules the site now addresses

| Area | Rule (source) | What the site does now |
|---|---|---|
| Tax return information | IRC §7216 and Treas. Reg. §301.7216-3: a preparer may not disclose or use tax return information without the taxpayer's written consent unless an exception applies. Form 1040 consents follow Rev. Proc. 2013-14. (irs.gov Section 7216 Information Center; law.cornell.edu/cfr/text/26/301.7216-3) | The privacy policy and `DISCLAIMERS.taxInfoUse` say return information is used only to prepare and file. The newsletter is a separate opt-in and is never filled from client records. |
| Financial privacy notice | GLBA Privacy Rule (16 CFR 313, Reg. P): tax preparers are financial institutions and must give consumers a privacy notice. (ftc.gov; IRS FS-15-24) | The privacy policy explains collection, use, sharing and protection. It says there is no opt-out sharing. |
| Data security | FTC Safeguards Rule (16 CFR 314): written information security program, MFA, service-provider oversight. Since May 13, 2024, the FTC must be notified within 30 days of a breach affecting ≥500 consumers. (Federal Register 2023-24412; ftc.gov) | Private encrypted Vercel Blob storage, upload links that expire within minutes, downloads only through a signed-in access check, an access audit log. **Staff MFA is enforced in code** (`requireStaff`). Breach plan in `docs/incident-response.md`. |
| NY breach notice | NY GBL §899-aa as amended 12/21/2024: notify affected NY residents within 30 days of discovery, plus the required state agencies. (nysenate.gov/legislation/laws/GBS/899-AA) | Stated in the privacy policy; steps in `docs/incident-response.md`. |
| Preparer record retention | IRC §6107(b): keep a copy of the return, or a list of names and TINs, for 3 years after the close of the return period. (uscode.house.gov) | Privacy policy: "at least three years… and longer if New York rules or an open matter require it". |
| NYC tax preparer rules | NYC Admin. Code §§20-739 to 20-742 and 6 RCNY (DCWP): give clients the Consumer Bill of Rights before any discussion; post signs; give an itemized receipt listing each service and each form, with a year-round address and phone. (nyc.gov/dca) | Bill of Rights linked on `/book`, the homepage tax section and `/terms`. The receipt PDF shows the business address and phone. The invoice form tells staff to list each form and service on its own line. |
| NY State preparer posting | NYS Tax Dept: post the registration certificate, a price list and Pub. 135.1; give clients Pub. 135, or the NYC Bill of Rights in NYC. (tax.ny.gov/tp/posting-reqs.htm) | These are in-store duties (not on the website). See the checklist below. |
| Email marketing | CAN-SPAM (FTC guide): physical postal address in every email; working opt-out honoured within 10 business days. | New `/unsubscribe` page (one-click token link plus by-email form). Each subscriber has an `unsubscribeToken`. |
| Notary advertising | NY Exec. Law §135-b; 19 NYCRR 182.1(b): non-English ads must carry the prescribed disclaimer in that language. | English and verbatim official Spanish text on `/services` and `/terms`. The word "notario" is not used. |
| Immigration services | NY GBL Art. 28-C. | The site states it gives no immigration services or legal advice. ITIN help is framed as a tax filing. |
| Money transmission | NY Banking Law Art. XIII-B; DFS: transmitters must be licensed, agents act under contract. | Says transfers go through a licensed money transmitter the store is an agent for; no provider is named (owner's choice, 2026-11-28). See Q5. |

## 2. Questions for the attorney (please answer each)

1. **NYC fee-disclosure rule (Local Law 168 of 2025).** DCWP proposed new tax-preparation fee-disclosure rules (comments closed Sept 16, 2026). They would require a signed fee statement that is explained to the client before preparation begins. Are they final? Does the online booking flow need to change?
2. **Bill of Rights timing online.** NYC requires the Bill of Rights "before any discussion". Is linking it on the booking page and tax pages enough for online requests? Or must the booking form require the client to acknowledge it, for example with a checkbox?
3. **Languages.** The site lists English, Spanish and French as spoken languages. Does that make the website an advertisement "in" those languages? If so, does it trigger:
   - (a) the §135-b notary disclaimer in French (no official French text exists),
   - (b) NYC signage and fee-schedule translations, or
   - (c) translated privacy and terms pages?
4. **GLBA notice delivery.** Is the website privacy policy plus a printed copy at engagement enough to meet initial-notice delivery? Does the annual-notice exception apply, given no opt-out sharing and an unchanged policy?
5. **Money transfer partner.** No provider is named on the site. Confirm the partner holds a NY DFS money-transmitter license and the agent agreement is in place before money transfer is advertised. Is it acceptable not to name the licensee online? Approve the wording in `DISCLAIMERS.money` and the DFS sign at the counter.
6. **§7216 consent forms.** Will the office ever use return information beyond preparation (for example year-round bookkeeping offers, sharing with a lender, or reminders that mention refund amounts)? If yes, it needs Rev. Proc. 2013-14 consent forms. Should we add electronic consent to the site?
7. **Audit representation.** `BUSINESS.representsAtAudit` is `false`, and the site says the office does not represent clients in audits. Confirm this is accurate, and confirm the wording satisfies the NYC disclosure.
8. **Terms: liability and disputes.** The terms do not include an arbitration clause or a broad liability cap; they choose NY law and courts and preserve consumer rights. Is that the preferred approach, or should we add a reasonable cap or a pre-suit complaint step?
9. **Retention promises.** The privacy policy says messages and quote requests are kept "up to two years". The app has no automatic purge yet. Approve the periods; we will build a scheduled purge to match.
10. **Children's data.** Dependents' documents are uploaded by parents. Is any special handling needed beyond the statement in the policy?
11. **ITIN / CAA wording.** `isCAA` is `true`. Confirm the office is on the IRS acceptance agent list, and approve: "can verify certain original identity documents at our office, so in many cases you do not have to mail them."
12. **US ⇄ Niger shipping.** The store now ships packages itself between the Bronx and Niamey. Confirm: what licenses or registrations this needs (for example as a freight forwarder or courier, in the U.S. and in Niger); export duties (U.S. Census AES filing above the value thresholds, export-control and OFAC screening of senders and recipients); the prohibited-items list and the customs-duty wording in `DISCLAIMERS.shipping`; liability limits for lost or damaged packages, and whether to offer declared-value coverage; and whether the status emails count as transactional.
13. **Accessibility.** Is an accessibility statement (ADA / NYC Human Rights Law) recommended? The site targets WCAG 2.2 AA.

## 3. In-store checklist (not website work, but legally required or strongly recommended)

- [ ] NYS tax preparer registration (NYTPRIN). Post the certificate, price list and Pub. 135.1.
- [ ] Federal PTIN for every paid preparer.
- [ ] NYC signs: Identification & Qualification, Fee Schedule, Disclosures, Consumer Bill of Rights, in English and in every language used to attract customers.
- [ ] Hand every tax client the NYC Consumer Bill of Rights before discussing taxes.
- [ ] Give every client a complete copy of the return and an itemized receipt.
- [ ] Written Information Security Plan (IRS Pub. 5708 template). Name a qualified individual. Run an annual risk assessment and staff training.
- [ ] Notary commission current. Post or provide the §135-b disclaimer in each advertising language.
- [ ] DFS money transmitter sign at the counter: "Licensed as a Money Transmitter by the Department of Financial Services" (as the agent's licensee requires).

## 4. Changes made in this pass

- Rewrote `/privacy`: added the GLBA structure, §7216 use limits, the breach-notice commitment, retention periods, unsubscribe, cookies and children.
- Rewrote `/terms`:
  - client responsibilities
  - audit-representation disclosure
  - ITIN outcome disclaimer
  - shipping terms (US ⇄ Niger)
  - billing disputes
  - acceptable use
  - NY governing law
  - a consumer-rights carve-out
- New disclaimers: `audit`, `billOfRights`, `taxInfoUse`. New switch: `BUSINESS.representsAtAudit`.
- New `TaxRightsNotice` (Bill of Rights link and audit disclosure) on `/book` and in the homepage tax section.
- Staff MFA is enforced for the admin area (`REQUIRE_STAFF_MFA`; on in production).
- CAN-SPAM unsubscribe page and token.
- Invoice form reminds staff to itemize each form and service (NYC receipt rule).
