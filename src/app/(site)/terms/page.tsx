import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/site/LegalPage";
import { BUSINESS } from "@/lib/business";
import { DISCLAIMERS } from "@/lib/disclaimers";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <LegalSection title="Using this site">
        <p>
          These terms cover your use of this website, run by {BUSINESS.legalName}. By using it you agree to them. Please read our <Link href="/privacy">privacy policy</Link> too.
        </p>
      </LegalSection>

      <LegalSection title="Estimates are not quotes">
        <p>{DISCLAIMERS.refundEstimate}</p>
        <p>{DISCLAIMERS.shippingEstimate}</p>
        <p>{DISCLAIMERS.pricing}</p>
      </LegalSection>

      <LegalSection title="Tax services">
        <p>{DISCLAIMERS.tax}</p>
        <p>You are responsible for the accuracy and completeness of the information and documents you give us, and for reviewing your return before it is filed.</p>
      </LegalSection>

      <LegalSection title="ITIN, notary, money transfer and immigration">
        <p>{DISCLAIMERS.itin}</p>
        <p>{DISCLAIMERS.immigration}</p>
        <p>{DISCLAIMERS.notaryEn}</p>
        <p lang="es">{DISCLAIMERS.notaryEs}</p>
        <p>{DISCLAIMERS.money}</p>
      </LegalSection>

      <LegalSection title="Shipping">
        <p>{DISCLAIMERS.carrier}</p>
        <p>Each carrier&rsquo;s own terms apply to its delivery service, including delivery times, insurance and claims. Tracking pages are run by the carriers, not by us.</p>
      </LegalSection>

      <LegalSection title="Accounts and documents">
        <ul>
          <li>Keep your sign-in details private and tell us if you think someone else has used your account.</li>
          <li>Upload only documents that belong to you or that you are allowed to share.</li>
          <li>Never type Social Security, ITIN, bank or card numbers into a form on this site.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Payments and receipts">
        <p>You can pay invoices online from your dashboard, and download a PDF receipt for each payment. If you think you were charged incorrectly, contact us and we will review it.</p>
      </LegalSection>

      <LegalSection title="Appointments">
        <p>Please tell us as early as you can if you need to change or cancel an appointment so we can offer the time to someone else.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          We may update these terms and will change the date at the top of the page when we do. Questions? Email <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> or call <a href={`tel:${BUSINESS.phoneE164}`}>{BUSINESS.phoneDisplay}</a>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
