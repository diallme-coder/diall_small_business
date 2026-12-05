import { logView } from "@/lib/activity";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { GuestLinkPanel } from "@/components/guest-links/GuestLinkPanel";
import { customerDisplayName } from "@/lib/customers";
import { formatBusinessDate } from "@/lib/business-time";
import { DeleteCustomerForm } from "./DeleteCustomerForm";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;

  const customer = await db.customer.findFirst({
    where: { id, deletedAt: null },
    include: {
      _count: {
        select: { appointments: true, taxReturns: true, invoices: true, shipments: true, documents: { where: { deletedAt: null } } },
      },
    },
  });
  if (!customer) notFound();
  const name = customerDisplayName(customer);
  await logView(staff, "customers", "customer.viewed", `Opened the customer record of ${name}`, { type: "customer", id: customer.id });

  // Appointments, billing and shipping filter by ?customerId=; tax-clients has a per-customer page.
  const related = [
    { label: "Appointments", count: customer._count.appointments, href: `/admin/appointments?customerId=${customer.id}` },
    { label: "Documents and returns", count: customer._count.documents + customer._count.taxReturns, href: `/admin/tax-clients/${customer.id}` },
    { label: "Invoices", count: customer._count.invoices, href: `/admin/billing?customerId=${customer.id}` },
    { label: "Shipments", count: customer._count.shipments, href: `/admin/shipping?customerId=${customer.id}` },
  ];

  const address = [customer.addressLine, [customer.city, customer.state].filter(Boolean).join(", "), customer.zip].filter(Boolean).join(" ");
  const profile: Array<[string, string]> = [
    ["Email", customer.email ?? "Not provided"],
    ["Phone", customer.phone ? `${customer.phone}${customer.whatsapp ? " (WhatsApp)" : ""}` : "Not provided"],
    ["Address", address || "Not provided"],
    ["Preferred language", customer.preferredLanguage],
    ["Customer since", formatBusinessDate(customer.createdAt)],
  ];

  return (
    <>
      <PageHeader
        title={name}
        actions={<ButtonLink href={`/admin/customers/${customer.id}/edit`} variant="secondary">Edit</ButtonLink>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-lg font-bold text-ink">Profile</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {profile.map(([term, value]) => (
              <div key={term}>
                <dt className="text-sm font-semibold text-ink-muted">{term}</dt>
                <dd className="break-words text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {customer.notes && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-ink-muted">Staff notes</h3>
              <p className="whitespace-pre-wrap text-ink">{customer.notes}</p>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-ink">Records</h2>
          <ul className="mt-4 space-y-1">
            {related.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 font-semibold text-navy hover:bg-navy-50">
                  <span>{item.label}</span>
                  <span className="text-ink-muted">{item.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-8">
        <GuestLinkPanel customerId={customer.id} />
      </div>

      {staff.role === "ADMIN" && (
        <Card className="mt-8">
          <h2 className="text-lg font-bold text-ink">Delete customer</h2>
          <p className="mb-4 mt-1 text-sm text-ink-muted">The record is hidden, not erased. Customers with open invoices cannot be deleted.</p>
          <DeleteCustomerForm id={customer.id} name={name} />
        </Card>
      )}
    </>
  );
}
