"use client";

import { useId, useState, type FormEvent } from "react";
import type { Carrier } from "@prisma/client";
import { CARRIERS, carrierName, detectCarrier, normalizeTrackingNumber, trackingUrl } from "@/lib/carriers";
import { Button, Field, Input, Notice, Select } from "@/components/ui";

const FORMAT = /^[A-Z0-9]{8,35}$/;

type Opened = { carrier: Carrier; url: string };

export function TrackingForm({ compact = false }: { compact?: boolean }) {
  const id = useId();
  const [number, setNumber] = useState("");
  const [override, setOverride] = useState<"" | Carrier>("");
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);

  const detected = detectCarrier(number);
  const carrier = override || detected;
  const needsCarrier = number.trim() !== "" && !carrier;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpened(null);
    if (!FORMAT.test(normalizeTrackingNumber(number))) {
      setError("Enter a tracking number using letters and numbers only (8 to 35 characters).");
      return;
    }
    if (!carrier) {
      setError("We could not tell which carrier this number belongs to. Please choose the carrier below.");
      return;
    }
    setError(null);
    const url = trackingUrl(carrier, number);
    setOpened({ carrier, url });
    // Called from the submit click, so browsers treat it as a user action and do not block it.
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const showCarrierSelect = !compact || needsCarrier || override !== "";
  const hint = detected && !override ? `Looks like ${carrierName(detected)}.` : undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className={compact ? "flex flex-col gap-3 sm:flex-row sm:items-end" : "space-y-4"}>
        <div className={compact ? "flex-1" : ""}>
          <Field id={`${id}-number`} label="Tracking Number" hint={hint} error={error ?? undefined}>
            <Input
              id={`${id}-number`}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              inputMode="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="e.g. 1Z999AA10123456784"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-number-error` : hint ? `${id}-number-hint` : undefined}
            />
          </Field>
        </div>
        {showCarrierSelect && (
          <div className={compact ? "sm:w-48" : ""}>
            <Field id={`${id}-carrier`} label="Carrier">
              <Select id={`${id}-carrier`} value={override} onChange={(e) => setOverride(e.target.value as "" | Carrier)}>
                <option value="">{detected ? `Auto-detect (${carrierName(detected)})` : "Auto-detect"}</option>
                {CARRIERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}
        <Button type="submit">Track Package</Button>
      </div>

      {opened && (
        <Notice tone="info">
          <p className="font-semibold">Opening {carrierName(opened.carrier)} tracking…</p>
          <p className="mt-1">
            If nothing opened,{" "}
            <a href={opened.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
              open the tracking page
            </a>
            .
          </p>
          <p className="mt-1 break-all">{opened.url}</p>
        </Notice>
      )}
    </form>
  );
}
