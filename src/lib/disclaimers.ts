// Legal wording, verified against official sources (see docs/compliance-notes.md).
// Not legal advice — confirm with counsel before changing.
import { BUSINESS } from "./business";

const moneyProvider = BUSINESS.moneyTransfer.provider;

export const DISCLAIMERS = {
  sample:
    "Sample information: the business name, contact details and prices on this site are placeholders.",
  tax:
    "We are an independent tax preparation business and are not affiliated with the IRS or the New York State Department of Taxation and Finance. Refund amounts and timing are decided by the IRS and New York State; we cannot guarantee them.",
  itin:
    "We help you complete IRS Form W-7, which is generally filed with your federal tax return. The IRS charges no fee for an ITIN; our fee is for our help only. An ITIN is for federal tax purposes only. It does not authorize work in the U.S., does not change immigration status, and does not qualify you for Social Security benefits. " +
    (BUSINESS.isCAA
      ? "We are an IRS Certifying Acceptance Agent and can verify certain original identity documents at our office."
      : "We are not an IRS Certifying Acceptance Agent and cannot verify original documents."),
  audit: BUSINESS.representsAtAudit
    ? "If you are audited on a return we prepared, we can represent you before the IRS; ask us about the fee before we begin."
    : "We do not represent clients in IRS or New York State audits. If you are audited, we can give you a copy of your return and our records, and you may want to contact a CPA, enrolled agent or attorney.",
  billOfRights:
    "Before we discuss your taxes, we give you the Consumer Bill of Rights Regarding Tax Preparers. You are entitled to a written estimate of all fees, a copy of your return, and an itemized receipt.",
  taxInfoUse:
    "We use the information from your tax return only to prepare and file your return and to provide services you ask for. Federal law (Internal Revenue Code §7216) does not let us use or share it for any other purpose, including marketing, without your signed consent.",
  immigration:
    "We do not provide immigration services or legal advice and cannot help with immigration forms. For immigration questions, talk to a licensed lawyer or a DOJ-accredited representative at a recognized nonprofit.",
  // NY Executive Law §135-b; 19 NYCRR 182.1(b). Verbatim — do not edit.
  notaryEn:
    "I am not an attorney licensed to practice law and may not give legal advice about immigration or any other legal matter or accept fees for legal advice.",
  notaryEs:
    "No estoy facultado para ejercer la profesión de abogado y no puedo brindar asesoría legal sobre inmigración o ningún otro asunto legal como tampoco puedo cobrar honorarios por la asesoría legal.",
  money:
    (moneyProvider ? `Money transfers are provided by ${moneyProvider}, a licensed money transmitter. ` : "Money transfers are provided by a licensed money transmitter. ") +
    "We act as its authorized agent and are not a money transmitter ourselves. Fees and exchange rates are shown before you pay. Ask us for the company's name and license details at the counter.",
  carrier:
    (BUSINESS.uspsApprovedProvider ? "We are a USPS Approved Postal Provider. " : "") +
    "FedEx, UPS, USPS and DHL are trademarks of their owners, named only to describe our services. " +
    (BUSINESS.uspsApprovedProvider
      ? "For FedEx, UPS and DHL we are an independent business, not an authorized or official outlet of, or affiliated with, those carriers."
      : "We are an independent business, not an authorized or official outlet of, or affiliated with, any carrier."),
  pricing:
    'Prices marked "starting at" depend on how complex your return or order is; we tell you the final price before we begin. Notary fees are the maximum set by New York State law.',
  refundEstimate:
    "This is a rough estimate for planning only, based on simplified federal rules. It is not tax advice and not a promise of any refund. Your actual refund depends on your full tax situation.",
  shippingEstimate:
    "Shipping estimates are approximate. Your final price is confirmed at the counter after we weigh and measure your package.",
  documents:
    "Documents are encrypted in transit and at rest, stored in a private bucket, and only shown to you and our staff. Never upload Social Security cards unless we ask, and never type SSN or bank numbers into a form on this site.",
} as const;
