import "server-only";
import { db } from "./db";

/**
 * Adds a number to the local STOP mirror. Returns true only when the row was newly created, so
 * repeat webhook deliveries do not duplicate the activity history.
 */
export async function addPhoneOptOut(phone: string): Promise<boolean> {
  const result = await db.phoneOptOut.createMany({ data: [{ phone }], skipDuplicates: true });
  return result.count > 0;
}

/** Removes a number from the local STOP mirror. Returns true only when a row existed. */
export async function removePhoneOptOut(phone: string): Promise<boolean> {
  const result = await db.phoneOptOut.deleteMany({ where: { phone } });
  return result.count > 0;
}
