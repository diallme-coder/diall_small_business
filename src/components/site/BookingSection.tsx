import { BookingForm } from "@/components/booking/BookingForm";
import { ButtonLink, Card } from "@/components/ui";
import { Section } from "./Section";
import { hoursSummary } from "./hours";
import { getBusiness } from "@/lib/business-settings";
import { bookableServices } from "@/lib/business-profile";

const STEPS = [
  { title: "Choose a service", text: "Pick the tax service you need." },
  { title: "Pick a date and time", text: "Tell us the day and the time that suit you." },
  { title: "We confirm", text: "Our office confirms your appointment with you." },
] as const;

export async function BookingSection() {
  const business = await getBusiness();
  return (
    <Section id="booking" eyebrow="Appointments" title="Book your tax appointment" intro="Reserve a time with a preparer. No Social Security or bank numbers needed to book.">
      <div className="grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <ol className="space-y-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-full bg-navy font-display font-extrabold text-white">
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-bold text-ink">{step.title}</h3>
                  <p className="text-ink-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <ButtonLink href="/book" variant="secondary" className="mt-8">
            Open the full booking page
          </ButtonLink>
        </div>
        <Card className="p-5 sm:p-6">
          <BookingForm
            hoursText={hoursSummary(business.hours)}
            phone={business.phone}
            phoneE164={business.phoneE164}
            services={bookableServices(business.services)}
            schedule={{ hours: business.hours, closedDates: business.closedDates }}
          />
        </Card>
      </div>
    </Section>
  );
}
