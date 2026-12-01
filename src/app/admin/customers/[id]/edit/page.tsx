import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { customerDisplayName } from "@/lib/customers";
import { PageHeader } from "@/components/ui";
import { CustomerForm } from "../../CustomerForm";

export const metadata: Metadata = { title: "Edit customer" };

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;

  const customer = await db.customer.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, firstName: true, lastName: true, email: true, phone: true, whatsapp: true,
      addressLine: true, city: true, state: true, zip: true, preferredLanguage: true, notes: true,
    },
  });
  if (!customer) notFound();

  return (
    <>
      <PageHeader title={`Edit ${customerDisplayName(customer)}`} />
      <CustomerForm customer={customer} />
    </>
  );
}
