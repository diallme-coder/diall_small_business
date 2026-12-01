import { businessYear } from "@/lib/business-time";

export const MIN_TAX_YEAR = 2000;

/** Latest tax year accepted: next year, so early filers can start ahead. Computed per call, never cached at module load. */
export const maxTaxYear = (): number => businessYear() + 1;

export const isPlausibleTaxYear = (year: number): boolean => Number.isInteger(year) && year >= MIN_TAX_YEAR && year <= maxTaxYear();
