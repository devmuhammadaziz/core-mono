import { ExportCurve } from "iconsax-react";
import { buttonVariants } from "@/lib/button-variants";

export function ExportLink({ href }: { href: string }) {
  return (
    <a href={href} className={buttonVariants({ variant: "secondary", size: "sm" })}>
      <ExportCurve size={16} color="currentColor" />
      Export CSV
    </a>
  );
}
