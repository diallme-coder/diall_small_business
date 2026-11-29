import type { HoursRow } from "@/lib/business-profile";

/** "19:00" becomes "7:00 PM". */
function formatClock(time24: string): string {
  const [hourText = "0", minute = "00"] = time24.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minute} ${suffix}`;
}

export function formatHoursRow(row: HoursRow): { label: string; time: string } {
  if ("closed" in row) return { label: row.label, time: "Closed" };
  return { label: row.label, time: `${formatClock(row.open)} – ${formatClock(row.close)}` };
}

/** Every row with its times, e.g. "Monday – Saturday: 9:00 AM – 7:00 PM · Sunday: Closed". */
export function hoursSummary(hours: readonly HoursRow[]): string {
  return hours.map((row) => {
    const { label, time } = formatHoursRow(row);
    return `${label}: ${time}`;
  }).join(" · ");
}
