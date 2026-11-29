import { BookingSection } from "@/components/site/BookingSection";
import { CommunitySection } from "@/components/site/CommunitySection";
import { ContactSection } from "@/components/site/ContactSection";
import { FaqPreview } from "@/components/site/FaqPreview";
import { Hero } from "@/components/site/Hero";
import { NewsletterSection } from "@/components/site/NewsletterSection";
import { PromoHighlights } from "@/components/site/PromoHighlights";
import { ReceiptsSection } from "@/components/site/ReceiptsSection";
import { RefundSection } from "@/components/site/RefundSection";
import { ShippingSection } from "@/components/site/ShippingSection";
import { TaxServices } from "@/components/site/TaxServices";
import { UploadSection } from "@/components/site/UploadSection";
import { anyTaxService } from "@/lib/business-profile";
import { getBusiness } from "@/lib/business-settings";

export default async function HomePage() {
  const { services } = await getBusiness();
  const tax = anyTaxService(services);
  return (
    <>
      <Hero />
      <PromoHighlights />
      <TaxServices />
      {services.shipping && <ShippingSection />}
      {tax && <BookingSection />}
      {tax && <UploadSection />}
      {services.individualTax && <RefundSection />}
      <ReceiptsSection />
      <CommunitySection />
      <FaqPreview />
      <NewsletterSection />
      <ContactSection />
    </>
  );
}
