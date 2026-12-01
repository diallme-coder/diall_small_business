"use client";

import { useEffect, useState } from "react";
import { getAvailableSlots, type SlotChoice } from "@/app/actions/appointments";

type Loaded = { dateISO: string; slots: SlotChoice[]; error: string | null };

const LOAD_ERROR = "Could not load times. Please try again or call us.";

/** Time choices for a date, fetched from the server so full and past slots never appear. */
export function useAvailableSlots(dateISO: string) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!dateISO) return;
    let stale = false;
    getAvailableSlots(dateISO)
      .then((result): Loaded =>
        result.ok ? { dateISO, slots: result.data, error: null } : { dateISO, slots: [], error: result.error },
      )
      .catch((): Loaded => ({ dateISO, slots: [], error: LOAD_ERROR }))
      .then((outcome) => {
        if (!stale) setLoaded(outcome);
      });
    return () => {
      stale = true;
    };
  }, [dateISO]);

  const current = loaded?.dateISO === dateISO ? loaded : null;
  return {
    slots: current?.slots ?? [],
    error: current?.error ?? null,
    isLoading: dateISO !== "" && current === null,
  };
}
