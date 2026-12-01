import type { ReactNode } from "react";
import { Container } from "./Container";
import { Icon, type IconName } from "./Icon";

/** One services-page section: icon, h2 and free-form content, labelled for landmark navigation. */
export function ServiceBlock({ id, icon, title, tone = "paper", children }: { id: string; icon: IconName; title: string; tone?: "paper" | "mist"; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={`py-12 sm:py-16 ${tone === "mist" ? "bg-mist" : "bg-white"}`}>
      <Container className="grid gap-6 lg:grid-cols-[16rem_1fr] lg:gap-12">
        <div className="flex items-center gap-4 lg:block">
          <span className="grid size-14 flex-none place-items-center rounded-2xl bg-navy text-white">
            <Icon name={icon} className="size-7" />
          </span>
          <h2 id={`${id}-heading`} className="font-display text-2xl font-extrabold leading-tight text-navy lg:mt-4">
            {title}
          </h2>
        </div>
        <div className="space-y-4 text-ink-muted">{children}</div>
      </Container>
    </section>
  );
}
