import { getBusiness } from "@/lib/business-settings";
import { formatHoursRow } from "./hours";

export async function BusinessHours({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { hours } = await getBusiness();
  const dark = tone === "dark";
  return (
    <dl className="space-y-2 text-base">
      {hours.map((row) => {
        const { label, time } = formatHoursRow(row);
        return (
          <div key={label} className={`flex flex-wrap justify-between gap-x-6 gap-y-0.5 border-b pb-2 last:border-b-0 ${dark ? "border-white/15" : "border-line"}`}>
            <dt className={dark ? "text-on-navy" : "text-ink-muted"}>{label}</dt>
            <dd className={`font-semibold ${dark ? "text-white" : "text-ink"}`}>{time}</dd>
          </div>
        );
      })}
    </dl>
  );
}
