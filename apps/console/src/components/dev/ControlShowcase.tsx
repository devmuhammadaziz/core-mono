"use client";

import { useState } from "react";
import { SearchNormal1 } from "iconsax-react";
import { KpiCard } from "@/components/console/KpiCard";
import { HealthDot } from "@/components/console/HealthDot";
import { StatusPill } from "@/components/console/StatusPill";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Progress } from "@/components/ui/Progress";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";

export function ControlShowcase() {
  const [value, setValue] = useState("astana");
  const [on, setOn] = useState(true);
  const [checked, setChecked] = useState(true);
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap gap-2">
        <Button size="sm">Primary</Button>
        <Button size="sm" variant="secondary">Secondary</Button>
        <Button size="sm" variant="ghost">Ghost</Button>
        <Button size="sm" variant="danger">Danger</Button>
        <Button size="sm" loading>Loading</Button>
        <Button size="sm" disabled>Disabled</Button>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Input label="Search" placeholder="Code or address" />
        <Input label="Email" defaultValue="bad" error="Enter a valid address" />
        <Textarea label="Note" defaultValue="A longer note for the landlord." maxLength={120} />
        <Select ariaLabel="City" value={value} onValueChange={setValue} options={[{ value: "astana", label: "Astana" }, { value: "almaty", label: "Almaty" }]} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Switch label="Verified only" checked={on} onCheckedChange={setOn} />
        <Checkbox label="Include withdrawn" checked={checked} onCheckedChange={(next) => setChecked(next === true)} />
        <Progress value={64} className="w-40" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="primary">New</Badge>
        <Badge tone="gold">Verified</Badge>
        <Badge tone="success">Active</Badge>
        <Badge tone="warning">Pending</Badge>
        <Badge tone="danger">Rejected</Badge>
        <StatusPill tone="publishing">Publishing</StatusPill>
        <HealthDot state="operational" />
        <HealthDot state="degraded" />
        <HealthDot state="down" />
        <HealthDot state="unknown" />
        <SearchNormal1 size={20} color="currentColor" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <KpiCard label="New users" value="128" deltaPct={12.4} sparkline={[4, 8, 6, 10, 9, 14, 12]} />
        <KpiCard label="API errors" value="6" deltaPct={-3.2} invertDelta sparkline={[8, 6, 7, 5, 4, 6, 3]} />
      </div>
    </div>
  );
}
