import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { WorkplaceOff } from "@/components/workplace/WorkplaceOff";
import { formatBusinessDateTime } from "@/lib/business-time";
import { customerDisplayName } from "@/lib/customers";
import { can } from "@/lib/permissions";
import { parseFields, workplaceOn } from "@/lib/workplace";
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, TableWrap, buttonClass } from "@/components/ui";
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
    db.customer.findMany({ where: { deletedAt: null }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], take: 500, select: { id: true, firstName: true, lastName: true, email: true } }),
  ]);
  const editors = await db.user.findMany({ where: { id: { in: [...new Set(forms.map((f) => f.updatedById))] } }, select: { id: true, email: true } });
  const editorEmail = (id: string) => editors.find((e) => e.id === id)?.email ?? "a former staff member";

  return (
    <div className="space-y-8">
      <PageHeader title="Workplace" description="Fill out PDF forms with the customer's details already in place, save them, and update and save them again later. Every save is kept as a version." />

      <section aria-labelledby="templates-heading" className="space-y-4">
        <h2 id="templates-heading" className="text-xl font-bold text-ink">
          Fill out a form
        </h2>
        {templates.length === 0 ? (
          <EmptyState title="No forms yet">{isAdmin ? "Add a fillable PDF below to get started." : "Ask an admin to add the PDF forms you use."}</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {templates.map((t) => {
              const visible = parseFields(t.fields).filter((f) => !f.hidden).length;
              return (
                <li key={t.id}>
                  <Card className="flex h-full flex-col gap-3">
                    <div>
                      <p className="flex items-center gap-2 font-bold text-ink">
                        {t.name} {t.archived && <Badge tone="neutral">Archived</Badge>}
                      </p>
                      {t.description && <p className="text-sm text-ink-muted">{t.description}</p>}
                      <p className="mt-1 text-xs text-ink-muted">
                        {visible} fields · {t.pageCount} page{t.pageCount === 1 ? "" : "s"} · used {t._count.filledForms} time{t._count.filledForms === 1 ? "" : "s"}
                      </p>
                    </div>
                    {!t.archived && (
                      <form method="get" action="/admin/workplace/new" className="mt-auto space-y-2">
                        <input type="hidden" name="template" value={t.id} />
                        <Select name="customer" aria-label={`Customer for ${t.name}`} defaultValue="">
                          <option value="">No customer (blank details)</option>
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {customerDisplayName(c)}
                              {c.email ? ` (${c.email})` : ""}
                            </option>
                          ))}
                        </Select>
                        <Button type="submit" className="w-full">
                          Fill out
                        </Button>
                      </form>
                    )}
                    <div className="flex flex-wrap gap-3 text-sm">
                      <a href={`/api/workplace/templates/${t.id}/file`} target="_blank" rel="noopener" className="font-semibold text-navy underline">
                        View blank PDF
                      </a>
                      {isAdmin && (
                        <Link href={`/admin/workplace/templates/${t.id}`} className="font-semibold text-navy underline">
                          Labels and prefill
                        </Link>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="saved-heading" className="space-y-4">
        <h2 id="saved-heading" className="text-xl font-bold text-ink">
          Saved forms
        </h2>
        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_16rem_auto] sm:items-end">
          <Field id="wp-q" label="Search">
            <Input id="wp-q" name="q" type="search" defaultValue={q} placeholder="Title or customer" />
          </Field>
          <Field id="wp-template" label="Form">
            <Select id="wp-template" name="template" defaultValue={templateFilter ?? ""}>
              <option value="">All forms</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
        {forms.length === 0 ? (
          <EmptyState title="No saved forms">Forms you fill out and save appear here.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="bg-mist text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Title</th>
                  <th scope="col" className="px-4 py-3">Form</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Last saved</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {forms.map((f) => (
                  <tr key={f.id} className="align-top">
                    <td className="px-4 py-3 font-semibold text-ink">{f.title}</td>
                    <td className="px-4 py-3">{f.template.name}</td>
                    <td className="px-4 py-3">
                      {f.customer ? (
                        <Link href={`/admin/customers/${f.customer.id}`} className="text-navy underline">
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
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/admin/workplace/forms/${f.id}`} className={buttonClass("secondary", "sm")}>
                          Update
                        </Link>
                        <a href={`/api/workplace/forms/${f.id}`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
                          Open PDF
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

      {isAdmin && <TemplateUploader />}
    </div>
  );
}
