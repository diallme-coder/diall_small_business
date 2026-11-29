"use client";

import { useState, useTransition } from "react";
import { setImageSelected } from "@/app/actions/images";

/** Toggles the image in the user's selection, updating at once and undoing if the server refuses. */
export function SelectImageButton({ imageId, title, initiallySelected }: { imageId: string; title: string; initiallySelected: boolean }) {
  const [selected, setSelected] = useState(initiallySelected);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !selected;
    setSelected(next);
    setError(null);
    startTransition(async () => {
      const result = await setImageSelected({ imageId, selected: next });
      if (!result.ok) {
        setSelected(!next);
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={selected}
        aria-label={`${selected ? "Remove" : "Select"} ${title}`}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal ${
          selected ? "bg-navy text-white hover:bg-navy-dark" : "bg-white text-navy ring-1 ring-navy hover:bg-navy-50"
        }`}
      >
        <span aria-hidden>{selected ? "✓" : "+"}</span>
        {selected ? "Selected" : "Select"}
      </button>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
