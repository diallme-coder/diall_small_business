import { HONEYPOT_FIELD } from "@/lib/public-forms";

/** Off-screen trap field. Hidden from people and assistive tech; never give it a visible label. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
    </div>
  );
}
