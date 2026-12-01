import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { WorkplaceOff } from "@/components/workplace/WorkplaceOff";
import { formatBusinessDateTime } from "@/lib/business-time";
import { customerDisplayName } from "@/lib/customers";
import { can } from "@/lib/permissions";
import { parseFields, staffEmailLookup, workplaceOn } from "@/lib/workplace";
import { Badge, Button, EmptyState, Input, PageHeader, Select, TableWrap, buttonClass } from "@/components/ui";
import { StartForm } from "@/components/workplace/StartForm";
import { DeleteTemplateButton } from "@/components/workplace/DeleteTemplateButton";
import { TemplateUploader } from "@/components/workplace/TemplateUploader";

export const metadata: Metadata = { title: "Workplace" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function WorkplacePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requirePermission("workplace.use");
  if (!(await workplaceOn())) return <WorkplaceOff canTurnOn={can(staff.role, "settings.manage")} />;
  const isAdmin = can(staff.role, "workplace.templates");
  const params = await searchParams;
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  const templateFilter = first(params.template) || undefined;

  // Uploads never confirmed (closed tab) are tidied away after an hour.
  await db.formTemplate.deleteMany({ where: { status: "UPLOADING", createdAt: { lt: new Date(Date.now() - 3600_000) } } });

  const formWhere: Prisma.FilledFormWhereInput = {
    ...(templateFilter ? { templateId: templateFilter } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { customer: { OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } },
          ],
        }
      : {}),
  };
  const [templates, forms, customers] = await Promise.all([
    db.formTemplate.findMany({
      where: { status: "READY", ...(isAdmin ? {} : { archived: false }) },
      orderBy: [{ archived: "asc" }, { name: "asc" }],
      select: { id: true, name: true, description: true, fields: true, pageCount: true, archived: true, _count: { select: { filledForms: true } } },
    }),
    db.filledForm.findMany({
      where: formWhere,
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: { id: true, title: true, version: true, updatedAt: true, updatedById: true, template: { select: { name: true } }, customer: { select: { id: true, firstName: true, lastName: true } } },
    }),
    db.customer.findMany({ where: { deletedAt: null }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], take: 2000, select: { id: true, firstName: true, lastName: true, email: true } }),
  ]);
  const editorEmail = await staffEmailLookup(forms.map((f) => f.updatedById));
  const active = templates.filter((t) => !t.archived);
  const searching = Boolean(q || templateFilter);

  return (
    <div className="space-y-8">
      <PageHeader title="Workplace" description="Fill out PDF forms with the customer's details already in place. Save them, and update them later; every save is kept as a version." />

      {active.length === 0 ? (
        <EmptyState title="No forms to fill out yet">{isAdmin ? "Add a fillable PDF under Form templates below." : "Ask an admin to add the PDF forms you use."}</EmptyState>
      ) : (
        <StartForm
          templates={active.map((t) => ({ id: t.id, name: t.name, description: t.description, fields: parseFields(t.fields).filter((f) => !f.hidden).length, pages: t.pageCount }))}
          customers={customers.map((c) => ({ id: c.id, name: customerDisplayName(c), email: c.email }))}
        />
      )}

      <section aria-labelledby="saved-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="saved-heading" className="text-xl font-bold text-ink">
            {searching ? "Saved forms" : "Recent forms"}
          </h2>
          <form method="get" className="flex flex-wrap items-end gap-2" role="search" aria-label="Search saved forms">
            <Input name="q" type="search" defaultValue={q} placeholder="Title or customer" aria-label="Title or customer" className="w-56!" />
            <Select name="template" defaultValue={templateFilter ?? ""} aria-label="Form" className="w-48!">
              <option value="">All forms</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            <Button type="submit" variant="secondary">
              Search
            </Button>
            {searching && (
              <Link href="/admin/workplace" className={buttonClass("ghost")}>
                Clear
              </Link>
            )}
          </form>
        </div>
        {forms.length === 0 ? (
          <EmptyState title={searching ? "No saved forms match" : "No saved forms yet"}>{searching ? "Try another title or customer name." : "Forms you fill out and save appear here."}</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="bg-mist text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Form</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Last saved</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {forms.map((f) => (
                  <tr key={f.id} className="align-top hover:bg-mist/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/workplace/forms/${f.id}`} className="font-semibold text-navy hover:underline">
                        {f.title}
                      </Link>
                      <p className="text-xs text-ink-muted">{f.template.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      {f.customer ? (
                        <Link href={`/admin/customers/${f.customer.id}`} className="text-ink hover:underline">
                          {customerDisplayName(f.customer)}
                        </Link>
                      ) : (
                        <span className="text-ink-muted">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {formatBusinessDateTime(f.updatedAt)}
                      <p className="text-xs text-ink-muted">
                        Version {f.version} · {editorEmail(f.updatedById)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link href={`/admin/workplace/forms/${f.id}`} className={buttonClass("secondary", "sm")}>
                          Update
                        </Link>
                        <a href={`/api/workplace/forms/${f.id}`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
                          PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </section>

      {isAdmin && (
        <section aria-labelledby="templates-heading" className="space-y-4">
          <h2 id="templates-heading" className="text-xl font-bold text-ink">
            Form templates
          </h2>
          {templates.length > 0 && (
            <ul className="divide-y divide-line rounded-xl border border-line bg-white">
              {templates.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className={`flex items-center gap-2 font-semibold ${t.archived ? "text-ink-muted" : "text-ink"}`}>
                      {t.name} {t.archived && <Badge>Archived</Badge>}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {parseFields(t.fields).length} fields · {t.pageCount} page{t.pageCount === 1 ? "" : "s"} · used {t._count.filledForms} time{t._count.filledForms === 1 ? "" : "s"}
                    </p>
                  </div>
                  <Link href={`/admin/workplace/templates/${t.id}`} className={buttonClass("secondary", "sm")}>
                    Labels and prefill
                  </Link>
                  <a href={`/api/workplace/templates/${t.id}/file`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
                    Blank PDF
                  </a>
                  {t._count.filledForms === 0 ? (
                    <DeleteTemplateButton id={t.id} name={t.name} />
                  ) : (
                    <span className="text-xs text-ink-muted">Used by saved forms, so it can only be archived.</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <details className="group rounded-xl border border-line bg-white" open={templates.length === 0}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold text-navy hover:bg-mist">
              Add a form template
              <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
            </summary>
            <div className="border-t border-line p-4">
              <TemplateUploader />
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
