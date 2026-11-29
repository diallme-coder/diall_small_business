import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { getBusiness } from "@/lib/business-settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getBusiness();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: `${name} | Tax Preparation & Shipping in the Bronx`, template: `%s | ${name}` },
    description: "Tax preparation, ITIN help, bookkeeping, notary, money transfer and FedEx, UPS, USPS and DHL shipping in the Bronx, NY.",
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up">
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
