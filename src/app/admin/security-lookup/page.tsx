import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requirePermission } from "@/lib/auth";
import { LookupForm } from "./LookupForm";

export const metadata: Metadata = { title: "Security lookup", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SecurityLookupPage() {
  // Redirects anyone without the permission. The lookup action checks it again on every call.
  await requirePermission("security.lookup");

  return (
    <>
      <PageHeader
        title="Security lookup"
        description="Read-only lookup of one IP address, domain name or file hash in a threat-intelligence service. Every lookup is recorded in the activity history."
      />
      <LookupForm />
    </>
  );
}
