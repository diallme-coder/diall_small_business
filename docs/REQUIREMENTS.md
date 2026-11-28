# Owner requirements (2026-11-27)

Audience: a Bronx, New York tax preparation and shipping storefront. Multilingual, many immigrant and small-business clients. Look: a professional mix of a national tax-prep office, a neighborhood pack-and-ship store and a modern financial-services site. Match that *category* feel only — do not copy any real brand's name, logo, colours or trade dress.

## Customers can
1. Book tax appointments
2. Upload tax documents
3. Pay online
4. Receive receipts
5. Track packages
6. Get shipping quotes
7. Contact the office

## Homepage
- **Headline:** Tax Preparation & Shipping Center
- **Subheadline:** Fast Tax Filing, Secure Package Shipping, Professional Business Services
- **Buttons:** File Taxes · Ship a Package · Request a Quote · Contact Us
- **Promotions banner:** Early Tax Filing Discount · Free Shipping Supplies · Business Tax Packages

### Tax services (cards with pricing placeholders)
- Individual Tax Filing — W-2 Filing, 1099 Filing, Tax Refund Assistance, E-file Services
- Business Tax Filing — LLC Returns, Sole Proprietor Taxes, Corporate Returns
- ITIN Services — ITIN Application, ITIN Renewal
- Bookkeeping — Monthly Bookkeeping, Financial Reports

### Shipping services
- Carriers: FedEx, UPS, USPS, DHL
- Features: shipping rate calculator, domestic shipping, international shipping, package tracking lookup, label printing

### Package tracking tool
- Input: tracking number. Button: Track Package. Supports FedEx, UPS, USPS, DHL.

### Tax appointment booking
- Services: Tax Consultation, Tax Filing, Business Tax Services
- Fields: Name, Phone, Email, Appointment Date, Preferred Time

### Document upload portal
- Upload W-2, 1099, Driver License, Passport, Tax Documents, Business Documents
- Accepted files: PDF, JPG, PNG

### Tax refund estimator
- Inputs: Filing Status, Income, Withholding, Dependents → estimated refund

### Receipt & invoice generator
- Receipt Number, Customer Name, Service Type, Tax Service Fee, Shipping Fee, Total Amount
- Export: PDF, Print

### Contact section
- Business Address, Phone Number, WhatsApp, Email, Google Map
- Business Hours: Monday–Saturday 9:00 AM – 7:00 PM

### Marketing
- Google Reviews, Client Testimonials, FAQ, Newsletter Signup, Promotions Banner

## Customer dashboard
View appointments · View invoices · Download receipts · Upload documents · Check shipping status

## Admin dashboard (secure)
- Customers: add, edit, delete
- Tax clients: view document status, return status tracking
- Shipping: create shipment, track shipments, print labels
- Reports: total customers, tax returns filed, shipments processed, monthly revenue

## Decisions taken
- No carrier API yet: tracking links to each carrier's own tracking page; quotes are an instant **estimate** plus a request the office answers. "Label printing" = an in-store package/drop-off label PDF and a note that carrier postage labels are printed at the counter.
- Google Reviews: a "Read our reviews / Leave a review on Google" call-to-action using `BUSINESS.googleReviewsUrl`; no scraped or invented reviews. Testimonials render only real entries from `TESTIMONIALS` (hidden while empty).
- Documents: private Vercel Blob store, presigned upload URLs, downloads streamed only after an access check, audit log.
- Build happens on the owner's computer; this workspace cannot install packages.
