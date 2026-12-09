"use client";

import { Dialog, DialogContent } from "@/components/ui/Dialog";

const SHORTCUTS = [
  ["Search", "⌘K or Ctrl+K"],
  ["Collapse sidebar", "⌘\\ or Ctrl+\\"],
  ["Close dialog", "Esc"],
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Keyboard shortcuts" description="Available from any console page.">
        <ul className="flex flex-col gap-2">
          {SHORTCUTS.map(([label, keys]) => (
            <li key={label} className="flex items-center justify-between gap-4 text-sm">
              <span className="text-ink">{label}</span>
              <span className="whitespace-nowrap rounded-full bg-canvas px-2 py-1 text-xs font-medium text-muted">{keys}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
