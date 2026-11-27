import { InvoiceForm } from "@/components/billing/InvoiceForm";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const CUSTOMER_LIMIT = 2000;

export default async function NewInvoicePage() {
  await requireStaff();
  const customers = await db.customer.findMany({
    where: { deletedAt: null },
    select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: CUSTOMER_LIMIT,
  });

  return (
    <>
      <PageHeader title="New invoice" description="Choose a customer, add line items, then send it for online payment or record an in-store payment." />
      <InvoiceForm
        customers={customers.map((c) => ({
          id: c.id,
          name: `${c.lastName}, ${c.firstName}`,
          detail: [c.email, c.phone].filter(Boolean).join(" / "),
        }))}
      />
    </>
  );
}
