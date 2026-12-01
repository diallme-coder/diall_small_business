/** Original mark: a navy tile with a kraft parcel, a signal tape stripe and a check. */
export function BrandMark({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="10" fill="#12305a" />
      <path d="M9 16l11-5 11 5v12l-11 5-11-5z" fill="#c9965a" />
      <path d="M9 16l11 5 11-5" fill="none" stroke="#f4e7d6" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M20 21v12" stroke="#f4e7d6" strokeWidth="1.6" />
      <path d="M14 14l11 5v4l-11-5z" fill="#d24a24" />
      <path d="M26 26l2.6 2.6L33 23" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
