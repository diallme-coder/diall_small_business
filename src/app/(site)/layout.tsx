import type { ReactNode } from "react";
import { getBusiness } from "@/lib/business-settings";
import { PromoBanner } from "@/components/site/PromoBanner";
import { SampleNotice } from "@/components/site/SampleNotice";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteStructuredData } from "@/components/site/StructuredData";
import { StickyActionBar } from "@/components/site/StickyActionBar";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { CtaTracking } from "@/components/analytics/CtaTracking";
import { SiteAnalytics } from "@/components/analytics/SiteAnalytics";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { isSample, services } = await getBusiness();
  return (
    // The bottom padding keeps the footer's last lines clear of the fixed quick-action bar on phones.
    <div className="pb-14 lg:pb-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-navy focus:shadow-lg focus-visible:outline-3 focus-visible:outline-signal"
      >
        Skip to main content
      </a>
      {isSample && <SampleNotice />}
      <PromoBanner />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter />
      <SiteStructuredData />
      <StickyActionBar />
      {services.liveChat && <ChatWidget />}
      <SiteAnalytics />
      <CtaTracking />
    </div>
  );
}
