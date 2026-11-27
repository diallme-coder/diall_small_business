import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/site/LegalPage";
import { BUSINESS, fullAddress } from "@/lib/business";
import { DISCLAIMERS } from "@/lib/disclaimers";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <LegalSection title="Who we are">
        <p>
          This site is run by {BUSINESS.legalName}, {fullAddress()}. You can reach us at <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> or <a href={`tel:${BUSINESS.phoneE164}`}>{BUSINESS.phoneDisplay}</a>.
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <ul>
          <li>Account details when you sign in: your name and email address.</li>
          <li>Appointment requests: name, phone, email, service, date and preferred time.</li>
          <li>Messages and shipping quote requests you send us, and your email if you join our newsletter.</li>
          <li>Documents you upload, such as W-2s, 1099s, a driver license, a passport or business documents.</li>
          <li>Invoice and receipt records. Card details are entered with our payment provider; we do not receive or store your card number.</li>
          <li>Your network address, which we use to limit abuse of our forms.</li>
        </ul>
        <p>{DISCLAIMERS.documents} We do not ask for your Social Security number, ITIN, or bank or card numbers in any form on this website. If someone asks you to send them through a form here, do not.</p>
      </LegalSection>

      <LegalSection title="How we use it">
        <p>We use your information to book and prepare your appointments, prepare tax returns, quote and track shipments, take payments, issue receipts, answer your messages and keep our systems secure. We send newsletters only to people who sign up for them.</p>
      </LegalSection>

      <LegalSection title="How your documents are stored">
        <p>Uploaded documents are stored in a private, encrypted cloud storage bucket. They are encrypted in transit and at rest. Files are not public: you and our staff open them through short-lived secure links, and staff access is recorded in an audit log.</p>
      </LegalSection>

      <LegalSection title="Who we share it with">
        <p>We do not sell your personal information. We use service providers to run the site: sign-in, online payments, document storage and hosting. We share information with a carrier only when we ship a package for you. We may also share information when the law requires it.</p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>We keep appointment, return and document records while you are a client and for as long as the law expects tax preparers to keep client records, which is generally at least three years. Newsletter emails are kept until you unsubscribe.</p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You can ask us to show you what we hold about you, correct it, or delete it. Email <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> or call us. We will delete what we can, and tell you if the law requires us to keep something.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and third-party content">
        <p>Our sign-in provider sets the cookies needed to keep you signed in and secure. The map on our contact section loads from Google, which may set its own cookies when it appears.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </LegalSection>
    </LegalPage>
  );
}
