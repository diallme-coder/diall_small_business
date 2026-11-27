// Decorative storefront counter: parcels, an open tax folder, a stamp and a printer with a receipt. No text on purpose.

function Defs() {
  return (
    <defs>
      <linearGradient id="scene-wall" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="640" y2="480">
        <stop offset="0" stopColor="#234d86" />
        <stop offset="1" stopColor="#12305a" />
      </linearGradient>
      <linearGradient id="scene-top" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d9a96d" />
        <stop offset="1" stopColor="#c9965a" />
      </linearGradient>
      <linearGradient id="scene-front" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1b3f70" />
        <stop offset="1" stopColor="#0e264a" />
      </linearGradient>
      <linearGradient id="scene-box" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d7a56a" />
        <stop offset="1" stopColor="#b98348" />
      </linearGradient>
      <linearGradient id="scene-paper" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#e6ecf6" />
      </linearGradient>
    </defs>
  );
}

function ShopWindow() {
  return (
    <g transform="translate(-14 14) scale(.78)" opacity=".92">
      <rect x="70" y="40" width="250" height="150" rx="8" fill="#0e264a" />
      <rect x="82" y="52" width="226" height="126" rx="4" fill="#2f5f9f" />
      <path d="M82 52h113l-70 126H82z" fill="#ffffff" opacity=".12" />
      <path d="M60 40h270l-18 34H78z" fill="#e4572e" />
      <path d="M60 40h45l-8 34H78zM150 40h45l-8 34h-45zM240 40h45l-8 34h-45z" fill="#ffffff" opacity=".9" />
    </g>
  );
}

function Shelf() {
  return (
    <g>
      <rect x="372" y="104" width="230" height="12" rx="4" fill="#c9965a" />
      <rect x="394" y="116" width="8" height="26" fill="#0e264a" />
      <rect x="570" y="116" width="8" height="26" fill="#0e264a" />
      <rect x="404" y="76" width="46" height="28" rx="3" fill="#b98348" />
      <rect x="462" y="64" width="62" height="40" rx="3" fill="#d7a56a" />
      <rect x="536" y="80" width="42" height="24" rx="3" fill="#b98348" />
      <rect x="480" y="64" width="12" height="40" fill="#f3e6cf" opacity=".85" />
    </g>
  );
}

function Counter() {
  return (
    <g>
      <rect x="0" y="392" width="640" height="88" fill="url(#scene-front)" />
      <rect x="0" y="388" width="640" height="14" fill="url(#scene-top)" />
      <rect x="0" y="388" width="640" height="3" fill="#f0cf9f" />
      <path d="M60 424v56M200 424v56M340 424v56M480 424v56M620 424v56" stroke="#3a6aa8" strokeWidth="2" opacity=".6" strokeDasharray="3 7" />
    </g>
  );
}

function Parcels() {
  return (
    <g transform="translate(-81 206.5) scale(.55)">
      <g transform="translate(70 0)">
        <ellipse cx="250" cy="334" rx="170" ry="8" fill="#0e264a" opacity=".35" />
        <path d="M110 330V250h150v80z" fill="url(#scene-box)" />
        <path d="M110 250l24-18h150l-24 18z" fill="#e8bd86" />
        <path d="M260 250l24-18v80l-24 18z" fill="#a8733c" />
        <rect x="170" y="250" width="30" height="80" fill="#f3e6cf" opacity=".85" />
        <rect x="128" y="286" width="34" height="22" fill="#fff" opacity=".9" />
        <path d="M134 292h22M134 298h14" stroke="#14213a" strokeWidth="2" />
        <path d="M240 250v-62h120v62z" fill="url(#scene-box)" />
        <path d="M240 188l20-15h120l-20 15z" fill="#e8bd86" />
        <path d="M360 188l20-15v62l-20 15z" fill="#a8733c" />
        <rect x="290" y="188" width="24" height="62" fill="#f3e6cf" opacity=".85" />
        <path d="M150 232v-46h82v46z" fill="#c68f52" />
        <path d="M150 186l16-12h82l-16 12z" fill="#e8bd86" />
        <path d="M232 186l16-12v46l-16 12z" fill="#a8733c" />
        <rect x="180" y="186" width="18" height="46" fill="#f3e6cf" opacity=".85" />
      </g>
    </g>
  );
}

function TaxFolder() {
  return (
    <g transform="translate(-83 197.8) scale(.58)">
      <ellipse cx="610" cy="334" rx="190" ry="8" fill="#0e264a" opacity=".35" />
      <path d="M440 328l30-96h280l30 96z" fill="#a8733c" />
      <path d="M440 328l30-96h140v96z" fill="#c9965a" />
      <path d="M455 322l22-80h130v80z" fill="url(#scene-paper)" />
      <path d="M611 322V242h130l22 80z" fill="url(#scene-paper)" />
      <path d="M611 242v80" stroke="#9aa8c0" strokeWidth="2" />
      <g stroke="#9aa8c0" strokeWidth="3" strokeLinecap="round">
        <path d="M490 262h96M486 276h96M482 290h96M478 304h60" />
        <path d="M630 262h96M630 276h110M630 290h96" />
      </g>
      <rect x="632" y="298" width="46" height="14" rx="2" fill="#e4572e" opacity=".9" />
      <rect x="690" y="298" width="46" height="14" rx="2" fill="none" stroke="#12305a" strokeWidth="2" />
    </g>
  );
}

function Stamp() {
  return (
    <g transform="translate(-209.5 150.4) scale(.72)">
      <ellipse cx="880" cy="334" rx="80" ry="7" fill="#0e264a" opacity=".35" />
      <rect x="816" y="316" width="88" height="14" rx="4" fill="#12305a" stroke="#6f93c8" strokeWidth="2" />
      <rect x="838" y="270" width="44" height="46" rx="6" fill="#e4572e" />
      <rect x="838" y="270" width="12" height="46" rx="6" fill="#ff8a63" opacity=".7" />
      <rect x="848" y="236" width="24" height="36" rx="12" fill="#14213a" />
      <circle cx="860" cy="226" r="14" fill="#14213a" />
      <circle cx="930" cy="318" r="22" fill="#e4572e" opacity=".92" />
      <circle cx="930" cy="318" r="16" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M930 308l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#fff" />
    </g>
  );
}

function PrinterWithReceipt() {
  return (
    <g transform="translate(-113 183.4) scale(.62)">
      <ellipse cx="1050" cy="334" rx="110" ry="8" fill="#0e264a" opacity=".35" />
      <path d="M960 330V270h180v60z" fill="#e9eef7" />
      <path d="M960 270l20-22h160v22z" fill="#fff" />
      <path d="M1140 270V330l20-14v-44z" fill="#b9c5da" />
      <rect x="976" y="292" width="148" height="10" rx="3" fill="#14213a" />
      <rect x="976" y="310" width="30" height="8" rx="3" fill="#e4572e" />
      <path d="M1010 292V176h72v116z" fill="#fff" />
      <path d="M1010 176h72" stroke="#c9d3e6" strokeWidth="2" />
      <path d="M1020 196h50M1020 210h36M1020 224h50M1020 238h28M1020 252h50" stroke="#9aa8c0" strokeWidth="3" strokeLinecap="round" />
      <path d="M1010 176l-14-34c-6-14 10-22 20-10l8 12" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M1082 292l-6-6-6 6-6-6-6 6-6-6-6 6-6-6-6 6-6-6v6z" fill="#fff" />
    </g>
  );
}

export function CounterScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 480" className={className} aria-hidden="true" focusable="false">
      <Defs />
      <rect width="640" height="480" fill="url(#scene-wall)" />
      <ShopWindow />
      <Shelf />
      <Counter />
      <Parcels />
      <TaxFolder />
      <Stamp />
      <PrinterWithReceipt />
    </svg>
  );
}
