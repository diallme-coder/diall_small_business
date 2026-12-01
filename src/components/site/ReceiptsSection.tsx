import { ButtonLink } from "@/components/ui";
import { paymentsEnabled } from "@/lib/stripe";
import { Icon, type IconName } from "./Icon";
import { ReceiptIllustration } from "./ReceiptIllustration";
import { Section } from "./Section";

type Point = { icon: IconName; title: string; text: string };

const PAY_ONLINE: Point = { icon: "money", title: "Pay online", text: "Open an invoice in your dashboard and pay it with secure online checkout." };
const PAY_IN_STORE: Point = { icon: "money", title: "See every invoice", text: "Check what you owe in your dashboard, then pay at the office." };

const RECORD_POINTS: ReadonlyArray<Point> = [
  { icon: "receipt", title: "PDF receipts", text: "Every paid invoice has a receipt you can download or print whenever you need it." },
  { icon: "shield", title: "One place for records", text: "Invoices, receipts, appointments and documents stay in your dashboard." },
];

export function ReceiptsSection() {
  // Read at build time; adding Stripe keys needs a redeploy, which refreshes this.
  const online = paymentsEnabled();
  const points = [online ? PAY_ONLINE : PAY_IN_STORE, ...RECORD_POINTS];
  const title = online ? "Pay online, keep every receipt" : "Every invoice and receipt in one place";
  return (
    <Section id="payments" eyebrow="Receipts and payments" title={title} tone="kraft">
      <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <ul className="space-y-5">
            {points.map((point) => (
              <li key={point.title} className="flex gap-4">
                <span className="grid size-11 flex-none place-items-center rounded-xl bg-navy text-white">
                  <Icon name={point.icon} />
                </span>
                <div>
                  <h3 className="font-bold text-ink">{point.title}</h3>
                  <p className="text-ink-muted">{point.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <ButtonLink href="/dashboard/invoices" size="lg" className="mt-8">
            View invoices and receipts
          </ButtonLink>
          <p className="mt-3 text-sm text-ink-muted">You will be asked to sign in first.</p>
        </div>
        <ReceiptIllustration className="mx-auto h-auto w-full max-w-[16rem] -rotate-3 drop-shadow-xl" />
      </div>
    </Section>
  );
}
