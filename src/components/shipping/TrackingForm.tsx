import { useId } from "react";
import { Button, Field, Input } from "@/components/ui";

/** A plain GET form to /track, so it works without JavaScript and the result page can be bookmarked. */
export function TrackingForm({ defaultNumber = "", error }: { defaultNumber?: string; error?: string }) {
  const id = useId();
  return (
    <form action="/track" method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <Field id={`${id}-number`} label="Tracking number" hint="It starts with DN and is on your receipt and label." error={error}>
          <Input
            id={`${id}-number`}
            name="number"
            defaultValue={defaultNumber}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            placeholder="e.g. DN7K4M9QX2"
            aria-invalid={error ? true : undefined}
            required
          />
        </Field>
      </div>
      <Button type="submit">Track package</Button>
    </form>
  );
}
