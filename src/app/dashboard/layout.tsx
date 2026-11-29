import type { Metadata } from "next";
import { isStaff, requireUser } from "@/lib/auth";
import { DashboardNav } from "@/components/shell/DashboardNav";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { getBusiness } from "@/lib/business-settings";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Layouts do not re-render on every navigation, so each page and action re-checks auth itself.
  const user = await requireUser();
  const { services } = await getBusiness();

  return (
    <div className="min-h-dvh bg-mist lg:flex">
      <DashboardNav showAdminLink={isStaff(user)} />
      <main id="main" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">
        {children}
      </main>
      {services.liveChat && <ChatWidget />}
    </div>
  );
}
