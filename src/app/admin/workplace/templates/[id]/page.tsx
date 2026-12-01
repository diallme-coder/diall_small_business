import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { WorkplaceOff } from "@/components/workplace/WorkplaceOff";
import { can } from "@/lib/permissions";
import { parseFields, workplaceOn } from "@/lib/workplace";
import { Notice, PageHeader } from "@/components/ui";
import { TemplateEditor } from "@/components/workplace/TemplateEditor";

export const metadata: Metadata = { title: "Form template" };
export const dynamic = "force-dynamic";

export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requirePermission("workplace.templates");
  if (!(await workplaceOn())) return <WorkplaceOff canTurnOn={can(admin.role, "settings.manage")} />;
  const { id } = await params;
  const isNew = (await searchParams).new === "1";
  const template = await db.formTemplate.findUnique({ where: { id } });
  if (!template || template.status !== "READY") notFound();
  const fields = parseFields(template.fields);
  const guessed = fields.filter((f) => f.source).length;

  return (
    <div className="space-y-6">
      <p>
        <Link href="/admin/workplace" className="text-sm font-semibold text-navy underline">
          ← Workplace
        </Link>
      </p>
      <PageHeader
        title={`Template: ${template.name}`}
        description="Choose how each field is labelled for staff and what fills it in when a form is started."
        actions={
          <a href={`/api/workplace/templates/${template.id}/file`} target="_blank" rel="noopener" className="text-sm font-semibold text-navy underline">
            View blank PDF
          </a>
        }
      />
      {isNew && (
        <Notice tone="success">
          Template added: {fields.length} fields found, {guessed} matched to customer or business details automatically. Check the labels below; open the blank PDF beside this page to see where each field is.
        </Notice>
      )}
      <TemplateEditor id={template.id} name={template.name} description={template.description ?? ""} archived={template.archived} fields={fields} />
    </div>
  );
}
