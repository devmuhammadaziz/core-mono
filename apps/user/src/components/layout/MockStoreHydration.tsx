"use client";

import { useEffect } from "react";
import { useMockStore } from "@/lib/mock-db/store";

export function MockStoreHydration() {
  useEffect(() => {
    void useMockStore.persist.rehydrate();
  }, []);
  return null;
}
