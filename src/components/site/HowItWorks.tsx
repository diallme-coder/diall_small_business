import { Section } from "./Section";

const STEPS = [
  { title: "Book or call", body: "Choose a time that works for you, or call the office to ask a question first." },
  { title: "Bring your documents", body: "Bring your tax forms and identification, or upload them securely before your visit." },
  { title: "Review and file", body: "We check your return line by line with you, then file it once you approve the final numbers." },
];

/** Three plain steps so a first-time visitor knows what happens next. */
export function HowItWorks() {
  return (
    <Section id="how-it-works" eyebrow="How it works" title="Three simple steps" tone="mist">
      <ol className="grid gap-5 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line">
            <span className="grid size-10 place-items-center rounded-full bg-navy font-display font-extrabold text-white">{index + 1}</span>
            <h3 className="mt-4 font-display text-xl font-extrabold text-navy">{step.title}</h3>
            <p className="mt-2 text-ink-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
