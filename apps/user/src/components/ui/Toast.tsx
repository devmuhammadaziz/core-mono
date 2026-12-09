"use client";

import { Toaster as Sonner } from "sonner";

export function ToastProvider() {
  return (
    <Sonner
      position="top-center"
      toastOptions={{
        classNames: {
          toast:
            "rounded-[14px] border border-border bg-ink text-white shadow-menu !font-[inherit]",
          title: "text-sm font-semibold text-white",
          description: "text-sm text-white/70",
          actionButton: "bg-primary text-white rounded-full px-3",
          cancelButton: "bg-white/15 text-white rounded-full px-3",
          success: "!border-success/40",
          error: "!border-danger/40",
        },
      }}
      style={{ zIndex: 80 }}
      className="toaster"
    />
  );
}

export { toast } from "sonner";
