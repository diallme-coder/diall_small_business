"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

/**
 * Disclosure pattern: a button toggles the panel under the header. Escape closes it and returns focus to
 * the button. While it is open, two rules in globals.css keyed on the panel's own `hidden` state lock page
 * scroll and lift the header above the floating widgets, so no script has to touch <body>. Browsers without
 * :has() get the same two effects from the attribute set in the second effect instead.
 */
export function MobileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [maxHeight, setMaxHeight] = useState<number | null>(null);
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);

  // A navigation closes the panel, including one caused by the browser's back or forward button.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Browsers without :has() cannot let CSS see that the panel below is open, so the scroll lock and the
  // header's stacking order come from an attribute on <html> and on the header, read by the @supports block
  // in globals.css. Engines with :has() return here and never touch the DOM: their CSS rules already do it.
  useEffect(() => {
    const supported = typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("selector(:has(*))");
    if (supported) return;
    const root = document.documentElement;
    const header = buttonRef.current?.closest("header") ?? null;
    const release = () => {
      root.removeAttribute("data-mobile-menu-open");
      header?.removeAttribute("data-mobile-menu-open");
    };
    if (!open) {
      release();
      return;
    }
    root.setAttribute("data-mobile-menu-open", "");
    header?.setAttribute("data-mobile-menu-open", "");
    return release;
  }, [open]);

  // The panel hangs under a sticky header that sits lower while the promo and sample banners are on
  // screen, so its room is whatever the viewport has left below the header. Measuring on open and on
  // resize keeps it a full sheet to the bottom edge instead of stopping short of it or running past it.
  useEffect(() => {
    if (!open) {
      setMaxHeight(null);
      return;
    }
    const measure = () => {
      const header = buttonRef.current?.closest("header");
      if (header) setMaxHeight(Math.max(240, Math.ceil(window.innerHeight - header.getBoundingClientRect().bottom)));
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    measure();
    window.addEventListener("resize", measure);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("resize", measure);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((value) => !value)}
        className="grid size-11 flex-none place-items-center rounded-lg text-navy hover:bg-navy-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <Icon name={open ? "close" : "menu"} className="size-6" />
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      {/* A link tap closes the panel, including in-page links like /services#tax where the pathname does not change. */}
      {/* The max-h class caps the first paint; the measured style replaces it with the real room under a header
          that moves when the promo and sample banners are on screen. */}
      <div
        id="mobile-menu"
        hidden={!open}
        style={maxHeight ? { maxHeight } : undefined}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
        }}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-11rem)] overflow-y-auto overscroll-contain border-b border-line bg-white px-4 pb-6 pt-2 shadow-xl"
      >
        {children}
      </div>
    </div>
  );
}
