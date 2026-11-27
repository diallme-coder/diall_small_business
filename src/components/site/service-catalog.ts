import { PRICES } from "@/lib/business";
import type { IconName } from "./Icon";

export type CatalogLine = { label: string; amount: number };
export type CatalogGroup = { id: "individual" | "business" | "itin" | "bookkeeping"; title: string; summary: string; icon: IconName; lines: ReadonlyArray<CatalogLine> };

export const TAX_GROUPS: ReadonlyArray<CatalogGroup> = [
  {
    id: "individual",
    title: "Individual Tax Filing",
    summary: "Federal and New York State returns for individuals and families, checked line by line.",
    icon: "file",
    lines: [
      { label: "W-2 Filing", amount: PRICES.individual.w2 },
      { label: "1099 Filing", amount: PRICES.individual.form1099 },
      { label: "Tax Refund Assistance", amount: PRICES.individual.refundAssistance },
      { label: "E-file Services", amount: PRICES.individual.efile },
    ],
  },
  {
    id: "business",
    title: "Business Tax Filing",
    summary: "Returns for sole proprietors, LLCs and small corporations.",
    icon: "building",
    lines: [
      { label: "LLC Returns", amount: PRICES.business.llc },
      { label: "Sole Proprietor Taxes", amount: PRICES.business.soleProprietor },
      { label: "Corporate Returns", amount: PRICES.business.corporate },
    ],
  },
  {
    id: "itin",
    title: "ITIN Services",
    summary: "Help completing IRS Form W-7 and gathering the right identity documents.",
    icon: "idcard",
    lines: [
      { label: "ITIN Application", amount: PRICES.itin.application },
      { label: "ITIN Renewal", amount: PRICES.itin.renewal },
    ],
  },
  {
    id: "bookkeeping",
    title: "Bookkeeping",
    summary: "Monthly records, categorized expenses and clean reports for your business.",
    icon: "book",
    lines: [
      { label: "Monthly Bookkeeping", amount: PRICES.bookkeeping.monthly },
      { label: "Financial Reports", amount: PRICES.bookkeeping.reports },
    ],
  },
];

export const CARRIER_NAMES = ["FedEx", "UPS", "USPS", "DHL"] as const;

/** Maximum fees set by New York State law (Executive Law §136); see docs/compliance-notes.md. */
export const NOTARY_FEE_DOLLARS = 2;
