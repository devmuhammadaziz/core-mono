import type { HealthResponse } from "@core/shared-types";
import { NextResponse } from "next/server";

function apiBaseUrl(): string {
  return (
    process.env.CONSOLE_API_URL ??
    process.env.API_BASE_URL ??
    "http://localhost:8000"
  );
}

export async function GET() {
  try {
    const res = await fetch(`${apiBaseUrl()}/health`, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json(
        { error: { message: `HTTP ${res.status}` } },
        { status: 502 }
      );
    }
    const data = (await res.json()) as HealthResponse;
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: { message: "API unreachable" } },
      { status: 502 }
    );
  }
}