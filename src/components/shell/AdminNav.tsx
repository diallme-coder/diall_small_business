import type { Role } from "@prisma/client";
import { can, type Permission } from "@/lib/permissions";
import { ShellNav } from "./ShellNav";
import type { NavItem } from "./NavLinks";

// Grouped by the task a person is doing, so a 14-item list reads as five short ones.
const ADMIN_LINKS: Array<NavItem & { needs?: Permission }> = [
  { href: "/admin", label: "Reports", exact: true },
  { href: "/admin/customers", label: "Customers", group: "Clients" },
  { href: "/admin/tax-clients", label: "Tax clients", group: "Clients" },
  { href: "/admin/appointments", label: "Appointments", group: "Clients" },
  { href: "/admin/billing", label: "Billing", group: "Clients" },
  { href: "/admin/reports/sales-tax", label: "Sales tax", group: "Clients" },
  { href: "/admin/inbox", label: "Inbox", group: "Messages" },
  { href: "/admin/chat", label: "Live chat", group: "Messages" },
  { href: "/admin/shipping", label: "Shipping", group: "Operations" },
  { href: "/admin/security-lookup", label: "Security lookup", group: "Operations", needs: "security.lookup" },
  { href: "/admin/workplace", label: "Workplace forms", group: "Operations", needs: "workplace.use" },
  { href: "/admin/images", label: "Image library", group: "Settings", needs: "images.manage" },
  { href: "/admin/users", label: "Users & roles", group: "Settings", needs: "users.manageRoles" },
  { href: "/admin/activity", label: "Activity history", group: "Settings", needs: "activity.view" },
  { href: "/admin/analytics", label: "Site analytics", group: "Settings", needs: "analytics.view" },
  { href: "/admin/settings", label: "Business settings", group: "Settings", needs: "settings.manage" },
  { href: "/admin/appearance", label: "Website appearance", group: "Settings", needs: "settings.manage" },
  { href: "/dashboard", label: "My account", exact: true, group: "Account" },
];

/** Links the role can use, minus staff tools an admin turned off; the pages check again on the server. */
export function AdminNav({ role, workplace }: { role: Role; workplace: boolean }) {
  const items = ADMIN_LINKS.filter((l) => (!l.needs || can(role, l.needs)) && (workplace || l.href !== "/admin/workplace")).map(({ needs: _needs, ...link }) => link);
  return <ShellNav area="Staff admin" items={items} />;
}
