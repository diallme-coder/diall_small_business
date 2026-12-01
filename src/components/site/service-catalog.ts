import { PRICE_FIELDS, PRICE_GROUP_TITLES, type BusinessPrices, type ServiceKey, type ServiceSwitches } from "@/lib/business-profile";
import type { IconName } from "./Icon";

export type CatalogLine = { label: string; amount: number };
export type CatalogGroup = { id: "individual" | "business" | "itin" | "bookkeeping"; title: string; summary: string; icon: IconName; lines: ReadonlyArray<CatalogLine> };

const GROUP_INFO: ReadonlyArray<Omit<CatalogGroup, "lines">> = [
  { id: "individual", title: PRICE_GROUP_TITLES.individual, summary: "Federal and New York State returns for individuals and families, checked line by line.", icon: "file" },
  { id: "business", title: PRICE_GROUP_TITLES.business, summary: "Returns for sole proprietors, LLCs and small corporations.", icon: "building" },
  { id: "itin", title: PRICE_GROUP_TITLES.itin, summary: "Help completing IRS Form W-7 and gathering the right identity documents.", icon: "idcard" },
  { id: "bookkeeping", title: PRICE_GROUP_TITLES.bookkeeping, summary: "Monthly records, categorized expenses and clean reports for your business.", icon: "book" },
];

/** Which on/off switch controls each price group. */
export const GROUP_SERVICE: Record<CatalogGroup["id"], ServiceKey> = { individual: "individualTax", business: "businessTax", itin: "itin", bookkeeping: "bookkeeping" };

/** The tax service groups that are switched on, with the saved "starting at" prices. */
export function taxGroups(prices: BusinessPrices, services: ServiceSwitches): ReadonlyArray<CatalogGroup> {
  return GROUP_INFO.filter((info) => services[GROUP_SERVICE[info.id]]).map((info) => ({
    ...info,
    lines: PRICE_FIELDS.filter((f) => f.group === info.id).map((f) => ({
      label: f.label,
      amount: (prices[f.group] as Record<string, number>)[f.key] ?? 0,
    })),
  }));
}

/** Maximum fees set by New York State law (Executive Law §136); see docs/compliance-notes.md. */
export const NOTARY_FEE_DOLLARS = 2;
