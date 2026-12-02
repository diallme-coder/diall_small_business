import { BookingSection } from "@/components/site/BookingSection";
import { CommunitySection } from "@/components/site/CommunitySection";
import { ContactSection } from "@/components/site/ContactSection";
import { FaqPreview } from "@/components/site/FaqPreview";
import { Hero } from "@/components/site/Hero";
import { HomeVideo } from "@/components/site/HomeVideo";
import { NewsletterSection } from "@/components/site/NewsletterSection";
import { PromoHighlights } from "@/components/site/PromoHighlights";
import { ReceiptsSection } from "@/components/site/ReceiptsSection";
import { RefundSection } from "@/components/site/RefundSection";
import { ShippingSection } from "@/components/site/ShippingSection";
import { TaxServices } from "@/components/site/TaxServices";
import { UploadSection } from "@/components/site/UploadSection";
import { anyTaxService } from "@/lib/business-profile";
import { getAppearance } from "@/lib/appearance-store";
import { getBusiness } from "@/lib/business-settings";

export default async function HomePage() {
  const { services } = await getBusiness();
  const look = await getAppearance();
  const { sections } = look;
  const tax = anyTaxService(services);
  return (
    <>
      <Hero />
      {look.heroVideoKey && <HomeVideo />}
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
