import "server-only";
import { isTrackedName } from "./analytics";
import { todayISO } from "./business-time";
import { db } from "./db";
import { isUniqueViolation } from "./prisma-errors";

/**
 * Adds one to the counter for that name and today's New York date. Never throws: a page or a form must
 * not fail because a number could not be recorded, and a count is not worth an error for the visitor.
 */
export async function recordAnalytics(name: string): Promise<void> {
  if (!isTrackedName(name)) return;
  const day = todayISO();
  try {
    await db.analyticsCounter.upsert({
      where: { day_name: { day, name } },
      create: { day, name, count: 1 },
      update: { count: { increment: 1 } },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      // Two requests created the row at the same moment; the second adds to the row the first made.
      await db.analyticsCounter
        .update({ where: { day_name: { day, name } }, data: { count: { increment: 1 } } })
        .catch(() => undefined);
      return;
    }
    console.error("Analytics: could not count", name, error instanceof Error ? error.message : error);
  }
}
