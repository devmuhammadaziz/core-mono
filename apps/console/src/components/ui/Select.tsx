"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { ArrowDown2, TickCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

export type SelectOption = { value: string; label: string; disabled?: boolean };

type SelectProps = {
  value?: string;
  onValueChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
};

export function Select({ value, onValueChange, options, placeholder, disabled, ariaLabel, className }: SelectProps) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          "field-focus inline-flex h-10 items-center justify-between gap-2 whitespace-nowrap rounded-[12px] border border-border bg-surface px-3 text-sm font-medium text-ink outline-none hover:border-muted data-[state=open]:border-primary",
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ArrowDown2 size={16} color="currentColor" className="text-muted" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" sideOffset={8} className="menu-surface z-[60] w-[var(--radix-select-trigger-width)]">
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="menu-item cursor-pointer outline-none data-[disabled]:opacity-40"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="ml-auto text-primary">
                  <TickCircle size={18} variant="Bold" color="currentColor" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
