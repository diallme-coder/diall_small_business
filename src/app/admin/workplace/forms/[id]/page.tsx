import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { WorkplaceOff } from "@/components/workplace/WorkplaceOff";
import { formatBusinessDateTime } from "@/lib/business-time";
import { customerDisplayName } from "@/lib/customers";
import { can } from "@/lib/permissions";
import { logView } from "@/lib/activity";
import { currentPrefill, parseFields, savedFormValues, staffEmailLookup, workplaceOn } from "@/lib/workplace";
import { Notice, PageHeader, buttonClass } from "@/components/ui";
import { FormFiller } from "@/components/workplace/FormFiller";
import { DeleteFormButton } from "@/components/workplace/DeleteFormButton";

export const metadata: Metadata = { title: "Saved form" };
export const dynamic = "force-dynamic";

/** Option 2: open a saved form, update any of its information and save a new version. */
export default async function SavedFormPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requirePermission("workplace.use");
  if (!(await workplaceOn())) return <WorkplaceOff canTurnOn={can(staff.role, "settings.manage")} />;
  const { id } = await params;
  const savedParam = (await searchParams).saved;
  const justSaved = typeof savedParam === "string" && savedParam !== "";
  const form = await db.filledForm.findUnique({
    where: { id },
    include: {
      template: true,
      customer: { select: { id: true, firstName: true, lastName: true } },
      versions: { orderBy: { version: "desc" }, select: { version: true, createdAt: true, savedById: true } },
    },
  });
  if (!form) notFound();
  await logView(staff, "workplace", "form.viewed", `Opened the saved form "${form.title}"`, { type: "form", id: form.id });

  const fields = parseFields(form.template.fields);
  const prefill = await currentPrefill(fields, form.customerId, staff.email);
  const values = savedFormValues(fields, form.values, prefill);
  const saverEmail = await staffEmailLookup(form.versions.map((v) => v.savedById));

  return (
    <div className="space-y-6">
      <p>
        <Link href="/admin/workplace" className="text-sm font-semibold text-navy underline">
          ← Workplace
        </Link>
      </p>
      <PageHeader
        title={form.title}
        description={`${form.template.name}${form.customer ? ` · ${customerDisplayName(form.customer)}` : ""} · version ${form.version}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/api/workplace/forms/${form.id}`} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>
              Open PDF
            </a>
            <a href={`/api/workplace/forms/${form.id}?download=1`} className={buttonClass("secondary", "sm")}>
              Download
            </a>
          </div>
        }
      />
      {justSaved && <Notice tone="success">Saved as version {form.version}. You can update it below and save again at any time; every version is kept.</Notice>}

      <div className="grid gap-3 md:grid-cols-2">
        <details className="group rounded-xl border border-line bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold text-ink hover:bg-mist">
            <span>
              Versions <span className="font-normal text-ink-muted">({form.versions.length})</span>
            </span>
            <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
          </summary>
          <ol className="divide-y divide-line border-t border-line text-sm">
            {form.versions.map((v) => (
              <li key={v.version} className="flex items-center justify-between gap-3 px-4 py-2">
                <span>
                  <span className="font-semibold text-ink">Version {v.version}</span>
                  {v.version === form.version && <span className="text-ink-muted"> (current)</span>}
                  <span className="block text-xs text-ink-muted">
                    {formatBusinessDateTime(v.createdAt)} · {saverEmail(v.savedById)}
                  </span>
                </span>
                <a href={`/api/workplace/forms/${form.id}?version=${v.version}`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
                  Open PDF
                </a>
              </li>
            ))}
          </ol>
        </details>
        {can(staff.role, "workplace.templates") && <DeleteFormButton id={form.id} versions={form.versions.length} />}
      </div>

      <FormFiller
        key={form.version}
        templateId={form.templateId}
        form={{ id: form.id, version: form.version }}
        initialTitle={form.title}
        fields={fields}
        initialValues={values}
        prefill={prefill}
      />
    </div>
  );
}
