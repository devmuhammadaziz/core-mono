"use client";

import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useMounted } from "@/hooks/useMounted";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./Dialog";
import { Drawer, DrawerBody, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "./Drawer";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { cn } from "@/lib/cn";

type Mode = "popover" | "dialog";

type ResponsivePickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  mode?: Mode;
  contentClassName?: string;
  align?: "start" | "center" | "end";
};

export function ResponsivePicker({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  mode = "popover",
  contentClassName,
  align = "start",
}: ResponsivePickerProps) {
  const mounted = useMounted();
  const isDesktop = useIsDesktop();

  if (!mounted) {
    return <>{trigger}</>;
  }

  if (isDesktop && mode === "popover") {
    return (
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent
          align={align}
          className={cn("w-[min(92vw,360px)] p-0", contentClassName)}
        >
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-ink">{title}</p>
            {description ? <p className="mt-0.5 text-xs text-muted">{description}</p> : null}
          </div>
          <div className="max-h-[320px] overflow-y-auto p-3">{children}</div>
          {footer ? <div className="border-t border-border p-3">{footer}</div> : null}
        </PopoverContent>
      </Popover>
    );
  }

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {trigger}
        <DialogContent title={title} description={description} className={contentClassName}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <DialogBody>{children}</DialogBody>
          {footer ? <DialogFooter>{footer}</DialogFooter> : null}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      {trigger}
      <DrawerContent title={title} description={description} className={contentClassName}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>{children}</DrawerBody>
        {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
      </DrawerContent>
    </Drawer>
  );
}
