import type { Metadata } from "next";
import { UserButton } from "@clerk/nextjs";
import { ButtonLink, Card, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Turn on two-step verification" };

// Staff are sent here by requireStaff() until two-step verification is on for their login.
export default function StaffMfaPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center px-4 py-12">
      <Card className="space-y-4 p-8">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Turn on two-step verification</h1>
        <p className="text-ink-muted">
          Staff accounts can see client tax documents, so two-step verification is required before you can open the admin area. This protects our clients and is required by the FTC Safeguards Rule for tax preparers.
        </p>
        <ol className="ml-5 list-decimal space-y-1 text-ink-muted">
          <li>Open your account menu below and choose <strong>Manage account</strong>.</li>
          <li>Go to <strong>Security</strong> and add an authenticator app (or another second step).</li>
          <li>Come back and open the admin area again.</li>
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <UserButton />
          {/* A full page load, not a client navigation: the router may still hold the redirect that brought you here. */}
          <a href="/admin" className={buttonClass("primary", "md")}>
            Open the admin area
          </a>
          <ButtonLink href="/dashboard" variant="secondary">My dashboard</ButtonLink>
        </div>
      </Card>
    </main>
  );
}
