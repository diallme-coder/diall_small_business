import type { AppointmentStatus } from "@prisma/client";
import { Badge } from "@/components/ui";
import { APPOINTMENT_STATUS } from "@/lib/status-display";

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, tone } = APPOINTMENT_STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
