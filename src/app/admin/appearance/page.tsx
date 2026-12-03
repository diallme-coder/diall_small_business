import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getAppearanceDraft } from "@/lib/appearance-store";
import { db } from "@/lib/db";
import { formatBusinessDateTime } from "@/lib/business-time";
import { getBusiness } from "@/lib/business-settings";
import { FONT_CLASS } from "@/lib/fonts";
import { AppearanceForm } from "./AppearanceForm";

export const metadata: Metadata = { title: "Website appearance" };
export const dynamic = "force-dynamic";

export default async function AppearancePage() {
  await requireAdmin();
  const [{ draft, hasDraft, updatedAt }, images, business] = await Promise.all([
    getAppearanceDraft(),
    db.libraryImage.findMany({
      where: { status: "APPROVED" },
      select: { id: true, title: true, altText: true },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      take: 200,
    }),
    getBusiness(),
  ]);

  return (
    <>
      <PageHeader
        title="Website appearance"
        description="Change the colors, fonts, headline and tagline, which home-page sections show, and the logo and header picture. Save a draft to preview it. The website changes only when you publish."
      />
      <p className="mb-6 text-sm text-ink-muted">
        {hasDraft && updatedAt
          ? `Draft last saved ${formatBusinessDateTime(updatedAt)}.`
          : "No draft yet. The form starts from the look the website uses now."}
      </p>
      <AppearanceForm initial={draft} images={images} businessName={business.name} fontClasses={FONT_CLASS} />
    </>
  );
}
