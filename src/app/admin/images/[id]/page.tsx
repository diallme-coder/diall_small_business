import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { formatBusinessDateTime } from "@/lib/business-time";
import { formatBytes } from "@/lib/image-rules";
import { IMAGE_STATUS } from "@/lib/status-display";
import { Badge, Card, PageHeader } from "@/components/ui";
import { DeleteImageButton, ImageDetailsForm, ImageReviewPanel } from "@/components/images/ImageEditor";

export const metadata: Metadata = { title: "Edit image" };
export const dynamic = "force-dynamic";

export default async function AdminImagePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("images.manage");
  const { id } = await params;
  const [image, categories] = await Promise.all([
    db.libraryImage.findUnique({
      where: { id },
      include: { uploadedBy: { select: { email: true } }, reviewedBy: { select: { email: true } }, _count: { select: { selections: true } } },
    }),
    db.imageCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (!image || image.status === "UPLOADING") notFound();
  const status = IMAGE_STATUS[image.status];

  return (
    <div className="space-y-6">
      <p>
        <Link href="/admin/images" className="text-sm font-semibold text-navy underline">
          ← Image library
        </Link>
      </p>
      <PageHeader title={image.title} actions={<Badge tone={status.tone}>{status.label}</Badge>} />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card className="p-0">
            {/* A plain img: the file is streamed by our own access-checked route. */}
            <img src={`/api/images/${image.id}`} alt={image.altText} className="max-h-[32rem] w-full rounded-xl bg-slate-100 object-contain" />
          </Card>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-ink-muted">Uploaded</dt>
              <dd>
                {formatBusinessDateTime(image.createdAt)} by {image.uploadedBy.email}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-muted">Last review</dt>
              <dd>{image.reviewedAt ? `${formatBusinessDateTime(image.reviewedAt)} by ${image.reviewedBy?.email ?? "a former admin"}` : "Not reviewed yet"}</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-muted">File</dt>
              <dd>
                {image.contentType.replace("image/", "").toUpperCase()} · {formatBytes(image.sizeBytes)} ·{" "}
                <a href={`/api/images/${image.id}?download=1`} className="font-semibold text-navy underline">
                  Download
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-muted">Selected by</dt>
              <dd>
                {image._count.selections} user{image._count.selections === 1 ? "" : "s"}
              </dd>
            </div>
          </dl>
          <ImageDetailsForm
            image={{
              id: image.id,
              title: image.title,
              altText: image.altText,
              description: image.description ?? "",
              tags: image.tags.join(", "),
              categoryId: image.categoryId ?? "",
              sortOrder: image.sortOrder,
              status: image.status,
            }}
            categories={categories}
          />
        </div>
        <div className="space-y-4 lg:col-span-2">
          <ImageReviewPanel id={image.id} status={image.status} reviewNote={image.reviewNote ?? ""} />
          <DeleteImageButton id={image.id} selectedBy={image._count.selections} />
        </div>
      </div>
    </div>
  );
}
