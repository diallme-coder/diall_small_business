// Fixture for the service switches: every one on, or every one off. Derived from the switch keys rather
// than from the saved defaults, so changing a default in src/lib/business-profile.ts cannot quietly turn
// "everything on" into something else.
import { DEFAULT_PROFILE, type ServiceKey, type ServiceSwitches } from "../src/lib/business-profile";

const SERVICE_KEYS = Object.keys(DEFAULT_PROFILE.services) as ServiceKey[];

export function allSwitches(on: boolean): ServiceSwitches {
  return Object.fromEntries(SERVICE_KEYS.map((key) => [key, on])) as ServiceSwitches;
}
