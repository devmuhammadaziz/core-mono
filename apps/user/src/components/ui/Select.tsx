"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { ArrowDown2, TickCircle } from "iconsax-react";
import { cn } from "@/lib/cn";

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type SelectProps = {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  variant?: "field" | "pill";
  className?: string;
  contentClassName?: string;
  id?: string;
  "aria-label"?: string;
};

export function Select({
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder,
  disabled,
  variant = "field",
  className,
  contentClassName,
  id,
  "aria-label": ariaLabel,
}: SelectProps) {
  return (
    <SelectPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "group field-focus inline-flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-[12px] border border-border bg-surface px-3.5 text-left text-[15px] font-medium text-ink outline-none hover:border-muted disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-muted data-[state=open]:border-primary",
          variant === "field" && "h-12",
          variant === "pill" && "h-10 rounded-full px-4",
          className
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ArrowDown2
            size={16}
            color="currentColor"
            className="shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={8}
          className={cn("menu-surface z-[60] w-[var(--radix-select-trigger-width)]", contentClassName)}
        >
          <SelectPrimitive.Viewport>
            {options.map((opt) => (
              <SelectPrimitive.Item
                key={opt.value}
                value={opt.value}
                disabled={opt.disabled}
                className="menu-item cursor-pointer outline-none data-[disabled]:opacity-40"
              >
                <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="ml-auto text-primary">
                  <TickCircle size={18} color="currentColor" variant="Bold" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
