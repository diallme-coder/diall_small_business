import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { removeAbandonedChatUploads } from "@/lib/chat";
import { PageHeader } from "@/components/ui";
import { StaffChat } from "@/components/chat/StaffChat";

export const metadata: Metadata = { title: "Live chat" };
export const dynamic = "force-dynamic";

export default async function AdminChatPage() {
  await requireStaff();
  await removeAbandonedChatUploads();
  return (
    <div className="space-y-4">
      <PageHeader title="Live chat" description="Reply to signed-in customers. Customers can send files only after you allow it here, for the time you choose." />
      <StaffChat />
    </div>
  );
}
