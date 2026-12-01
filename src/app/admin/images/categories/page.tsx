import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { CategoryManager } from "@/components/images/CategoryManager";

export const metadata: Metadata = { title: "Image categories" };
export const dynamic = "force-dynamic";

export default async function ImageCategoriesPage() {
  await requirePermission("images.manage");
  const categories = await db.imageCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, _count: { select: { images: true } } },
  });
  return (
    <div className="space-y-6">
      <p>
        <Link href="/admin/images" className="text-sm font-semibold text-navy underline">
          ← Image library
        </Link>
      </p>
      <PageHeader title="Image categories" description="Group library images so users can find them quickly." />
      <CategoryManager categories={categories.map((c) => ({ id: c.id, name: c.name, imageCount: c._count.images }))} />
    </div>
  );
}
