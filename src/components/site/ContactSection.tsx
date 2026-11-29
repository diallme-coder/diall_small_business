import type { ReactNode } from "react";
import { ContactForm } from "@/components/contact/ContactForm";
import { Card } from "@/components/ui";
import { getBusiness } from "@/lib/business-settings";
import { BusinessHours } from "./BusinessHours";
import { contactLinks } from "./contact-links";
import { Icon, type IconName } from "./Icon";
import { MapEmbed } from "./MapEmbed";
import { Section } from "./Section";

const linkClass = "font-semibold text-navy underline underline-offset-4 hover:text-signal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

function ContactRow({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="grid size-11 flex-none place-items-center rounded-xl bg-navy-50 text-navy">
        <Icon name={icon} />
      </span>
      <div>
        <dt className="text-sm font-semibold text-ink-muted">{label}</dt>
        <dd className="mt-0.5 text-lg text-ink">{children}</dd>
      </div>
    </div>
  );
}

export async function ContactSection() {
  const business = await getBusiness();
  const { directionsHref, emailHref, phoneHref, whatsappHref } = contactLinks(business);
  return (
    <Section id="contact" eyebrow="Contact" title="Visit, call or write to us" intro="Walk in, call, message us on WhatsApp or send a note. We answer in English, Español and Français." tone="mist">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <dl className="space-y-5">
              <ContactRow icon="pin" label="Address">
                {business.fullAddress}
                <a href={directionsHref} target="_blank" rel="noopener noreferrer" className={`${linkClass} block text-base`}>
                  Get directions<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </ContactRow>
              <ContactRow icon="phone" label="Phone">
                <a href={phoneHref} className={linkClass}>
                  {business.phone}
                </a>
              </ContactRow>
              <ContactRow icon="chat" label="WhatsApp">
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  Message us on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </ContactRow>
              <ContactRow icon="mail" label="Email">
                <a href={emailHref} className={`${linkClass} break-all`}>
                  {business.email}
                </a>
              </ContactRow>
            </dl>
          </Card>
          <Card className="p-5 sm:p-6">
            <h3 className="mb-4 flex items-center gap-2 font-display text-xl font-extrabold text-navy">
              <Icon name="clock" /> Business hours
            </h3>
            <BusinessHours />
          </Card>
        </div>
        <Card className="p-5 sm:p-6">
          <h3 className="mb-4 font-display text-xl font-extrabold text-navy">Send us a message</h3>
          <ContactForm />
        </Card>
      </div>
      <div className="mt-6">
        <MapEmbed />
      </div>
    </Section>
  );
}
