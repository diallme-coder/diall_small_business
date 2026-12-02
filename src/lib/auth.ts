import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { clientIp } from "./rate-limit";
import { db } from "./db";
import { adminEmails } from "./env";
import { isUniqueViolation } from "./prisma-errors";
import { can, type Permission } from "./permissions";
import { logActivity } from "./activity";
import { jsonError } from "./http";
import type { NextResponse } from "next/server";

export type AppUser = User;

type ClerkIdentity = { clerkId: string; email: string; firstName: string; lastName: string };

export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email.toLowerCase());
}

/** The signed-in Clerk user, if their primary email is verified (an unverified address could belong to someone else). */
async function verifiedClerkIdentity(clerkId: string): Promise<ClerkIdentity | null> {
  const clerkUser = await currentUser();
  const primary = clerkUser?.primaryEmailAddress;
  if (!clerkUser || !primary || primary.verification?.status !== "verified") return null;
  return {
    clerkId,
    email: primary.emailAddress.toLowerCase(),
    firstName: clerkUser.firstName ?? "",
    lastName: clerkUser.lastName ?? "",
  };
}

/** Links the new login to the customer with the same email, or creates the customer. */
function createUserWithCustomer(identity: ClerkIdentity, role: Role): Promise<AppUser> {
  return db.$transaction(async (tx) => {
    const match = await tx.customer.findUnique({ where: { email: identity.email } });
    // A soft-deleted customer keeps its row for records; a new sign-in gets a fresh customer.
    if (match?.deletedAt) {
      await tx.customer.update({ where: { id: match.id }, data: { email: `deleted+${match.id}@invalid.local` } });
    }
    const customer =
      (match && !match.deletedAt ? match : null) ??
      (await tx.customer.create({
        data: { email: identity.email, firstName: identity.firstName, lastName: identity.lastName },
      }));
    const linkedElsewhere = await tx.user.findUnique({ where: { customerId: customer.id } });
    return tx.user.create({
      data: {
        clerkId: identity.clerkId,
        email: identity.email,
        role,
        customerId: linkedElsewhere ? null : customer.id,
      },
    });
  });
}

/** Two first requests of one new sign-in can race; the loser finds the winner's row. */
async function createUserOrFindWinner(identity: ClerkIdentity, role: Role): Promise<AppUser> {
  try {
    return await createUserWithCustomer(identity, role);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await db.user.findUnique({ where: { clerkId: identity.clerkId } });
    if (!winner) throw error;
    return winner;
  }
}

/**
 * Promotes, never demotes: removing an email from ADMIN_EMAILS leaves existing admins in place.
 * To demote someone, change their role in the database.
 */
async function promoteIfListedAdmin(user: AppUser): Promise<AppUser> {
  if (user.role === "ADMIN" || !isAdminEmail(user.email)) return user;
  const promoted = await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  await logActivity({ actor: "system", kind: "input", area: "users", action: "user.promoted_by_setting", summary: `${user.email} became Admin (listed in ADMIN_EMAILS)`, target: { type: "user", id: user.id } });
  return promoted;
}

/**
 * Returns the signed-in user's database record, creating it on first sign-in (only for a verified
 * primary email). On creation the login is linked to an existing Customer with the same email,
 * or a new Customer is created. Emails listed in ADMIN_EMAILS become ADMIN on any call.
 * Memoized per request, so a layout and its page share one lookup.
 * Returns null when nobody is signed in.
 */
export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const { userId: clerkId, sessionId } = await auth();
  if (!clerkId) return null;

  const existing = await db.user.findUnique({ where: { clerkId } });
  // Inactive users, and users whose scheduled sign-out time has passed, are treated as signed out.
  if (existing && isBlocked(existing)) return null;
  if (existing) return noteSignIn(await promoteIfListedAdmin(existing), sessionId, false);

  const identity = await verifiedClerkIdentity(clerkId);
  if (!identity) return null;
  const created = await createUserOrFindWinner(identity, isAdminEmail(identity.email) ? "ADMIN" : "CUSTOMER");
  return noteSignIn(created, sessionId, true);
});

function isBlocked(user: { status: string; logoutAt: Date | null }): boolean {
  return user.status === "INACTIVE" || (user.logoutAt !== null && user.logoutAt <= new Date());
}

/** Records each new sign-in (a Clerk session not seen before) once in the activity history, with its IP and country. */
async function noteSignIn(user: AppUser, sessionId: string | null | undefined, isNew: boolean): Promise<AppUser> {
  if (!sessionId || user.lastSessionId === sessionId) return user;
  // Only the request that moves lastSessionId records the event, so parallel requests log it once.
  const { count } = await db.user.updateMany({ where: { id: user.id, OR: [{ lastSessionId: null }, { lastSessionId: { not: sessionId } }] }, data: { lastSessionId: sessionId } });
  if (count === 1) {
    // Vercel sets the country of the request; kept as a two-letter code, one row per sign-in.
    const country = (await headers()).get("x-vercel-ip-country")?.trim().slice(0, 2).toUpperCase() || null;
    await db.signInRecord.create({ data: { userId: user.id, clerkSessionId: sessionId.slice(0, 100), ip: (await clientIp()).slice(0, 64), country } });
    await logActivity({
      actor: user,
      kind: "access",
      area: "account",
      action: isNew ? "account.created" : "account.signed_in",
      summary: isNew ? `Created an account and signed in (${user.email})` : `Signed in (${user.email})`,
      target: { type: "user", id: user.id },
    });
  }
  return { ...user, lastSessionId: sessionId };
}

/** For pages and server actions that require a signed-in customer with an active customer record. */
export async function requireUser(): Promise<AppUser & { customerId: string }> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const customer = user.customerId
    ? await db.customer.findUnique({ where: { id: user.customerId }, select: { deletedAt: true } })
    : null;
  if (!customer || customer.deletedAt) {
    throw new Error("This login is not linked to an active customer record. Please contact the office.");
  }
  return user as AppUser & { customerId: string };
}

export function isStaff(user: Pick<User, "role"> | null): boolean {
  return user?.role === "STAFF" || user?.role === "ADMIN";
}

/** For admin pages and server actions. Non-staff are sent home; never trust the client. */
export async function requireStaff(): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!isStaff(user)) redirect("/dashboard");
  if (staffMfaRequired() && !(await hasTwoFactor())) redirect("/staff-mfa");
  return user;
}

/**
 * The FTC Safeguards Rule (16 CFR 314.4(c)(5)) requires multi-factor authentication for anyone
 * who accesses customer information. Enforced in production; set REQUIRE_STAFF_MFA=false only
 * for local testing.
 */
function staffMfaRequired(): boolean {
  const setting = process.env.REQUIRE_STAFF_MFA;
  if (setting === "false") return false;
  return setting === "true" || process.env.NODE_ENV === "production";
}

const hasTwoFactor = cache(async (): Promise<boolean> => {
  const clerkUser = await currentUser();
  return clerkUser?.twoFactorEnabled === true;
});

export async function requireAdmin(): Promise<AppUser> {
  const user = await requireStaff();
  if (!can(user.role, "settings.manage")) redirect("/admin");
  return user;
}

/**
 * Signed in, with the permission (src/lib/permissions.ts). Anything users cannot do themselves
 * touches the staff area, so it also needs two-step sign-in, as requireStaff does.
 */
export async function requirePermission(permission: Permission): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!can(user.role, permission)) redirect(isStaff(user) ? "/admin" : "/dashboard");
  if (!can("CUSTOMER", permission) && staffMfaRequired() && !(await hasTwoFactor())) redirect("/staff-mfa");
  return user;
}

export type PermissionCheck =
  | { ok: true; user: AppUser }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "mfa_required"; actor: AppUser | null };

/**
 * Same rules as requirePermission, but it returns the outcome instead of redirecting, so the caller can
 * audit a denial and answer with a typed error. requirePermission is unchanged.
 */
export async function checkPermission(permission: Permission): Promise<PermissionCheck> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "unauthenticated", actor: null };
  if (!can(user.role, permission)) return { ok: false, reason: "forbidden", actor: user };
  if (!can("CUSTOMER", permission) && staffMfaRequired() && !(await hasTwoFactor())) {
    return { ok: false, reason: "mfa_required", actor: user };
  }
  return { ok: true, user };
}

/** For JSON APIs: the signed-in staff member with two-step sign-in, or null (the caller answers 401/403). */
export async function getStaffForApi(): Promise<AppUser | null> {
  const user = await getCurrentUser();
  if (!user || !isStaff(user)) return null;
  if (staffMfaRequired() && !(await hasTwoFactor())) return null;
  return user;
}

export const MFA_REQUIRED_MESSAGE = "Staff need two-step sign-in to open customer records. Turn it on in your account settings, then try again.";

export type ApiUser = { ok: true; user: AppUser } | { ok: false; response: NextResponse };

/**
 * For route handlers that serve customer records (documents, receipts, chat files). Customers need to be
 * signed in. Staff and admins also need two-step sign-in, the same rule requireStaff applies to pages, so a
 * password alone cannot reach customer files through an API address.
 */
export async function apiUser(): Promise<ApiUser> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, response: jsonError(401, "Please sign in.") };
  if (isStaff(user) && staffMfaRequired() && !(await hasTwoFactor())) {
    return { ok: false, response: jsonError(403, MFA_REQUIRED_MESSAGE) };
  }
  return { ok: true, user };
}
