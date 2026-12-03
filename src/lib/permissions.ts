import type { Role } from "@prisma/client";

// Who may do what. Client-safe, so pages can hide what a role cannot use; the server checks
// every action again with `requirePermission` in src/lib/auth.ts.
//
// Roles: USER (stored as CUSTOMER) is any signed-in person. STAFF runs the counter (customers,
// appointments, shipping, billing). ADMIN can do everything, including the image library,
// business settings and who has which role.

export const ROLE_LABEL: Record<Role, string> = { CUSTOMER: "User", STAFF: "Staff", ADMIN: "Admin" };

export const ROLE_DESCRIPTION: Record<Role, string> = {
  CUSTOMER: "Their own account; browses and selects library images.",
  STAFF: "Everything a user can do, plus the staff area: customers, appointments, shipping, billing, inbox, Workplace forms, threat-intel lookups.",
  ADMIN: "Everything staff can do, plus the image library, business settings, user roles, the activity history, site analytics and threat-intel lookups.",
};

export const ROLES: ReadonlyArray<Role> = ["CUSTOMER", "STAFF", "ADMIN"];

const PERMISSIONS = {
  "images.browse": ["CUSTOMER", "STAFF", "ADMIN"],
  "images.select": ["CUSTOMER", "STAFF", "ADMIN"],
  "images.manage": ["ADMIN"],
  "staff.area": ["STAFF", "ADMIN"],
  "settings.manage": ["ADMIN"],
  "users.manageRoles": ["ADMIN"],
  "activity.view": ["ADMIN"],
  "analytics.view": ["ADMIN"],
  "workplace.use": ["STAFF", "ADMIN"],
  "workplace.templates": ["ADMIN"],
  "security.lookup": ["STAFF", "ADMIN"],
} as const satisfies Record<string, ReadonlyArray<Role>>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return role != null && (PERMISSIONS[permission] as ReadonlyArray<Role>).includes(role);
}

/** Why a role change is not allowed, or null when it is. Pure, so it is unit tested. */
export function roleChangeProblem(change: {
  actorId: string;
  targetId: string;
  currentRole: Role;
  newRole: Role;
  adminCount: number;
  targetIsListedAdmin: boolean;
}): string | null {
  if (change.currentRole === change.newRole) return "That is already their role.";
  if (change.actorId === change.targetId) return "You cannot change your own role. Ask another admin.";
  if (change.currentRole === "ADMIN" && change.adminCount <= 1) return "This is the only admin. Make someone else an admin first.";
  if (change.targetIsListedAdmin && change.newRole !== "ADMIN") {
    return "This email is in the ADMIN_EMAILS setting, so it becomes admin again at the next sign-in. Remove it from ADMIN_EMAILS in Vercel first.";
  }
  return null;
}
