"use client";

import { Drawer as VaulDrawer } from "vaul";
import { cn } from "@/lib/cn";
export const Drawer = VaulDrawer.Root;
export const DrawerTrigger = VaulDrawer.Trigger;
export const DrawerClose = VaulDrawer.Close;
export const DrawerPortal = VaulDrawer.Portal;

export function DrawerContent({
  className,
  children,
  title,
  description,
  ...props
}: React.ComponentPropsWithoutRef<typeof VaulDrawer.Content> & {
  title: string;
  description?: string;
}) {
  return (
    <DrawerPortal>
      <VaulDrawer.Overlay className="fixed inset-0 z-[70] bg-ink/40" />
      <VaulDrawer.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-[70] mt-24 flex max-h-[92vh] flex-col rounded-t-[24px] border border-border bg-surface outline-none",
          className
        )}
        {...props}
      >
        <VaulDrawer.Title className="sr-only">{title}</VaulDrawer.Title>
        <VaulDrawer.Description className="sr-only">
          {description ?? title}
        </VaulDrawer.Description>
        <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-border" />
        {children}
      </VaulDrawer.Content>
    </DrawerPortal>
  );
}

export function DrawerHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-2 pt-4", className)} {...props} />;
}

export function DrawerTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2 className={cn("text-lg font-semibold tracking-tight text-ink", className)} {...props} />
  );
}

export function DrawerBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex-1 overflow-y-auto px-5 py-2", className)} {...props} />;
}

export function DrawerFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "sticky bottom-0 border-t border-border bg-surface px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
        className
      )}
      {...props}
    />
  );
}
