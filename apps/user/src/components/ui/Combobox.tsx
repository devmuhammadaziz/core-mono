"use client";

import { Command } from "cmdk";
import { SearchNormal1, TickCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

export type ComboboxItem = {
  value: string;
  label: string;
  group?: string;
  icon?: React.ReactNode;
  count?: number;
  disabled?: boolean;
};

type ComboboxProps = {
  items: ComboboxItem[];
  value?: string;
  onSelect?: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  className?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
};

export function Combobox({
  items,
  value,
  onSelect,
  placeholder = "Search…",
  emptyLabel = "Nothing found",
  className,
  searchValue,
  onSearchChange,
}: ComboboxProps) {
  const groups = Array.from(
    items.reduce((map, item) => {
      const key = item.group ?? "";
      if (!map.has(key)) map.set(key, [] as ComboboxItem[]);
      map.get(key)!.push(item);
      return map;
    }, new Map<string, ComboboxItem[]>())
  );

  return (
    <Command className={cn("flex w-full flex-col overflow-hidden", className)} shouldFilter>
      <div className="flex h-12 items-center gap-2 border-b border-border px-3">
        <SearchNormal1 size={18} color="currentColor" className="text-muted" />
        <Command.Input
          value={searchValue}
          onValueChange={onSearchChange}
          placeholder={placeholder}
          className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-muted"
        />
      </div>
      <Command.List className="max-h-[280px] overflow-y-auto p-1.5">
        <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
          {emptyLabel}
        </Command.Empty>
        {groups.map(([group, groupItems]) => (
          <Command.Group key={group || "default"} heading={group || undefined} className="[&_[cmdk-group-heading]]:menu-label">
            {groupItems.map((item) => {
              const selected = item.value === value;
              return (
                <Command.Item
                  key={item.value}
                  value={`${item.label} ${item.value}`}
                  disabled={item.disabled}
                  onSelect={() => onSelect?.(item.value)}
                  className={cn(
                    "menu-item cursor-pointer aria-selected:bg-canvas data-[selected=true]:bg-canvas",
                    selected && "bg-primary-soft text-primary"
                  )}
                  data-state={selected ? "checked" : undefined}
                >
                  {item.icon}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {typeof item.count === "number" ? (
                    <span className="text-xs tabular-nums text-muted">{item.count}</span>
                  ) : null}
                  {selected ? (
                    <TickCircle size={18} color="currentColor" variant="Bold" className="text-primary" />
                  ) : null}
                </Command.Item>
              );
            })}
          </Command.Group>
        ))}
      </Command.List>
    </Command>
  );
}
