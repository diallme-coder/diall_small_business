// Activity history labels and filters. Client-safe.
import type { Role } from "@prisma/client";

export type ActivityKind = "input" | "output" | "access";
export type ActorRole = "USER" | "STAFF" | "ADMIN" | "GUEST" | "SYSTEM";

export const ACTIVITY_AREAS = {
  account: "Sign-in & account",
  appointments: "Appointments",
  billing: "Invoices & payments",
  orders: "Orders",
  chat: "Live chat",
  contact: "Messages",
  customers: "Customers",
  documents: "Documents",
  images: "Image library",
  newsletter: "Newsletter",
  quotes: "Shipping quotes",
  settings: "Business settings",
  shipping: "Shipping",
  tax: "Tax returns",
  users: "Users & roles",
  activity: "Activity history",
  workplace: "Workplace forms",
  security: "Security",
} as const;
export type ActivityArea = keyof typeof ACTIVITY_AREAS;

export const KIND_LABEL: Record<ActivityKind, string> = { input: "Change", output: "Download or view", access: "Sign-in" };
export const ACTOR_ROLE_LABEL: Record<ActorRole, string> = { USER: "User", STAFF: "Staff", ADMIN: "Admin", GUEST: "Visitor", SYSTEM: "System" };

export function actorRoleOf(role: Role | null | undefined): ActorRole {
  return role === "ADMIN" ? "ADMIN" : role === "STAFF" ? "STAFF" : role === "CUSTOMER" ? "USER" : "GUEST";
}

export const RETENTION_DAYS = 730;

/** Keeps only plain, short, non-sensitive values in the details shown to admins. */
export function safeDetails(details: Record<string, unknown> | undefined): Record<string, string | number | boolean | null> | undefined {
  if (!details) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(details).slice(0, 20)) {
    if (/password|token|secret|ssn|itin|card|account|routing/i.test(key)) continue;
    if (value === null || typeof value === "number" || typeof value === "boolean") out[key] = value;
    else if (typeof value === "string") out[key] = value.length > 120 ? `${value.slice(0, 117)}…` : value;
    else if (Array.isArray(value)) out[key] = value.slice(0, 10).map(String).join(", ").slice(0, 120);
  }
  return out;
}

/** Where a history line links to, so admins can open the record it is about. */
export function targetHref(type: string | null, id: string | null): string | null {
  if (!type || !id) return null;
  switch (type) {
    case "customer":
      return `/admin/customers/${id}`;
    case "shipment":
      return `/admin/shipping/${id}`;
    case "image":
      return `/admin/images/${id}`;
    case "invoice":
      return `/admin/billing/${id}`;
    case "chat":
      return "/admin/chat";
    case "user":
      return `/admin/activity?person=${id}`;
    case "quote":
    case "message":
      return "/admin/inbox";
    case "appointment":
      return "/admin/appointments";
    case "settings":
      return "/admin/settings";
    case "form":
      return `/admin/workplace/forms/${id}`;
    case "template":
      return `/admin/workplace/templates/${id}`;
    default:
      return null;
  }
}
