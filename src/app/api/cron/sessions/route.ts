import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { revokeAllSessions, setSignInBlocked } from "@/lib/user-sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * Run on a schedule (see vercel.json). Signs out and deactivates users whose scheduled logout time has passed,
 * and deletes sign-in records older than a year. Protected by CRON_SECRET, which Vercel sends with each run.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return jsonError(503, "CRON_SECRET is not set.");
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return jsonError(401, "Not allowed.");

  const now = new Date();
  const due = await db.user.findMany({
    where: { logoutAt: { lte: now } },
    select: { id: true, clerkId: true, email: true },
    take: 100,
  });

  let signedOut = 0;
  let failed = 0;
  for (const user of due) {
    try {
      // Block first, then end sessions, then record. A failure leaves logoutAt set, so the next run retries.
      await setSignInBlocked(user.clerkId, true);
      await revokeAllSessions(user.clerkId);
      await db.user.update({ where: { id: user.id }, data: { status: "INACTIVE", logoutAt: null } });
      await logActivity({
        actor: "system",
        kind: "access",
        area: "users",
        action: "user.scheduled_logout",
        summary: `Scheduled sign-out: signed out and deactivated ${user.email}`,
        target: { type: "user", id: user.id },
      });
      signedOut++;
    } catch (error) {
      failed++;
      console.error("Scheduled sign-out failed.", user.id, error instanceof Error ? error.message : error);
    }
  }

  const pruned = await db.signInRecord.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - ONE_YEAR_MS) } } });
  return Response.json({ due: due.length, signedOut, failed, prunedSignInRecords: pruned.count });
}
