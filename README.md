# Diall Tax & Ship Center — website

A one-page website for a neighborhood tax preparation and shipping center. It's a single self-contained `index.html`, mobile-first, with light and dark themes. There's no build step and nothing to install.

## Services covered

**Tax & Accounting:** Personal Tax Preparation, Business Tax Preparation, ITIN Application Assistance, Tax Filing Services, Bookkeeping
**Shipping & Packages:** FedEx Shipping, UPS Shipping, USPS Shipping, DHL International Shipping, Package Drop-Off Services
**Notary & Money Transfer:** Notary Public Services, Money Transfer Services
**Print & Office:** Printing & Scanning, Copy Services

## Run it

Open `index.html` in a browser, or serve the folder with any static host (GitHub Pages, Netlify, Vercel, Render static site).

To turn on GitHub Pages: go to **Settings → Pages → Deploy from branch → `main` / root**.

## Make it yours before going live

Every business detail lives in the `CONFIG` object at the top of the `<script>` in `index.html`:

| Key | What to set |
|---|---|
| `name`, `phone`, `phoneDisplay`, `email`, `address`, `mapsQuery` | Your real contact details |
| `hours`, `taxSeasonNote` | Opening hours (checked against America/New_York time for the "Open now" badge) |
| `languages` | Languages spoken at the counter |
| `prices` | Your "starting at" prices |
| `isCAA` | `true` only if you are an IRS Certifying Acceptance Agent |
| `moneyProvider`, `moneyProviderLegal`, `moneyProviderNmls` | The licensed money transmitter you are an agent of (currently SikaCash) |
| `uspsApprovedProvider` | `true` if you are a USPS Approved Postal Provider |
| `isSample` | Set to `false` once everything above is real; this hides the sample banner |

Legal and disclaimer wording lives in the `DISCLAIMERS` object. Read `docs/compliance-notes.md` before you change it.

## The appointment form

The form does **not** send data anywhere. It checks the input, then shows a summary asking the visitor to call or visit. To receive requests online, connect a form service or backend later. Never collect SSN, ITIN or bank numbers through the site.

## Docs

- `docs/spec.md`: page structure and acceptance criteria
- `docs/compliance-notes.md`: verified notary, ITIN, money transfer and carrier wording, with sources, and the owner questions to answer before launch (this is not legal advice; confirm with counsel)
