import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { ButtonLink, EmptyState, Input, PageHeader, TableWrap, Button } from "@/components/ui";
import { customerDisplayName } from "@/lib/customers";
import { formatBusinessDate } from "@/lib/business-time";

export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 25;
const MAX_SEARCH_TERMS = 5;

/** Every search word must match the name, email or phone of the customer. */
function searchFilter(query: string): Prisma.CustomerWhereInput {
  const terms = query.split(/\s+/).filter(Boolean).slice(0, MAX_SEARCH_TERMS);
  return {
    deletedAt: null,
    AND: terms.map((term) => ({
      OR: [
        { firstName: { contains: term, mode: "insensitive" } },
        { lastName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { phone: { contains: term } },
      ],
    })),
  };
}

function pageHref(query: string, page: number): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/customers?${qs}` : "/admin/customers";
}

type SearchParam = string | string[] | undefined;

const firstValue = (value: SearchParam): string => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: SearchParam; page?: SearchParam }> }) {
  await requireStaff();
  const params = await searchParams;
  const query = firstValue(params.q).trim().slice(0, 100);
  const requestedPage = Math.max(1, Math.floor(Number(firstValue(params.page))) || 1);

  const where = searchFilter(query);
  const total = await db.customer.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);

  const customers = await db.customer.findMany({
    where,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <>
      <PageHeader title="Customers" actions={<ButtonLink href="/admin/customers/new">Add customer</ButtonLink>} />

      <form role="search" action="/admin/customers" className="mb-6 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">Search by name, email or phone</label>
        <Input id="q" name="q" type="search" defaultValue={query} placeholder="Search by name, email or phone" maxLength={100} />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {customers.length === 0 ? (
        <EmptyState title={query ? "No customers match that search" : "No customers yet"}>
          {query ? <Link href="/admin/customers" className="font-semibold text-navy underline">Clear search</Link> : "Add your first customer to get started."}
        </EmptyState>
      ) : (
        <TableWrap>
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Customers, page {page} of {pageCount}</caption>
            <thead className="bg-mist text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                <th scope="col" className="px-4 py-3 font-semibold">Email</th>
                <th scope="col" className="px-4 py-3 font-semibold">Phone</th>
                <th scope="col" className="px-4 py-3 font-semibold">Language</th>
                <th scope="col" className="px-4 py-3 font-semibold">Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <th scope="row" className="px-4 py-3 font-semibold">
                    <Link href={`/admin/customers/${customer.id}`} className="inline-flex min-h-11 items-center text-navy underline">
                      {customerDisplayName(customer)}
                    </Link>
                  </th>
                  <td className="px-4 py-3 break-all">{customer.email ?? "-"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{customer.phone ?? "-"}</td>
                  <td className="px-4 py-3">{customer.preferredLanguage}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(customer.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? <ButtonLink href={pageHref(query, page - 1)} variant="secondary">Previous</ButtonLink> : <span />}
          <p className="text-sm text-ink-muted">Page {page} of {pageCount} ({total} customers)</p>
          {page < pageCount ? <ButtonLink href={pageHref(query, page + 1)} variant="secondary">Next</ButtonLink> : <span />}
        </nav>
      )}
    </>
  );
}
