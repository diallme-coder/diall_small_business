import { ShellNav } from "./ShellNav";
import type { NavItem } from "./NavLinks";

const ADMIN_LINKS: NavItem[] = [
  { href: "/admin", label: "Reports", exact: true },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/appointments", label: "Appointments" },
  { href: "/admin/tax-clients", label: "Tax clients" },
  { href: "/admin/shipping", label: "Shipping" },
  { href: "/admin/billing", label: "Billing" },
  { href: "/admin/inbox", label: "Inbox" },
  { href: "/admin/settings", label: "Business settings" },
];

export function AdminNav() {
  return <ShellNav area="Staff admin" items={ADMIN_LINKS} />;
}
