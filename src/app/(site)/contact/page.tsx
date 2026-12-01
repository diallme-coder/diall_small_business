import type { Metadata } from "next";
import { getBusiness } from "@/lib/business-settings";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { Card, Notice } from "@/components/ui";
import { ContactForm } from "@/components/contact/ContactForm";
import { BusinessHours } from "@/components/site/BusinessHours";
import { MapEmbed } from "@/components/site/MapEmbed";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getBusiness();
  return { title: "Contact Us", description: `Visit, call, WhatsApp or message ${name}.` };
}

export default async function ContactPage() {
  const business = await getBusiness();
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Contact Us</h1>
        <p className="text-ink-muted">Stop by, call, send a WhatsApp message or write to us below.</p>
      </header>
      {business.isSample && <Notice tone="warning">{DISCLAIMERS.sample}</Notice>}

      <div className="grid gap-8 lg:grid-cols-2">
        <Card className="space-y-5">
          <div>
            <h2 className="font-bold text-ink">Address</h2>
            <address className="not-italic text-ink">{business.fullAddress}</address>
          </div>
          <div>
            <h2 className="font-bold text-ink">Phone</h2>
            <a href={`tel:${business.phoneE164}`} className="text-navy underline">
              {business.phone}
            </a>
          </div>
          <div>
            <h2 className="font-bold text-ink">WhatsApp</h2>
            <a href={`https://wa.me/${business.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-navy underline">
              Message us on WhatsApp
            </a>
          </div>
          <div>
            <h2 className="font-bold text-ink">Email</h2>
            <a href={`mailto:${business.email}`} className="text-navy underline">
              {business.email}
            </a>
          </div>
          <div>
            <h2 className="font-bold text-ink">Hours</h2>
            <BusinessHours />
          </div>
        </Card>

        <MapEmbed />
      </div>

      <section aria-labelledby="message-heading" className="space-y-4">
        <h2 id="message-heading" className="text-2xl font-bold text-ink">
          Send us a message
        </h2>
        <Card>
          <ContactForm />
        </Card>
      </section>
    </div>
  );
}
