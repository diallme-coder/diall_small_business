import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { isAdminEmail, requirePermission } from "@/lib/auth";
import { formatBusinessDate, formatBusinessDateTime } from "@/lib/business-time";
import { customerDisplayName } from "@/lib/customers";
import { ROLE_DESCRIPTION, ROLE_LABEL, ROLES } from "@/lib/permissions";
import { Badge, Button, EmptyState, Field, Input, PageHeader, Select, TableWrap } from "@/components/ui";
import { RoleSelect } from "./RoleSelect";

export const metadata: Metadata = { title: "Users & roles" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePermission("users.manageRoles");
  const params = await searchParams;
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  const roleFilter = ROLES.find((r) => r === first(params.role));

  const where: Prisma.UserWhereInput = {
    ...(roleFilter ? { role: roleFilter } : {}),
    ...(q ? { email: { contains: q, mode: "insensitive" } } : {}),
  };
  const [users, counts] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: [{ role: "desc" }, { createdAt: "desc" }],
      take: 200,
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        logoutAt: true,
        createdAt: true,
        customer: { select: { firstName: true, lastName: true } },
        signIns: { orderBy: { createdAt: "desc" }, take: 1, select: { ip: true, country: true, createdAt: true } },
      },
    }),
    db.user.groupBy({ by: ["role"], _count: true }),
  ]);
  const count = (role: Role) => counts.find((c) => c.role === role)?._count ?? 0;
  const tone = { ADMIN: "danger", STAFF: "info", CUSTOMER: "neutral" } as const;

  return (
    <div className="space-y-8">
      <PageHeader title="Users & roles" description="Choose what each person who signs in can do." />

      <ul className="grid gap-3 sm:grid-cols-3">
        {ROLES.map((role) => (
          <li key={role} className="rounded-xl border border-line bg-white p-4">
            <p className="flex items-center justify-between font-bold text-ink">
              {ROLE_LABEL[role]} <span className="text-2xl text-navy">{count(role)}</span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">{ROLE_DESCRIPTION[role]}</p>
          </li>
        ))}
      </ul>

      <form method="get" className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <Field id="users-q" label="Search by email">
          <Input id="users-q" name="q" defaultValue={q} type="search" />
        </Field>
        <Field id="users-role" label="Role">
          <Select id="users-role" name="role" defaultValue={roleFilter ?? ""}>
            <option value="">All</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>

      {users.length === 0 ? (
        <EmptyState title="No users match" />
      ) : (
        <TableWrap>
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-mist text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Email</th>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Joined</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Last sign-in</th>
                <th scope="col" className="px-4 py-3">Change role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => {
                const locked =
                  u.id === me.id ? "This is you. Another admin can change your role." : isAdminEmail(u.email) ? "Admin through the ADMIN_EMAILS setting." : undefined;
                return (
                  <tr key={u.id} className="align-top">
                    <td className="px-4 py-3 font-medium text-ink break-all">
                      {u.email}
                      <Link href={`/admin/activity?person=${u.id}`} className="mt-0.5 block text-xs font-semibold text-navy underline">
                        Activity
                      </Link>
                    </td>
                    <td className="px-4 py-3">{u.customer ? customerDisplayName(u.customer) : <span className="text-ink-muted">No customer record</span>}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={tone[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {u.status === "INACTIVE" ? <Badge tone="danger">Inactive</Badge> : <Badge tone="success">Active</Badge>}
                      {u.logoutAt && <p className="mt-1 text-xs text-ink-muted">Signs out {formatBusinessDateTime(u.logoutAt)}</p>}
                      <Link href={`/admin/users/${u.id}`} className="mt-1 block text-xs font-semibold text-navy underline">
                        Manage access
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {u.signIns[0] ? (
                        <>
                          <span className="block font-mono text-ink">{u.signIns[0].ip}</span>
                          <span className="block">{u.signIns[0].country ?? "Unknown country"}</span>
                          <span className="block text-xs">{formatBusinessDate(u.signIns[0].createdAt)}</span>
                        </>
                      ) : (
                        "None yet"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <RoleSelect userId={u.id} email={u.email} role={u.role} locked={locked} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}
      <p className="text-sm text-ink-muted">
        People appear here after their first sign-in. Staff and admins must turn on two-step sign-in before they can open the staff area.
      </p>
    </div>
  );
}
