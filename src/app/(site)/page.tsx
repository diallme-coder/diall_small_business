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

export default function HomePage() {
  return (
    <>
      <Hero />
      <PromoHighlights />
      <TaxServices />
      <ShippingSection />
      <BookingSection />
      <UploadSection />
      <RefundSection />
      <ReceiptsSection />
      <CommunitySection />
      <FaqPreview />
      <NewsletterSection />
      <ContactSection />
    </>
  );
}
