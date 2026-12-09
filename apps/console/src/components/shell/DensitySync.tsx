"use client";

import { useEffect } from "react";
import { readDensity } from "@/lib/density";

export function DensitySync() {
  useEffect(() => {
    document.documentElement.dataset.density = readDensity();
  }, []);
  return null;
}
