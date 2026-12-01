import { Show } from "@clerk/nextjs";
import { ButtonLink, Card } from "@/components/ui";
import { ACCEPTED_FILES_TEXT } from "@/lib/upload-rules";
import { DOCUMENT_CATEGORY } from "@/lib/status-display";

const SECURITY_POINTS = [
  "Encrypted in transit and at rest",
  "Stored in a private bucket, never public",
  "Only you and our staff can open your files",
  "Every upload and download is recorded in an audit log",
];

export function UploadPortalTeaser() {
  return (
    <Card className="grid gap-6 md:grid-cols-2">
      <div>
        <h3 className="text-xl font-bold text-ink">Upload your tax documents securely</h3>
        <p className="mt-2 text-ink-muted">Send what we need before your visit and skip the line.</p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Documents you can upload">
          {Object.entries(DOCUMENT_CATEGORY).map(([value, { label }]) => (
            <li key={value} className="rounded-full bg-mist px-3 py-1 text-sm font-medium text-ink">{label}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink-muted">Accepted files: {ACCEPTED_FILES_TEXT}.</p>
      </div>
      <div>
        <ul className="space-y-2 text-ink">
          {SECURITY_POINTS.map((point) => (
            <li key={point} className="flex gap-2"><span aria-hidden="true" className="text-signal">&#10003;</span>{point}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Show when="signed-out">
            <ButtonLink href="/sign-up">Create an account to upload</ButtonLink>
            <ButtonLink href="/sign-in" variant="secondary">Sign in</ButtonLink>
          </Show>
          <Show when="signed-in">
            <ButtonLink href="/dashboard/documents">Go to my documents</ButtonLink>
          </Show>
        </div>
      </div>
    </Card>
  );
}
