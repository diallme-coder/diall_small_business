import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEFAULT_PROFILE, parseStoredProfile } from "@/lib/business-profile";
import { BUSINESS_SETTINGS_ID } from "@/lib/business-settings";
import { formatBusinessDateTime } from "@/lib/business-time";
import { emailConfigured } from "@/lib/email";
import { BusinessSettingsForm } from "./BusinessSettingsForm";

export const metadata: Metadata = { title: "Business settings" };
export const dynamic = "force-dynamic";

export default async function BusinessSettingsPage() {
  await requireAdmin();
  // Read straight from the database (not the site cache) so the form always shows what is saved.
  const row = await db.businessSettings.findUnique({ where: { id: BUSINESS_SETTINGS_ID } });
  const saved = row ? parseStoredProfile(row.data) : null;
  const editor = row?.updatedById ? await db.user.findUnique({ where: { id: row.updatedById }, select: { email: true } }) : null;

  return (
    <>
      <PageHeader
        title="Business settings"
        description="Which services are offered, plus the name, contact details, hours, prices, shipping rates and promotions shown across the website, on receipts and on labels."
      />
      {row ? (
        <p className="mb-6 text-sm text-ink-muted">
          Last saved {formatBusinessDateTime(row.updatedAt)}
          {editor ? ` by ${editor.email}` : ""}.
        </p>
      ) : (
        <p className="mb-6 text-sm text-ink-muted">Nothing saved yet. The website is showing the sample details below.</p>
      )}
      <BusinessSettingsForm initial={saved ?? DEFAULT_PROFILE} emailServiceReady={emailConfigured()} />
    </>
  );
}
