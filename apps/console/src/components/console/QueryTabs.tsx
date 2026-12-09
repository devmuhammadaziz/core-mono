import Link from "next/link";
import { filterPillClass } from "@/components/console/FilterPill";

export function QueryTabs({
  active,
  options,
  hrefFor,
}: {
  active: string;
  options: { value: string; label: string }[];
  hrefFor: (value: string) => string;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {options.map((option) => (
        <Link key={option.value} href={hrefFor(option.value)} className={filterPillClass(active === option.value)}>
          {option.label}
        </Link>
      ))}
    </div>
  );
}
