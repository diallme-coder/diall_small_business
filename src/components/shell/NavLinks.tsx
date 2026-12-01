"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";

export type NavItem = { href: string; label: string; exact?: boolean; group?: string };

const focusRing = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

function isActive(item: NavItem, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Items in their original order, gathered under their group name (ungrouped items come first, unlabelled). */
function groupItems(items: NavItem[]): Array<{ name: string | null; items: NavItem[] }> {
  const groups: Array<{ name: string | null; items: NavItem[] }> = [];
  for (const item of items) {
    const name = item.group ?? null;
    const existing = groups.find((g) => g.name === name);
    if (existing) existing.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups;
}

/**
 * Staff and customer navigation. Desktop: a grouped sidebar. Phones and tablets: the current page's name
 * in a button that opens the full grouped list, so no link hides past the edge of a scroll strip.
 */
export function NavLinks({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const current = items.find((item) => isActive(item, pathname));

  const list = (
    <div className="flex flex-col gap-4">
      {groupItems(items).map((group) => (
        <div key={group.name ?? "main"}>
          {group.name && <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-ink-muted">{group.name}</p>}
          <ul className="flex flex-col gap-1">
            {group.items.map((item) => {
              const active = isActive(item, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ${focusRing} ${
                      active ? "bg-navy text-white" : "text-navy hover:bg-navy-50"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <nav aria-label={label}>
      <div className="px-3 pb-3 lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-line bg-white px-3 text-left text-sm font-semibold text-navy ${focusRing}`}
        >
          <span className="truncate">{current?.label ?? "Menu"}</span>
          <span className="flex-none text-ink-muted">{open ? "Close" : "All sections"}</span>
        </button>
        <div id={panelId} hidden={!open} className="mt-2 max-h-[70dvh] overflow-y-auto rounded-lg border border-line bg-white p-2 shadow-lg">
          {list}
        </div>
      </div>
      <div className="hidden px-3 pb-6 lg:block">{list}</div>
    </nav>
  );
}
