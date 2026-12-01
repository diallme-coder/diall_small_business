import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { UnsubscribeWithEmailForm, UnsubscribeWithTokenButton } from "@/components/contact/UnsubscribeForms";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Every newsletter email must link here as /unsubscribe?token=<unsubscribeToken> (CAN-SPAM).
export default async function UnsubscribePage({ searchParams }: Props) {
  const raw = (await searchParams).token;
  const token = Array.isArray(raw) ? raw[0] : raw;

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:py-24">
      <Card className="space-y-5 p-8">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Unsubscribe from our newsletter</h1>
        {token ? (
          <>
            <p className="text-ink-muted">Click the button to stop getting our newsletter. You&rsquo;ll still get emails about your appointments, invoices and receipts.</p>
            <UnsubscribeWithTokenButton token={token} />
          </>
        ) : (
          <>
            <p className="text-ink-muted">Enter the email address you signed up with. We stop sending within 10 business days, usually right away.</p>
            <UnsubscribeWithEmailForm />
          </>
        )}
      </Card>
    </div>
  );
}
