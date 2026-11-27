/** Decorative receipt: grey bars stand in for lines, no real figures. */
export function ReceiptIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 320" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="120" cy="306" rx="86" ry="8" fill="#0e264a" opacity=".12" />
      <path d="M24 12h192v280l-16-12-16 12-16-12-16 12-16-12-16 12-16-12-16 12-16-12-16 12-16-12-16 12z" fill="#ffffff" stroke="#b8c3d3" strokeWidth="2" strokeLinejoin="round" />
      <rect x="48" y="36" width="64" height="12" rx="3" fill="#12305a" />
      <rect x="48" y="58" width="100" height="6" rx="3" fill="#dfe5ee" />
      <path d="M48 88h144" stroke="#b8c3d3" strokeWidth="2" strokeDasharray="4 5" />
      <g fill="#dfe5ee">
        <rect x="48" y="104" width="90" height="7" rx="3.5" />
        <rect x="156" y="104" width="36" height="7" rx="3.5" />
        <rect x="48" y="126" width="74" height="7" rx="3.5" />
        <rect x="156" y="126" width="36" height="7" rx="3.5" />
        <rect x="48" y="148" width="96" height="7" rx="3.5" />
        <rect x="156" y="148" width="36" height="7" rx="3.5" />
      </g>
      <path d="M48 176h144" stroke="#b8c3d3" strokeWidth="2" strokeDasharray="4 5" />
      <rect x="48" y="194" width="52" height="10" rx="3" fill="#12305a" />
      <rect x="140" y="190" width="52" height="18" rx="4" fill="#d24a24" />
      <circle cx="168" cy="244" r="20" fill="none" stroke="#1d6b3a" strokeWidth="3" />
      <path d="M158 244l7 7 13-14" fill="none" stroke="#1d6b3a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="48" y="236" width="70" height="6" rx="3" fill="#dfe5ee" />
      <rect x="48" y="252" width="54" height="6" rx="3" fill="#dfe5ee" />
    </svg>
  );
}
