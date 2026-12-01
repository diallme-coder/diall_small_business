"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { logInput } from "@/lib/activity";
import { revokeAllSessions, setSignInBlocked } from "@/lib/user-sessions";

const userId = z.string().min(1).max(60);

async function findTarget(id: string) {
  return db.user.findUnique({ where: { id }, select: { id: true, clerkId: true, email: true, status: true } });
}

function refresh(id: string) {
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${id}`);
}

/** Activates or deactivates a user. Inactive users are blocked in Clerk and every session is ended. Admins only. */
export async function setUserStatus(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("users.manageRoles");
  const parsed = z.object({ userId, status: z.enum(["ACTIVE", "INACTIVE"]) }).safeParse(input);
  if (!parsed.success) return fail("Choose active or inactive.");
  const { status } = parsed.data;
  if (parsed.data.userId === admin.id) return fail("You cannot change your own status.");
  const target = await findTarget(parsed.data.userId);
  if (!target) return fail("That user no longer exists.");

  // Clerk first: if it fails, the database is left unchanged and the admin can try again.
  try {
    await setSignInBlocked(target.clerkId, status === "INACTIVE");
  } catch (error) {
    console.error("Changing sign-in access failed.", error instanceof Error ? error.message : error);
    return fail("Could not update sign-in access right now. Try again in a moment.");
  }
  if (status === "INACTIVE") await revokeAllSessions(target.clerkId);

  await db.user.update({ where: { id: target.id }, data: { status, ...(status === "INACTIVE" ? { logoutAt: null } : {}) } });
  const inactive = status === "INACTIVE";
  await logInput(admin, "users", inactive ? "user.deactivated" : "user.activated", `${inactive ? "Deactivated" : "Activated"} ${target.email}`, { type: "user", id: target.id });
  refresh(target.id);
  return ok(undefined, inactive ? `${target.email} is inactive and signed out.` : `${target.email} is active again.`);
}

/** Schedules a sign-out at a future time, or cancels a scheduled one when `at` is null. Admins only. */
export async function scheduleLogout(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("users.manageRoles");
  const parsed = z.object({ userId, at: z.iso.datetime().nullable() }).safeParse(input);
  if (!parsed.success) return fail("Choose a valid date and time.");
  const target = await findTarget(parsed.data.userId);
  if (!target) return fail("That user no longer exists.");
  if (parsed.data.userId === admin.id) return fail("You cannot schedule a logout for yourself.");

  if (parsed.data.at === null) {
    await db.user.update({ where: { id: target.id }, data: { logoutAt: null } });
    await logInput(admin, "users", "user.logout_cancelled", `Cancelled the scheduled logout for ${target.email}`, { type: "user", id: target.id });
    refresh(target.id);
    return ok(undefined, "Scheduled logout cancelled.");
  }

  const at = new Date(parsed.data.at);
  if (at.getTime() < Date.now() + 60_000) return fail("Pick a time at least a minute from now.");
  await db.user.update({ where: { id: target.id }, data: { logoutAt: at } });
  await logInput(admin, "users", "user.logout_scheduled", `Scheduled a sign-out for ${target.email} at ${at.toISOString()}`, { type: "user", id: target.id });
  refresh(target.id);
  return ok(undefined, `${target.email} will be signed out at the scheduled time.`);
}

/** Ends every active session now. The user can sign in again afterwards. Admins only. */
export async function signOutNow(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("users.manageRoles");
  const parsed = z.object({ userId }).safeParse(input);
  if (!parsed.success) return fail("That user could not be found.");
  if (parsed.data.userId === admin.id) return fail("You cannot sign yourself out from here.");
  const target = await findTarget(parsed.data.userId);
  if (!target) return fail("That user no longer exists.");

  const ended = await revokeAllSessions(target.clerkId);
  await logInput(admin, "users", "user.signed_out", `Signed out ${target.email} everywhere (${ended} session${ended === 1 ? "" : "s"})`, { type: "user", id: target.id });
  refresh(target.id);
  return ok(undefined, ended === 0 ? `${target.email} has no active sessions.` : `Signed ${target.email} out of ${ended} session${ended === 1 ? "" : "s"}.`);
}
