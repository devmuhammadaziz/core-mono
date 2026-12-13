import Image from "next/image";
import { cn } from "@/lib/cn";

type BrandLogoProps = {
  variant?: "dark" | "white";
  className?: string;
  /** Compact mark for collapsed sidebar */
  markOnly?: boolean;
  priority?: boolean;
};

/** Intrinsic wordmark size (includes transparent pad). */
const LOGO_W = 256;
const LOGO_H = 144;

export function BrandLogo({
  variant = "dark",
  className,
  markOnly = false,
  priority = false,
}: BrandLogoProps) {
  if (markOnly) {
    return (
      <Image
        src="/brand/favicon-pins.png"
        alt="Jayla"
        width={28}
        height={28}
        className={cn("size-7 shrink-0", className)}
        priority={priority}
      />
    );
  }

  return (
    <Image
      src={variant === "white" ? "/brand/jayla-logo-white.png" : "/brand/jayla-logo.png"}
      alt="Jayla"
      width={LOGO_W}
      height={LOGO_H}
      className={cn("h-9 w-auto max-w-none shrink-0 object-contain object-left", className)}
      style={{ width: "auto" }}
      priority={priority}
    />
  );
}
