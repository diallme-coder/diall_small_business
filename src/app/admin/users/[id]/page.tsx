import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge, EmptyState, Notice, PageHeader, TableWrap } from "@/components/ui";
import { requirePermission } from "@/lib/auth";
import { formatBusinessDateTime } from "@/lib/business-time";
import { db } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/permissions";
import { activeSessions } from "@/lib/user-sessions";
import { UserControls } from "./UserControls";

export const metadata: Metadata = { title: "User sign-in and access" };
export const dynamic = "force-dynamic";

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("users.manageRoles");
  const { id } = await params;
  const user = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      clerkId: true,
      email: true,
      role: true,
      status: true,
      logoutAt: true,
      signIns: { orderBy: { createdAt: "desc" }, take: 100, select: { id: true, ip: true, country: true, createdAt: true } },
    },
  });
  if (!user) notFound();

  // Live sessions come from Clerk. If Clerk is unreachable the page still loads, with a notice.
  let live: Awaited<ReturnType<typeof activeSessions>> | null = null;
  try {
    live = await activeSessions(user.clerkId);
  } catch (error) {
    console.error("Listing active sessions failed.", error instanceof Error ? error.message : error);
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={user.email}
        description={`${ROLE_LABEL[user.role]} · ${user.status === "ACTIVE" ? "Active" : "Inactive"}`}
        actions={
          <Link href="/admin/users" className="text-sm font-semibold text-navy underline">
            Back to users
          </Link>
        }
      />

      <UserControls userId={user.id} status={user.status} logoutAt={user.logoutAt?.toISOString() ?? null} isSelf={user.id === me.id} />

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-navy">Signed in now</h2>
        {live === null ? (
          <Notice tone="warning">Active sessions could not be loaded from the sign-in service. Try again in a moment.</Notice>
        ) : live.length === 0 ? (
          <EmptyState title="No active sessions" />
        ) : (
          <TableWrap>
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="bg-mist text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">IP address</th>
                  <th scope="col" className="px-4 py-3">Country</th>
                  <th scope="col" className="px-4 py-3">City</th>
                  <th scope="col" className="px-4 py-3">Browser</th>
                  <th scope="col" className="px-4 py-3">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {live.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono">{s.ipAddress ?? "Unknown"}</td>
                    <td className="px-4 py-3">{s.country ?? "Unknown"}</td>
                    <td className="px-4 py-3">{s.city ?? "Unknown"}</td>
                    <td className="px-4 py-3">{s.browser ?? "Unknown"}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{s.lastActiveAt ? formatBusinessDateTime(s.lastActiveAt) : "Unknown"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-navy">Sign-in history</h2>
        <p className="text-sm text-ink-muted">The 100 most recent sign-ins. Records are kept for one year, then deleted.</p>
        {user.signIns.length === 0 ? (
          <EmptyState title="No sign-ins recorded yet" />
        ) : (
          <TableWrap>
            <table className="w-full min-w-[30rem] text-left text-sm">
              <thead className="bg-mist text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">When</th>
                  <th scope="col" className="px-4 py-3">IP address</th>
                  <th scope="col" className="px-4 py-3">Country</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {user.signIns.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDateTime(s.createdAt)}</td>
                    <td className="px-4 py-3 font-mono">{s.ip}</td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{s.country ?? "Unknown"}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>
    </div>
  );
}
