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
      <PageHeader title="Live chat" description="The assistant answers first and holds each chat until a team member presses Join. Chats waiting for staff are listed first. Customers can send files only after you allow it." />
      <StaffChat />
    </div>
  );
}
