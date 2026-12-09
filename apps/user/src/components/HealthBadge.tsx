"use client";

import { useEffect, useState } from "react";
import type { HealthResponse } from "@core/shared-types";

type BadgeState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string };

export function HealthBadge() {
  const [state, setState] = useState<BadgeState>({ kind: "loading" });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`${apiUrl}/health`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as HealthResponse;
        if (!cancelled) setState({ kind: "ok", data });
      } catch (err) {
        if (!cancelled) {
          setState({
            kind: "error",
            message: err instanceof Error ? err.message : "unreachable",
          });
        }
      }
    }

    void load();
    const id = setInterval(load, 15_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [apiUrl]);

  if (state.kind === "loading") {
    return <span className="badge badge-muted">Checking API…</span>;
  }

  if (state.kind === "error") {
    return <span className="badge badge-bad">API offline · {state.message}</span>;
  }

  const dbOk = state.data.database === "connected";
  return (
    <span className={dbOk ? "badge badge-ok" : "badge badge-warn"}>
      API {state.data.status} · DB {state.data.database}
    </span>
  );
}
