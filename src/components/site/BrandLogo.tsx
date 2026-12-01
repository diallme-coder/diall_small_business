import { getAppearance } from "@/lib/appearance-store";
import { BrandMark } from "./BrandMark";

/** The published logo picture when one is chosen, otherwise the original mark. */
export async function BrandLogo({ className = "size-9" }: { className?: string }) {
  const look = await getAppearance();
  if (!look.logoImageId) return <BrandMark className={className} />;
  // Decorative: the business name sits beside it in every use.
  return <img src="/api/appearance/image/logo" alt="" className={`${className} rounded-lg object-contain`} />;
}
