import { ShellNav } from "./ShellNav";
import type { NavItem } from "./NavLinks";

const CUSTOMER_LINKS: NavItem[] = [
  { href: "/dashboard", label: "Overview", exact: true },
  { href: "/dashboard/appointments", label: "Appointments" },
  { href: "/dashboard/documents", label: "Documents" },
  { href: "/dashboard/invoices", label: "Invoices & receipts" },
  { href: "/dashboard/shipments", label: "Shipments" },
  { href: "/dashboard/images", label: "Image library" },
];

export function DashboardNav({ showAdminLink = false }: { showAdminLink?: boolean }) {
  const items = showAdminLink ? [...CUSTOMER_LINKS, { href: "/admin", label: "Admin" }] : CUSTOMER_LINKS;
  return <ShellNav area="My account" items={items} />;
}
