import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { DocumentStatus, Prisma } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Button, EmptyState, Field, Input, PageHeader, Select, TableWrap } from "@/components/ui";
import { customerDisplayName } from "@/lib/customers";
import { DOCUMENT_STATUS, RETURN_STATUS, RETURN_TYPE } from "@/lib/status-display";

export const metadata: Metadata = { title: "Tax clients" };
export const dynamic = "force-dynamic";

const LISTED_STATUSES: DocumentStatus[] = ["RECEIVED", "REVIEWED", "REJECTED"];
const MAX_ROWS = 100;

type RawSearchParams = Record<string, string | string[] | undefined>;
type Filters = { q?: string; status?: string; year?: string };

const firstValue = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

function buildWhere({ q, status, year }: Filters): Prisma.CustomerWhereInput {
  const and: Prisma.CustomerWhereInput[] = [{ deletedAt: null }];
  const term = q?.trim().slice(0, 100);
  if (term) {
    and.push({
      OR: [
        { firstName: { contains: term, mode: "insensitive" } },
        { lastName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { phone: { contains: term } },
      ],
    });
  } else {
    // Without a search, list only clients who have something to work on.
    and.push({ OR: [{ documents: { some: { status: { in: LISTED_STATUSES } } } }, { taxReturns: { some: {} } }] });
  }
  const docStatus = LISTED_STATUSES.find((s) => s === status);
  if (docStatus) and.push({ documents: { some: { status: docStatus } } });
  const taxYear = Number(year);
  if (Number.isInteger(taxYear) && taxYear >= 2000 && taxYear <= 2100) {
    and.push({ OR: [{ taxReturns: { some: { taxYear } } }, { documents: { some: { taxYear, status: { in: LISTED_STATUSES } } } }] });
  }
  return { AND: and };
}

export default async function TaxClientsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireStaff();
  const raw = await searchParams;
  // A customer filter (from the customer page's related-records links) opens that client's page.
  const customerId = firstValue(raw.customerId);
  if (customerId) redirect(`/admin/tax-clients/${encodeURIComponent(customerId)}`);
  const params: Filters = { q: firstValue(raw.q), status: firstValue(raw.status), year: firstValue(raw.year) };
  const customers = await db.customer.findMany({
    where: buildWhere(params),
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: MAX_ROWS,
    select: {
      id: true, firstName: true, lastName: true, email: true, phone: true,
      documents: { where: { status: { in: LISTED_STATUSES } }, select: { status: true } },
      taxReturns: { orderBy: { taxYear: "desc" }, select: { id: true, taxYear: true, returnType: true, status: true } },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Tax clients" description="Document status and return progress for each client." />

      <form method="get" className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-4 sm:items-end">
        <Field id="q" label="Search name, email or phone">
          <Input id="q" name="q" defaultValue={params.q ?? ""} maxLength={100} />
        </Field>
        <Field id="status" label="Has documents that are">
          <Select id="status" name="status" defaultValue={params.status ?? ""}>
            <option value="">Any status</option>
            {LISTED_STATUSES.map((s) => <option key={s} value={s}>{DOCUMENT_STATUS[s].label}</option>)}
          </Select>
        </Field>
        <Field id="year" label="Tax year">
          <Input id="year" name="year" type="number" inputMode="numeric" min={2000} max={2100} defaultValue={params.year ?? ""} />
        </Field>
        <Button type="submit">Filter</Button>
      </form>

      {customers.length === 0 ? (
        <EmptyState title="No clients match" />
      ) : (
        <TableWrap>
          <table className="w-full text-left text-sm">
            <thead className="bg-mist text-ink">
              <tr>
                <th scope="col" className="p-3">Client</th>
                <th scope="col" className="p-3">Documents</th>
                <th scope="col" className="p-3">Tax returns</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line align-top">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="p-3">
                    <Link href={`/admin/tax-clients/${c.id}`} className="font-semibold text-navy underline">{customerDisplayName(c)}</Link>
                    <p className="text-ink-muted">{c.email ?? c.phone ?? ""}</p>
                  </td>
                  <td className="space-x-1 p-3">
                    {LISTED_STATUSES.map((s) => {
                      const count = c.documents.filter((d) => d.status === s).length;
                      return count > 0 ? <Badge key={s} tone={DOCUMENT_STATUS[s].tone}>{count} {DOCUMENT_STATUS[s].label}</Badge> : null;
                    })}
                    {c.documents.length === 0 && <span className="text-ink-muted">None</span>}
                  </td>
                  <td className="p-3">
                    {c.taxReturns.length === 0 && <span className="text-ink-muted">None</span>}
                    <ul className="space-y-1">
                      {c.taxReturns.map((r) => (
                        <li key={r.id}>{r.taxYear} {RETURN_TYPE[r.returnType].label}: {RETURN_STATUS[r.status].label}</li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
      {customers.length === MAX_ROWS && <p className="text-sm text-ink-muted">Showing the first {MAX_ROWS} clients. Narrow the search to see others.</p>}
    </div>
  );
}
