"use client";

import { useEffect, useState } from "react";
import { getAvailableSlots, type SlotChoice } from "@/app/actions/appointments";

type Loaded = { dateISO: string; service: string; slots: SlotChoice[]; error: string | null };

const LOAD_ERROR = "Could not load times. Please try again or call us.";

/** Time choices for a date and service, fetched from the server so full, past and closed-day slots never appear. */
export function useAvailableSlots(dateISO: string, service: string) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!dateISO || !service) return;
    let stale = false;
    getAvailableSlots(dateISO, service)
      .then((result): Loaded =>
        result.ok ? { dateISO, service, slots: result.data, error: null } : { dateISO, service, slots: [], error: result.error },
      )
      .catch((): Loaded => ({ dateISO, service, slots: [], error: LOAD_ERROR }))
      .then((outcome) => {
        if (!stale) setLoaded(outcome);
      });
    return () => {
      stale = true;
    };
  }, [dateISO, service]);

  const current = loaded?.dateISO === dateISO && loaded.service === service ? loaded : null;
  return {
    slots: current?.slots ?? [],
    error: current?.error ?? null,
    isLoading: dateISO !== "" && service !== "" && current === null,
  };
}
