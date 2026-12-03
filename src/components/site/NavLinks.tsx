"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { NavLink } from "./nav-items";
import { Icon } from "./Icon";

const focusRing = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";
const linkBase = `flex min-h-11 items-center rounded-lg px-2.5 font-semibold transition-colors hover:bg-navy-50 hover:text-navy ${focusRing}`;
const currentClass = "text-navy underline decoration-signal decoration-2 underline-offset-8";
const idleClass = "text-ink-muted";

/** True for the page itself and anything below it; a "#section" link compares by its path only. */
function matches(pathname: string, href: string): boolean {
  const path = href.split("#")[0] ?? href;
  return pathname === path || (path !== "/" && pathname.startsWith(`${path}/`));
}

/** Menu children: a "#section" link points into its parent's page, so only page links can be the current one. */
function childIsCurrent(pathname: string, href: string): boolean {
  return !href.includes("#") && matches(pathname, href);
}

function closeMenus(list: HTMLUListElement | null) {
  list?.querySelectorAll("details[open]").forEach((menu) => menu.removeAttribute("open"));
}

export function NavLinks({ orientation, items }: { orientation: "row" | "column"; items: ReadonlyArray<NavLink> }) {
  const pathname = usePathname();
  const listRef = useRef<HTMLUListElement>(null);

  // <details> does not close itself when the page navigates, a menu link is followed, another part of
  // the page is clicked, or Escape is pressed. One listener set covers all four; the column layout has
  // no menus, so it skips them.
  useEffect(() => {
    closeMenus(listRef.current);
    if (orientation !== "row") return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const insideList = target ? listRef.current?.contains(target) : false;
      // A menu link closes its own menu even when it only changes the hash on the current page.
      if (!insideList || target?.closest("a")) closeMenus(listRef.current);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenus(listRef.current);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [orientation, pathname]);

  if (orientation === "column") {
    return (
      <ul ref={listRef} className="flex flex-col">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={`${linkBase} text-lg ${matches(pathname, item.href) ? currentClass : idleClass}`}>
              {item.label}
            </Link>
            {item.children?.length ? (
              <ul aria-label={`${item.label} pages`} className="mb-2 ml-3 border-l border-line pl-2">
                {item.children.map((child) => {
                  const current = childIsCurrent(pathname, child.href);
                  return (
                    <li key={child.href}>
                      <Link href={child.href} aria-current={current ? "page" : undefined} className={`${linkBase} text-base font-medium ${current ? "text-navy" : idleClass}`}>
                        {child.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul ref={listRef} className="flex items-center gap-0.5 xl:gap-1">
      {items.map((item) => {
        const current = matches(pathname, item.href) || Boolean(item.children?.some((child) => matches(pathname, child.href)));
        const tone = current ? currentClass : idleClass;
        if (!item.children || item.children.length === 0) {
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={`${linkBase} text-[15px] ${tone}`}>
                {item.label}
              </Link>
            </li>
          );
        }
        return (
          <li key={item.href}>
            <details className="group relative">
              <summary className={`${linkBase} cursor-pointer list-none text-[15px] marker:hidden [&::-webkit-details-marker]:hidden ${tone}`}>
                {item.label}
                <Icon name="arrow" className="ml-1 size-4 rotate-90 transition-transform group-open:-rotate-90" />
                <span className="sr-only"> menu</span>
              </summary>
              <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-line bg-white p-2 shadow-xl">
                <ul aria-label={`${item.label} pages`}>
                  {item.children.map((child) => (
                    <li key={child.href}>
                      <Link
                        href={child.href}
                        aria-current={childIsCurrent(pathname, child.href) ? "page" : undefined}
                        className={`flex min-h-11 items-center rounded-lg px-3 text-[15px] font-semibold transition-colors hover:bg-navy-50 hover:text-navy ${focusRing} ${childIsCurrent(pathname, child.href) ? "text-navy" : "text-ink-muted"}`}
                      >
                        {child.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
