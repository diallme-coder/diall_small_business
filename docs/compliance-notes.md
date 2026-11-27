# Compliance notes for the website copy

Not legal advice. Researched 2026-11-26 from official sources. Confirm with counsel before going live.

## Verified disclaimer text used on the site

**Notary — NY Executive Law §135-b(2); 19 NYCRR 182.1(b)** (required when notary services are advertised in a language other than English; must be in that language)
- EN: "I am not an attorney licensed to practice law and may not give legal advice about immigration or any other legal matter or accept fees for legal advice."
- ES: "No estoy facultado para ejercer la profesión de abogado y no puedo brindar asesoría legal sobre inmigración o ningún otro asunto legal como tampoco puedo cobrar honorarios por la asesoría legal."
- Source: https://www.dos.ny.gov/notary-public-license-law-0
- No official French text exists in 19 NYCRR 182.1(b). If you advertise notary services in French, get a certified translation.
- Never use "notario", "abogado" or similar terms.
- Notary fees (Executive Law §136): $2 per oath/affirmation, $2 per person for an acknowledgment.

**ITIN** — https://www.irs.gov/individuals/individual-taxpayer-identification-number, https://www.irs.gov/pub/irs-pdf/p1915.pdf
- The ITIN is for federal tax purposes only. It does not authorize work in the U.S., does not change immigration status, and does not qualify the holder for Social Security benefits.
- Form W-7 is generally filed with a federal tax return.
- The IRS charges no fee for an ITIN.
- Only an IRS Certifying Acceptance Agent (CAA) can verify original documents. If you are not a CAA, clients must mail originals or certified copies to the IRS, or use an IRS Taxpayer Assistance Center. The site uses `CONFIG.isCAA` to switch this wording.
- The IRS says to allow about 7 weeks (9–11 weeks from Jan 15 to Apr 30, or when applying from abroad).
- An ITIN expires if it is not used on a federal return for 3 consecutive tax years.

**Immigration services** — NY GBL Article 28-C (§460-a ff.): do not offer or advertise immigration forms, status advice or "immigration help". Present ITIN help as a tax-ID application tied to tax filing.

**Money transfer** — https://www.dfs.ny.gov/consumers/banking_money: only licensed transmitters may transmit money; agents act under a written contract. At the counter, display the sign "Licensed as a Money Transmitter by the Department of Financial Services." Name the provider in `CONFIG.moneyProvider`.

**Tax preparers** — https://tax.ny.gov/tp/reg/tpreg.htm: register with NYS (NYTPRIN). At the office, post the Certificate of Registration, a price list and Publication 135.1, and give clients Publication 135. A federal PTIN is also required (confirm at irs.gov).

**Carriers** — use names as text only. Don't display logos or say "authorized"/"official" unless you are enrolled (FedEx Authorized ShipCenter, UPS Authorized Shipping Outlet, USPS Approved Postal Provider).

## Owner answers (2026-11-27)
- **IRS Certifying Acceptance Agent: yes**, so `CONFIG.isCAA = true`. Make sure the business is on the IRS acceptance agent list before the site goes live.
- **Money transfer provider: SikaCash** (Africa Remittance Company LLC, NMLS ID 1571998). Public state lists show licenses in Virginia and North Carolina. A **New York DFS license was not confirmed** from an official source. For that reason the site names the company and its NMLS ID and does not claim a NY license. Check NMLS Consumer Access, and confirm with SikaCash that it holds a NY license before offering transfers from a New York location. Once confirmed, you can add the DFS wording back.
- **Carriers: USPS Approved Postal Provider only** (`CONFIG.uspsApprovedProvider = true`). For FedEx, UPS and DHL the site still says the business is independent and not an authorized outlet. A USPS logo needs approval through the Approved Postal Provider program, so the site uses text names only.

## Still open
- Real name, address, phone, hours and prices. When they are in, set `CONFIG.isSample = false`.
