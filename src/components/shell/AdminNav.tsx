import type { Role } from "@prisma/client";
import { can, type Permission } from "@/lib/permissions";
import { ShellNav } from "./ShellNav";
import type { NavItem } from "./NavLinks";

const ADMIN_LINKS: Array<NavItem & { needs?: Permission }> = [
  { href: "/admin", label: "Reports", exact: true },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/appointments", label: "Appointments" },
  { href: "/admin/tax-clients", label: "Tax clients" },
  { href: "/admin/shipping", label: "Shipping" },
  { href: "/admin/billing", label: "Billing" },
  { href: "/admin/inbox", label: "Inbox" },
  { href: "/admin/chat", label: "Live chat" },
  { href: "/admin/workplace", label: "Workplace", needs: "workplace.use" },
  { href: "/admin/images", label: "Image library", needs: "images.manage" },
  { href: "/admin/users", label: "Users & roles", needs: "users.manageRoles" },
  { href: "/admin/activity", label: "Activity history", needs: "activity.view" },
  { href: "/admin/settings", label: "Business settings", needs: "settings.manage" },
  { href: "/dashboard", label: "My account", exact: true },
];

/** Links the role can use, minus staff tools an admin turned off; the pages check again on the server. */
export function AdminNav({ role, workplace }: { role: Role; workplace: boolean }) {
  const items = ADMIN_LINKS.filter((l) => (!l.needs || can(role, l.needs)) && (workplace || l.href !== "/admin/workplace")).map(({ needs: _needs, ...link }) => link);
  return <ShellNav area="Staff admin" items={items} />;
}
