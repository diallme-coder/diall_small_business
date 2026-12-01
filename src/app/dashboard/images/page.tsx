import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { imageSearchWhere } from "@/lib/image-library";
import { Button, EmptyState, Input, PageHeader } from "@/components/ui";
import { SelectImageButton } from "@/components/images/SelectImageButton";

export const metadata: Metadata = { title: "Image library" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 60;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ImageLibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("images.browse");
  const params = await searchParams;
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  const categoryId = first(params.category) || undefined;
  const mine = first(params.view) === "selected";
  const page = Math.max(1, Math.min(100, Number(first(params.page)) || 1));

  // Users only ever see approved images.
  const where: Prisma.LibraryImageWhereInput = {
    ...imageSearchWhere({ q, categoryId, status: "APPROVED" }),
    ...(mine ? { selections: { some: { userId: user.id } } } : {}),
  };
  const [categories, images, total, selectedCount] = await Promise.all([
    db.imageCategory.findMany({
      where: { images: { some: { status: "APPROVED" } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    db.libraryImage.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, title: true, altText: true, description: true, category: { select: { name: true } }, selections: { where: { userId: user.id }, select: { userId: true } } },
    }),
    db.libraryImage.count({ where }),
    db.imageSelection.count({ where: { userId: user.id, image: { status: "APPROVED" } } }),
  ]);

  const href = (changes: Record<string, string | undefined>) => {
    const next = { q: q || undefined, category: categoryId, view: mine ? "selected" : undefined, ...changes };
    const p = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => Boolean(e[1])));
    const s = p.toString();
    return s ? `/dashboard/images?${s}` : "/dashboard/images";
  };
  const chip = (active: boolean) =>
    `rounded-full px-4 py-2 text-sm font-semibold ${active ? "bg-navy text-white" : "bg-white text-ink ring-1 ring-line hover:bg-navy-50"}`;
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader title="Image library" description="Browse our images and select the ones you want. Your selection is saved to your account." />

      <nav aria-label="Library views" className="flex flex-wrap gap-2">
        <Link href={href({ view: undefined, page: undefined })} aria-current={!mine ? "page" : undefined} className={chip(!mine)}>
          All images
        </Link>
        <Link href={href({ view: "selected", page: undefined })} aria-current={mine ? "page" : undefined} className={chip(mine)}>
          My selection ({selectedCount})
        </Link>
      </nav>

      <form method="get" role="search" className="flex flex-wrap gap-3">
        {mine && <input type="hidden" name="view" value="selected" />}
        {categoryId && <input type="hidden" name="category" value={categoryId} />}
        <Input name="q" type="search" defaultValue={q} placeholder="Search images" aria-label="Search images" className="max-w-md flex-1" />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {categories.length > 0 && (
        <nav aria-label="Categories" className="flex flex-wrap gap-2">
          <Link href={href({ category: undefined, page: undefined })} aria-current={!categoryId ? "page" : undefined} className={chip(!categoryId)}>
            All categories
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={href({ category: c.id, page: undefined })} aria-current={categoryId === c.id ? "page" : undefined} className={chip(categoryId === c.id)}>
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      {images.length === 0 ? (
        <EmptyState title={mine ? "Nothing selected yet" : "No images found"}>
          {mine ? "Press Select on any image to add it here." : q ? "Try a different word or category." : "Images will appear here once they are added."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((image) => (
            <li key={image.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
              <a href={`/api/images/${image.id}`} target="_blank" rel="noopener" className="block aspect-[4/3] bg-slate-100">
                {/* A plain img: the file is streamed by our own access-checked route. */}
                <img src={`/api/images/${image.id}`} alt={image.altText} loading="lazy" className="h-full w-full object-cover" />
              </a>
              <div className="flex flex-1 flex-col gap-2 p-3">
                <div>
                  <p className="font-semibold text-ink">{image.title}</p>
                  {image.category && <p className="text-sm text-ink-muted">{image.category.name}</p>}
                  {image.description && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{image.description}</p>}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2">
                  <SelectImageButton imageId={image.id} title={image.title} initiallySelected={image.selections.length > 0} />
                  <a href={`/api/images/${image.id}?download=1`} className="text-sm font-semibold text-navy underline">
                    Download
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          {page > 1 && (
            <Link href={href({ page: String(page - 1) })} className="font-semibold text-navy underline">
              ← Previous
            </Link>
          )}
          <span className="text-ink-muted">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={href({ page: String(page + 1) })} className="font-semibold text-navy underline">
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
