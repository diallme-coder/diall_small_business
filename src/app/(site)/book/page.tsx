import type { Metadata } from "next";
import { BookingForm } from "@/components/booking/BookingForm";
import { PageHeader } from "@/components/ui";
import { TaxRightsNotice } from "@/components/site/TaxRightsNotice";
import { hoursSummary } from "@/components/site/hours";
import { BUSINESS } from "@/lib/business";
import { getBusiness } from "@/lib/business-settings";
import { bookableServices } from "@/lib/business-profile";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getBusiness();
  return { title: "Book a Tax Appointment", description: `Request a tax consultation, tax filing or business tax appointment at ${name} in the Bronx.` };
}

export default async function BookPage() {
  const business = await getBusiness();
  const services = bookableServices(business.services);
  if (services.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <PageHeader title="Appointments" description={`We are not taking online bookings right now. Please call us at ${business.phone}.`} />
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Book a tax appointment"
        description={`Pick a service, a day and a time. We will call you to confirm. Languages: ${BUSINESS.languages.join(", ")}.`}
      />
      <div className="mb-6">
        <TaxRightsNotice />
      </div>
      <BookingForm
        hoursText={hoursSummary(business.hours)}
        phone={business.phone}
        phoneE164={business.phoneE164}
        services={services}
        schedule={{ hours: business.hours, closedDates: business.closedDates }}
      />
    </div>
  );
}
