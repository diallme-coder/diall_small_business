import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { getBusiness } from "@/lib/business-settings";
import { AdminNav } from "@/components/shell/AdminNav";

export const metadata: Metadata = { title: "Staff admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Layouts are not a security boundary (they are skipped on client navigation and
  // do not guard server actions), so every admin page and action calls requireStaff() too.
  const user = await requireStaff();
  const business = await getBusiness();

  return (
    <div className="min-h-dvh bg-mist lg:flex">
      <AdminNav role={user.role} workplace={business.workplace} />
      <main id="main" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">
        {children}
      </main>
    </div>
  );
}
