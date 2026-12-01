import type { Metadata } from "next";
import Link from "next/link";
import type { ImageStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { imageSearchWhere, removeAbandonedUploads } from "@/lib/image-library";
import { IMAGE_STATUS } from "@/lib/status-display";
import { Button, EmptyState, Field, Input, PageHeader, Select, buttonClass } from "@/components/ui";
import { AdminImageGrid } from "@/components/images/AdminImageGrid";
import { ImageUploader } from "@/components/images/ImageUploader";

export const metadata: Metadata = { title: "Image library" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 120;
const TABS: ReadonlyArray<{ status?: ImageStatus; label: string }> = [
  { status: "PENDING", label: "Waiting for review" },
  { status: "APPROVED", label: "Approved" },
  { status: "REJECTED", label: "Rejected" },
  { label: "All" },
];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AdminImagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("images.manage");
  await removeAbandonedUploads();
  const params = await searchParams;
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  const categoryId = first(params.category) || undefined;
  const statusParam = first(params.status);
  const status = statusParam === "all" ? undefined : (TABS.find((t) => t.status === statusParam)?.status ?? "PENDING");

  const [categories, counts, images] = await Promise.all([
    db.imageCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.libraryImage.groupBy({ by: ["status"], _count: true }),
    db.libraryImage.findMany({
      where: imageSearchWhere({ q, categoryId, status }),
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: PAGE_SIZE,
      select: { id: true, title: true, altText: true, status: true, category: { select: { name: true } }, uploadedBy: { select: { email: true } } },
    }),
  ]);
  const count = (s?: ImageStatus) => (s ? (counts.find((c) => c.status === s)?._count ?? 0) : counts.filter((c) => c.status !== "UPLOADING").reduce((n, c) => n + c._count, 0));
  const tabHref = (s?: ImageStatus) => {
    const p = new URLSearchParams({ status: s ?? "all", ...(q ? { q } : {}), ...(categoryId ? { category: categoryId } : {}) });
    return `/admin/images?${p}`;
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Image library"
        description="Upload, review and organize the images users can browse and select."
        actions={
          <Link href="/admin/images/categories" className={buttonClass("secondary", "sm")}>
            Manage categories
          </Link>
        }
      />
      <ImageUploader categories={categories} />

      <section aria-labelledby="library-heading" className="space-y-4">
        <h2 id="library-heading" className="sr-only">
          Images
        </h2>
        <nav aria-label="Image status" className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const current = tab.status === status;
            return (
              <Link
                key={tab.label}
                href={tabHref(tab.status)}
                aria-current={current ? "page" : undefined}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${current ? "bg-navy text-white" : "bg-white text-ink ring-1 ring-line hover:bg-navy-50"}`}
              >
                {tab.label} ({count(tab.status)})
              </Link>
            );
          })}
        </nav>

        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
          <input type="hidden" name="status" value={status ?? "all"} />
          <Field id="img-q" label="Search">
            <Input id="img-q" name="q" type="search" defaultValue={q} placeholder="Title, description or tag" />
          </Field>
          <Field id="img-category" label="Category">
            <Select id="img-category" name="category" defaultValue={categoryId ?? ""}>
              <option value="">All categories</option>
              <option value="none">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        {images.length === 0 ? (
          <EmptyState title={status ? `No images ${IMAGE_STATUS[status].label.toLowerCase()}` : "No images yet"}>
            {status === "PENDING" ? "New uploads appear here for review." : "Try another search or tab."}
          </EmptyState>
        ) : (
          <AdminImageGrid
            images={images.map((i) => ({ id: i.id, title: i.title, altText: i.altText, status: i.status, categoryName: i.category?.name ?? null, uploadedBy: i.uploadedBy.email }))}
            categories={categories}
          />
        )}
        {images.length === PAGE_SIZE && <p className="text-sm text-ink-muted">Showing the first {PAGE_SIZE}. Search or pick a category to see others.</p>}
      </section>
    </div>
  );
}
