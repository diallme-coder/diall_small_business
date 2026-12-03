import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/site/LegalPage";
import { getBusiness } from "@/lib/business-settings";
import { DISCLAIMERS } from "@/lib/disclaimers";

export const metadata: Metadata = { title: "Privacy policy" };

// Written to cover: the GLBA Privacy Rule (tax preparers are "financial institutions"),
// IRC §7216 limits on tax return information, the FTC Safeguards Rule, NY GBL §899-aa/bb
// (SHIELD Act) and CAN-SPAM. See docs/legal-review.md. Have a New York attorney confirm before launch.

export default async function PrivacyPage() {
  const business = await getBusiness();
  const mail = <a href={`mailto:${business.email}`}>{business.email}</a>;
  const phone = <a href={`tel:${business.phoneE164}`}>{business.phone}</a>;
  return (
    <LegalPage title="Privacy policy">
      <LegalSection title="Summary">
        <ul>
          <li>We collect only what we need to prepare your taxes, ship your packages and run our office.</li>
          <li>We do not sell your personal information, and we do not share it with other companies for their own marketing.</li>
          <li>Tax return information is used only to prepare and file your return unless you give us signed consent.</li>
          <li>Documents you upload are stored privately and encrypted, and every staff download is logged.</li>
          <li>We count visits, the steps people take on our forms and taps on our call and book buttons, in totals, with no cookies and no way to identify you.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who we are">
        <p>
          {business.legalName} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) runs this website and our office at {business.fullAddress}. Contact us about privacy at {mail} or {phone}.
        </p>
        <p>
          Because we prepare tax returns, federal law treats us as a financial institution. This notice explains what nonpublic personal information we collect, how we use and share it, and how we protect it.
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <ul>
          <li><strong>Contact details:</strong> name, email, phone, address and preferred language, from forms, sign-up, or when you visit us.</li>
          <li><strong>Appointment details:</strong> the service you want, date, time and notes you add.</li>
          <li><strong>Tax information:</strong> the documents you upload or bring (for example W-2s, 1099s, a driver license or passport, business records) and the information on your tax return.</li>
          <li><strong>Payment records:</strong> invoices, receipts and payment status. Card payments are handled by our payment processor, Stripe; we never receive or store your full card number.</li>
          <li><strong>Shipping details:</strong> sender and recipient names and addresses, package details and tracking numbers.</li>
          <li><strong>Sign-in records:</strong> when you sign in to your account, the IP address and country the sign-in came from. We keep these records for one year, then delete them. Staff use them to check who is signed in and to protect accounts.</li>
          <li><strong>Messages and quote requests</strong> you send us, and your email if you join our newsletter.</li>
          <li><strong>Live chat:</strong> the messages and any files you send in our website chat. Our staff read them to help you. You can send files only after a staff member turns that on for your chat.</li>
          <li><strong>Activity records:</strong> when you sign in, and what you change, upload or download on this site (for example booking an appointment or downloading a receipt), with the time and your IP address. Only our administrators can see them, to keep accounts and documents secure. We keep them for two years.</li>
          <li><strong>Technical data:</strong> your IP address and basic request data, used to keep the site secure and stop abuse of our forms, and the cookies our sign-in provider needs.</li>
        </ul>
        <p>
          Our website forms never ask for your Social Security number, ITIN, or bank or card numbers. Please don&rsquo;t type them into a message. If you need to give us them, do it in person or as a document upload in your account.
        </p>
      </LegalSection>

      <LegalSection title="How we use it">
        <ul>
          <li>To prepare, review and e-file your tax returns and ITIN applications, and to answer questions from you about them.</li>
          <li>To book and manage appointments, ship packages, notarize documents and print or copy for you.</li>
          <li>To bill you, take payments and give you receipts.</li>
          <li>To answer your messages, chats and quote requests.</li>
          <li>To keep our systems and your information secure, and to meet our legal and record-keeping duties.</li>
          <li>To send our newsletter, only if you signed up for it.</li>
        </ul>
        <p>{DISCLAIMERS.taxInfoUse}</p>
      </LegalSection>

      <LegalSection title="How we count visits">
        <p>
          We count visits to our busiest pages, the steps people take on the booking, shipping quote, package tracking and refund estimator
          pages, and taps on the call and book buttons in our header and phone quick-action bar, so we can tell which parts of the site help and
          which need work.
        </p>
        <ul>
          <li>
            The counts are totals stored in our own database: views of a page per day, and how many times a step was completed or a button was tapped. We do not store
            your IP address, a cookie, a device or account identifier with them, and we cannot single out one visitor.
          </li>
          <li>We never record what you type: no name, email, phone, tracking number, income, refund or other tax figure.</li>
          <li>
            The counting code is part of this website. No advertising or analytics company receives this data, and there are no analytics cookies
            to accept or turn off.
          </li>
          <li>If your browser sends Do Not Track or Global Privacy Control, we do not count your visit at all.</li>
          <li>These counts are not part of your client file and are not used to make decisions about you.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who we share it with">
        <p>We do not sell your personal information. We share it only:</p>
        <ul>
          <li>With the IRS and state tax agencies when we file your return or ITIN application.</li>
          <li>With our office in Niamey, Niger, and with customs authorities, when we ship a package between the United States and Niger for you.</li>
          <li>With the licensed money transmitter we work with, when you send money through us.</li>
          <li>
            With service providers that run our systems for us under contracts that require them to protect your information: website hosting, our database, sign-in (Clerk), card payments (Stripe), encrypted document storage (Vercel) and shipping status emails (Resend).
          </li>
          <li>When the law requires it, for example a subpoena, or to protect against fraud or a security threat.</li>
          <li>With anyone else only if you ask us to, or give us written consent.</li>
        </ul>
        <p>Because we do not share your information in ways that federal law lets you opt out of, there is nothing you need to do to limit sharing.</p>
      </LegalSection>

      <LegalSection title="How we protect it">
        <p>
          We keep a written information security program, as the FTC Safeguards Rule requires of tax preparers. Uploaded documents are stored in a private, encrypted storage bucket. They are encrypted in transit and at rest and opened only through links that expire within minutes. Only you and our staff can open your documents, and every staff download is recorded in an audit log. Staff accounts must use two-step verification, and staff can see client information only as their job needs.
        </p>
      </LegalSection>

      <LegalSection title="If there is a data breach">
        <p>
          If your personal information is compromised in a security breach, we will notify you as required by New York law, which generally means within 30 days of discovering it. We will also notify the government agencies the law requires, including the FTC when a breach affects 500 or more people.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <ul>
          <li>Tax returns, tax documents and client records: for at least three years after the return period, as federal law requires of tax preparers, and longer if New York rules or an open matter require it. After that we delete or securely destroy them.</li>
          <li>Invoices and receipts: as long as tax and accounting rules require.</li>
          <li>Messages and quote requests: up to two years.</li>
          <li>Newsletter email: until you unsubscribe.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your choices and rights">
        <ul>
          <li>You can ask to see, correct or delete the information we hold about you. Email {mail} or call {phone}. We may need to confirm your identity first. Some records we must keep by law; if so, we will tell you.</li>
          <li>
            You can unsubscribe from our newsletter at any time with the link in every email or on our <Link href="/unsubscribe">unsubscribe page</Link>. We stop within 10 business days.
          </li>
          <li>You can ask us to stop calling or texting you about marketing at any time.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies and other sites">
        <p>
          We use only the cookies needed to keep you signed in and secure. We do not use advertising or analytics cookies. The map on our contact page loads from Google, and pages we link to (such as Stripe&rsquo;s payment page) have their own privacy policies.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>This website is for adults. We do not knowingly collect information online from children under 13. Parents may bring a child&rsquo;s documents to our office when the child is listed on their return.</p>
      </LegalSection>

      <LegalSection title="Changes to this policy">
        <p>When we change this policy we update the date at the top. If a change affects how we share your information, we will tell you before it takes effect.</p>
      </LegalSection>
    </LegalPage>
  );
}
