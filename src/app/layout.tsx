import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Archivo, Inter, Lato, Merriweather, Montserrat, Source_Sans_3 } from "next/font/google";
import { getBusiness } from "@/lib/business-settings";
import { getAppearance } from "@/lib/appearance-store";
import { themeCss } from "@/lib/appearance";
import "./globals.css";

// Every body and heading font an admin can choose. Each sets a CSS variable on <html>; themeCss picks one.
// Next.js requires each loader to be called at module scope and assigned to its own constant.
const bodyInter = Inter({ subsets: ["latin"], variable: "--font-body-inter", display: "swap" });
const bodySourceSans = Source_Sans_3({ subsets: ["latin"], variable: "--font-body-sourcesans", display: "swap" });
const bodyLato = Lato({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-body-lato", display: "swap" });
const headingArchivo = Archivo({ subsets: ["latin"], variable: "--font-display-archivo", display: "swap" });
const headingMontserrat = Montserrat({ subsets: ["latin"], variable: "--font-display-montserrat", display: "swap" });
const headingMerriweather = Merriweather({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-display-merriweather", display: "swap" });

const fontClasses = [bodyInter, bodySourceSans, bodyLato, headingArchivo, headingMontserrat, headingMerriweather]
  .map((font) => font.variable)
  .join(" ");

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getBusiness();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: `${name} | Tax Preparation & Shipping in the Bronx`, template: `%s | ${name}` },
    description: "Tax preparation, ITIN help, bookkeeping, notary, money transfer and United States–Niger shipping in the Bronx, NY.",
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: name,
      title: `${name} | Tax Preparation & Shipping in the Bronx`,
      description: "Tax preparation, ITIN help, bookkeeping, notary, money transfer and United States–Niger shipping in the Bronx, NY.",
    },
    twitter: { card: "summary", title: name },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const look = await getAppearance();
  return (
    <html lang="en" className={fontClasses}>
      <body className="min-h-dvh bg-paper text-ink antialiased font-sans">
        {/* The published colors and fonts. Values come from the validated look only (see themeCss). */}
        <style dangerouslySetInnerHTML={{ __html: themeCss(look) }} />
        <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up">
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
