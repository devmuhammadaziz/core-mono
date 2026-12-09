"use client";

import { useTranslations } from "next-intl";
import type { RoomCount } from "@core/shared-types";
import { ROOM_OPTIONS } from "@/lib/constants";
import { ToggleGroup } from "@/components/ui/ToggleGroup";

type Props = {
  value: RoomCount[];
  onChange: (rooms: RoomCount[]) => void;
};

export function RoomsPicker({ value, onChange }: Props) {
  const t = useTranslations("home");

  return (
    <ToggleGroup
      type="multiple"
      variant="rooms"
      aria-label={t("rooms")}
      className="flex flex-nowrap gap-2"
      value={value.map(String)}
      onValueChange={(next) => {
        const list = (Array.isArray(next) ? next : []).map(Number) as RoomCount[];
        onChange(list);
      }}
      options={ROOM_OPTIONS.map((r) => ({
        value: String(r),
        label: r === 0 ? t("studio") : r === 4 ? "4+" : String(r),
      }))}
    />
  );
}
