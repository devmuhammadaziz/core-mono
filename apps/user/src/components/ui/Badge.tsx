import { TickCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

const variants = {
  verified: "bg-gold text-ink",
  new: "bg-primary-soft text-primary",
  success: "bg-success/10 text-success",
  danger: "bg-danger/10 text-danger",
  muted: "bg-canvas text-muted",
} as const;

type BadgeProps = {
  children: React.ReactNode;
  variant?: keyof typeof variants;
  className?: string;
  withDot?: boolean;
  verified?: boolean;
};

export function Badge({
  children,
  variant = "muted",
  className,
  withDot,
  verified,
}: BadgeProps) {
  const resolved = verified ? "verified" : variant;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        variants[resolved],
        className
      )}
    >
      {verified ? (
        <TickCircle size={16} color="currentColor" variant="Bold" aria-hidden />
      ) : null}
      {withDot ? (
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      ) : null}
      {children}
    </span>
  );
}
