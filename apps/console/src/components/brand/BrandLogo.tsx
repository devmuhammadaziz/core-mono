import Image from "next/image";
import { cn } from "@/lib/cn";

type BrandLogoProps = {
  variant?: "dark" | "white";
  className?: string;
  /** Compact mark for collapsed sidebar */
  markOnly?: boolean;
  priority?: boolean;
};

/** Intrinsic wordmark size after transparent crop (≈2:1). */
const LOGO_W = 224;
const LOGO_H = 112;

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
        className={cn("size-7 shrink-0 self-start", className)}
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
      className={cn("h-8 w-auto max-w-none shrink-0 self-start object-contain object-left", className)}
      style={{ width: "auto" }}
      priority={priority}
    />
  );
}
