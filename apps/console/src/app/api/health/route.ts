import { NextResponse } from "next/server";

const startedAt = Date.now();

export const dynamic = "force-dynamic";

/** Probed by api-main health poller every ~30s. Keep public and cheap. */
export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      version: process.env.npm_package_version ?? "0.0.1",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      time: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
