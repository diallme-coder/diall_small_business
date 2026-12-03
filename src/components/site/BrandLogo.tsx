import Image from "next/image";
import { getAppearance } from "@/lib/appearance-store";
import { BrandMark } from "./BrandMark";

/** The published logo picture when one is chosen, otherwise the original mark. */
export async function BrandLogo({ className = "size-9" }: { className?: string }) {
  const look = await getAppearance();
  if (!look.logoImageId) return <BrandMark className={className} />;
  // Decorative: the business name sits beside it in every use. Drawn at 36–40px, so 96px covers 2x screens
  // without shipping the whole upload.
  return (
    <Image
      src="/api/appearance/image/logo"
      alt=""
      width={96}
      height={96}
      sizes="48px"
      className={`${className} rounded-lg object-contain`}
    />
  );
}
