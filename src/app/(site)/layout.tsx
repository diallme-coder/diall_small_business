import type { ReactNode } from "react";
import { Archivo, Inter } from "next/font/google";
import { getBusiness } from "@/lib/business-settings";
import { PromoBanner } from "@/components/site/PromoBanner";
import { SampleNotice } from "@/components/site/SampleNotice";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ChatWidget } from "@/components/chat/ChatWidget";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { isSample, services } = await getBusiness();
  return (
    <div className={`${inter.variable} ${archivo.variable} font-sans`}>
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
      {services.liveChat && <ChatWidget />}
    </div>
  );
}
