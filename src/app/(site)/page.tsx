import { BookingSection } from "@/components/site/BookingSection";
import { CommunitySection } from "@/components/site/CommunitySection";
import { ContactSection } from "@/components/site/ContactSection";
import { FaqPreview } from "@/components/site/FaqPreview";
import { Hero } from "@/components/site/Hero";
import { HowItWorks } from "@/components/site/HowItWorks";
import { NewsletterSection } from "@/components/site/NewsletterSection";
import { PromoHighlights } from "@/components/site/PromoHighlights";
import { ReceiptsSection } from "@/components/site/ReceiptsSection";
import { ServicesAtAGlance } from "@/components/site/ServicesAtAGlance";
import { RefundSection } from "@/components/site/RefundSection";
import { ShippingSection } from "@/components/site/ShippingSection";
import { TaxServices } from "@/components/site/TaxServices";
import { UploadSection } from "@/components/site/UploadSection";
import { anyTaxService } from "@/lib/business-profile";
import { getAppearance } from "@/lib/appearance-store";
import { getBusiness } from "@/lib/business-settings";

export default async function HomePage() {
  const { services } = await getBusiness();
  const { sections } = await getAppearance();
  const tax = anyTaxService(services);
  return (
    <>
      <Hero />
      <ServicesAtAGlance />
      {tax && <HowItWorks />}
      {sections.promotions && <PromoHighlights />}
      <TaxServices />
      {services.shipping && <ShippingSection />}
      {tax && <BookingSection />}
      {tax && <UploadSection />}
      {services.individualTax && <RefundSection />}
      {sections.receipts && <ReceiptsSection />}
      {sections.community && <CommunitySection />}
      {sections.faq && <FaqPreview />}
      {sections.newsletter && <NewsletterSection />}
      <ContactSection />
    </>
  );
}
