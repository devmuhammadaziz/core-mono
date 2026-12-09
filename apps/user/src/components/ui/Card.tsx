import { cn } from "@/lib/cn";

type CardProps = {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "article" | "section";
};

/** Soft panel for banners / stacked cards — not for listing cards. */
export function Card({ children, className, as: Tag = "div" }: CardProps) {
  return (
    <Tag className={cn("rounded-[24px] bg-surface p-4", className)}>
      {children}
    </Tag>
  );
}
