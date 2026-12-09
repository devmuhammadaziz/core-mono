"use client";

import { useEffect, useState } from "react";

/** Gate client-only UI (zustand persist, locale Date) until after mount. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
