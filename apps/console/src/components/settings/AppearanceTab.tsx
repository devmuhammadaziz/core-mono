"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Panel } from "@/components/console/Panel";
import { Button } from "@/components/ui/Button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/ToggleGroup";
import { readDensity, writeDensity, type Density } from "@/lib/density";

export function AppearanceTab() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [density, setDensity] = useState<Density>("comfortable");

  useEffect(() => {
    setMounted(true);
    setDensity(readDensity());
  }, []);

  const theme = mounted ? resolvedTheme : "light";

  return (
    <div className="flex flex-col gap-4">
      <Panel title="Theme" description="Light is the default. Dark uses the same Sky and Ink tokens.">
        <div className="flex gap-2">
          <Button size="sm" variant={theme === "dark" ? "secondary" : "primary"} onClick={() => setTheme("light")}>Light</Button>
          <Button size="sm" variant={theme === "dark" ? "primary" : "secondary"} onClick={() => setTheme("dark")}>Dark</Button>
        </div>
      </Panel>
      <Panel title="Density" description="Compact tightens table rows across the console.">
        <ToggleGroup
          type="single"
          value={density}
          onValueChange={(value) => {
            if (value !== "comfortable" && value !== "compact") return;
            setDensity(value);
            writeDensity(value);
          }}
        >
          <ToggleGroupItem value="comfortable">Comfortable</ToggleGroupItem>
          <ToggleGroupItem value="compact">Compact</ToggleGroupItem>
        </ToggleGroup>
      </Panel>
    </div>
  );
}
