import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { CustomerForm } from "../CustomerForm";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  await requireStaff();
  return (
    <>
      <PageHeader title="Add customer" description="For walk-in clients and anyone who has not signed up online." />
      <CustomerForm />
    </>
  );
}
