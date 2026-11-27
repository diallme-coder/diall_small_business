import { ButtonLink } from "@/components/ui";
import { Icon, type IconName } from "./Icon";
import { ReceiptIllustration } from "./ReceiptIllustration";
import { Section } from "./Section";

const POINTS: ReadonlyArray<{ icon: IconName; title: string; text: string }> = [
  { icon: "money", title: "Pay online", text: "Open an invoice in your dashboard and pay it with secure online checkout." },
  { icon: "receipt", title: "PDF receipts", text: "Every paid invoice has a receipt you can download or print whenever you need it." },
  { icon: "shield", title: "One place for records", text: "Invoices, receipts, appointments and documents stay in your dashboard." },
];

export function ReceiptsSection() {
  return (
    <Section id="payments" eyebrow="Receipts and payments" title="Pay online, keep every receipt" tone="kraft">
      <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <ul className="space-y-5">
            {POINTS.map((point) => (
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
