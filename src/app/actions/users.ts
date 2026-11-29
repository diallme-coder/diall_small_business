"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { isAdminEmail, requirePermission } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { ROLE_LABEL, roleChangeProblem } from "@/lib/permissions";
import { isSerializationFailure } from "@/lib/prisma-errors";
import { logInput } from "@/lib/activity";

const schema = z.object({ userId: z.string().min(1), role: z.enum(Role) });

export async function setUserRole(input: unknown): Promise<ActionResult> {
  const admin = await requirePermission("users.manageRoles");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("Choose a role.");
  const { userId, role } = parsed.data;

  // Serializable, so two admins demoting each other at the same moment cannot leave no admin.
  let outcome: { problem: string } | { email: string; from: Role };
  try {
    outcome = await db.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true, role: true } });
        if (!target) return { problem: "That user no longer exists." };
        const problem = roleChangeProblem({
          actorId: admin.id,
          targetId: target.id,
          currentRole: target.role,
          newRole: role,
          adminCount: await tx.user.count({ where: { role: "ADMIN" } }),
          targetIsListedAdmin: isAdminEmail(target.email),
        });
        if (problem) return { problem };
        await tx.user.update({ where: { id: target.id }, data: { role } });
        return { email: target.email, from: target.role };
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (isSerializationFailure(error)) return fail("Someone else changed roles at the same moment. Reload the page and try again.");
    throw error;
  }
  if ("problem" in outcome) return fail(outcome.problem);
  const target = { email: outcome.email, role: outcome.from };
  await logInput(admin, "users", "user.role_changed", `Changed ${target.email} from ${ROLE_LABEL[target.role]} to ${ROLE_LABEL[role]}`, { type: "user", id: userId });
  revalidatePath("/admin/users");
  return ok(undefined, `${target.email} is now ${ROLE_LABEL[role] === "Admin" ? "an" : "a"} ${ROLE_LABEL[role]}.`);
}
