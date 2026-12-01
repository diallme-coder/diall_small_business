import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/site/LegalPage";
import { NYC_TAX_BILL_OF_RIGHTS_URL } from "@/lib/business";
import { getBusiness } from "@/lib/business-settings";
import { DISCLAIMERS } from "@/lib/disclaimers";

export const metadata: Metadata = { title: "Terms of service" };

// Consumer-facing terms for a New York City storefront. No arbitration clause or liability
// waiver beyond what New York law allows — see docs/legal-review.md for the attorney checklist.

export default async function TermsPage() {
  const business = await getBusiness();
  const mail = <a href={`mailto:${business.email}`}>{business.email}</a>;
  const phone = <a href={`tel:${business.phoneE164}`}>{business.phone}</a>;
  return (
    <LegalPage title="Terms of service">
      <LegalSection title="About these terms">
        <p>
          These terms apply when you use this website or our online account. They are an agreement between you and {business.legalName}, {business.fullAddress}. Our <Link href="/privacy">privacy policy</Link> explains how we handle your information. You must be 18 or older to create an account.
        </p>
        <p>Services you buy in our office may also come with a written engagement letter or fee estimate. If that document conflicts with these terms, the signed document controls.</p>
      </LegalSection>

      <LegalSection title="Tax preparation">
        <ul>
          <li>{DISCLAIMERS.billOfRights} <a href={NYC_TAX_BILL_OF_RIGHTS_URL} target="_blank" rel="noopener noreferrer">Read the Consumer Bill of Rights<span className="sr-only"> (opens in a new tab)</span></a>.</li>
          <li>You are responsible for giving us complete and accurate information and documents, and for reviewing your return before you sign it. You are legally responsible for what your return says.</li>
          <li>We sign every return we prepare as your paid preparer and give you a complete copy.</li>
          <li>{DISCLAIMERS.audit}</li>
          <li>{DISCLAIMERS.tax}</li>
        </ul>
      </LegalSection>

      <LegalSection title="ITIN applications">
        <p>{DISCLAIMERS.itin}</p>
        <p>The IRS decides whether to issue an ITIN and how long it takes. We cannot guarantee approval or timing.</p>
      </LegalSection>

      <LegalSection title="Notary, money transfer and immigration">
        <p>{DISCLAIMERS.notaryEn}</p>
        <p lang="es">{DISCLAIMERS.notaryEs}</p>
        <p>{DISCLAIMERS.money}</p>
        <p>{DISCLAIMERS.immigration}</p>
      </LegalSection>

      <LegalSection title="Shipping">
        <p>{DISCLAIMERS.shipping}</p>
        <p>
          You must tell us truthfully what is in your package. We may refuse, open for inspection, or hold any package that may contain prohibited items. Delivery times are estimates, not guarantees, and can change because of customs, flights or other events outside our control. Packages are picked up at our office in the destination city; the recipient must show photo ID. Please check your package at pickup and tell us right away about any damage or missing items.
        </p>
      </LegalSection>

      <LegalSection title="Prices, estimates and payment">
        <p>{DISCLAIMERS.pricing}</p>
        <p>{DISCLAIMERS.shippingEstimate}</p>
        <p>{DISCLAIMERS.refundEstimate}</p>
        <p>
          You can pay invoices online by card through Stripe or in person. We give you a receipt for every payment, listing each service and form separately. If you think a charge is wrong, contact us within 60 days and we will review it.
        </p>
      </LegalSection>

      <LegalSection title="Appointments">
        <p>Online bookings are requests until we confirm them. Please tell us as early as you can if you need to change or cancel.</p>
      </LegalSection>

      <LegalSection title="Your account and uploads">
        <ul>
          <li>Keep your sign-in private. Tell us right away if you think someone else used your account.</li>
          <li>Upload only documents that belong to you or that you have the right to share, and only PDF, JPG or PNG files.</li>
          <li>Don&rsquo;t upload anything illegal or harmful, try to access other people&rsquo;s information, or interfere with the site.</li>
          <li>We may suspend an account that is misused.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Website information">
        <p>
          Information on this website, including the refund estimator and shipping estimates, is general information. It is not tax, legal or financial advice for your situation. We work to keep the site accurate and available but cannot promise it will always be error-free or online.
        </p>
      </LegalSection>

      <LegalSection title="Responsibility">
        <p>
          Nothing in these terms limits any right you have under New York or federal consumer protection law, or our responsibility for our own negligence or misconduct in preparing your return. We are not responsible for delays caused by airlines, customs, payment processors, government agencies, or events outside our reasonable control.
        </p>
      </LegalSection>

      <LegalSection title="Law that applies">
        <p>These terms are governed by the laws of the State of New York. You may bring a claim in a court in New York, including small claims court.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>We may update these terms and will change the date at the top when we do. Questions or complaints: {mail} or {phone}, or visit us at {business.fullAddress}.</p>
      </LegalSection>
    </LegalPage>
  );
}
