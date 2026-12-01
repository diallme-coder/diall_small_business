import "server-only";
import { clerkClient } from "@clerk/nextjs/server";

// Wraps the Clerk calls that control who can sign in. Clerk holds the real sign-in sessions, so these
// are the source of truth for "who is signed in now" and for ending access.

export type LiveSession = {
  id: string;
  lastActiveAt: Date | null;
  ipAddress: string | null;
  country: string | null;
  city: string | null;
  browser: string | null;
};

/** The user's active sessions in Clerk, with the IP address and country Clerk last saw for each. */
export async function activeSessions(clerkId: string): Promise<LiveSession[]> {
  const client = await clerkClient();
  const list = await client.sessions.getSessionList({ userId: clerkId, status: "active", limit: 100 });
  return list.data.map((session) => ({
    id: session.id,
    lastActiveAt: session.lastActiveAt ? new Date(session.lastActiveAt) : null,
    ipAddress: session.latestActivity?.ipAddress ?? null,
    country: session.latestActivity?.country ?? null,
    city: session.latestActivity?.city ?? null,
    browser: session.latestActivity?.browserName ?? null,
  }));
}

/** Signs the user out everywhere. Returns how many sessions were ended. A session that fails is skipped, not retried here. */
export async function revokeAllSessions(clerkId: string): Promise<number> {
  const client = await clerkClient();
  let ended = 0;
  for (const session of await activeSessions(clerkId)) {
    try {
      await client.sessions.revokeSession(session.id);
      ended++;
    } catch (error) {
      console.error("Revoking a session failed.", session.id, error instanceof Error ? error.message : error);
    }
  }
  return ended;
}

/** Blocks or unblocks sign-in for the user's Clerk account. */
export async function setSignInBlocked(clerkId: string, blocked: boolean): Promise<void> {
  const client = await clerkClient();
  if (blocked) await client.users.banUser(clerkId);
  else await client.users.unbanUser(clerkId);
}
