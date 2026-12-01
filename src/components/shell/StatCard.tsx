import type { ReactNode } from "react";
import { Card } from "@/components/ui";

export function StatCard({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <Card>
      <p className="text-sm font-semibold text-ink-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-navy">{value}</p>
      {children && <div className="mt-2 space-y-1 text-sm text-ink-muted">{children}</div>}
    </Card>
  );
}
