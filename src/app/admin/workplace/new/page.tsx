import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { WorkplaceOff } from "@/components/workplace/WorkplaceOff";
import { can } from "@/lib/permissions";
import { customerDisplayName } from "@/lib/customers";
import { formatBusinessDate } from "@/lib/business-time";
import { currentPrefill, parseFields, workplaceOn } from "@/lib/workplace";
import { PageHeader } from "@/components/ui";
import { FormFiller } from "@/components/workplace/FormFiller";

export const metadata: Metadata = { title: "Fill out a form" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Option 1: a new form, with the predefined information already filled in. */
export default async function NewFormPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requirePermission("workplace.use");
  if (!(await workplaceOn())) return <WorkplaceOff canTurnOn={can(staff.role, "settings.manage")} />;
  const params = await searchParams;
  const templateId = first(params.template) ?? "";
  const customerId = first(params.customer) || null;

  const [template, customer] = await Promise.all([
    db.formTemplate.findFirst({ where: { id: templateId, status: "READY", archived: false } }),
    customerId ? db.customer.findFirst({ where: { id: customerId, deletedAt: null }, select: { id: true, firstName: true, lastName: true } }) : null,
  ]);
  if (!template) notFound();
  const fields = parseFields(template.fields);
  const prefill = await currentPrefill(fields, customer?.id ?? null, staff.email);
  const title = `${template.name}${customer ? ` for ${customerDisplayName(customer)}` : ""}, ${formatBusinessDate(new Date())}`;

  return (
    <div className="space-y-6">
      <p>
        <Link href="/admin/workplace" className="text-sm font-semibold text-navy underline">
          ← Workplace
        </Link>
      </p>
      <PageHeader
        title={`Fill out: ${template.name}`}
        description={customer ? `Customer details for ${customerDisplayName(customer)} are already filled in where the form asks for them. Check them, complete the rest and save.` : "No customer chosen: only your business details, today's date and default answers are filled in."}
        actions={
          <a href={`/api/workplace/templates/${template.id}/file`} target="_blank" rel="noopener" className="text-sm font-semibold text-navy underline">
            View blank PDF
          </a>
        }
      />
      <FormFiller templateId={template.id} customerId={customer?.id} initialTitle={title.slice(0, 160)} fields={fields} initialValues={prefill} prefill={prefill} />
    </div>
  );
}
