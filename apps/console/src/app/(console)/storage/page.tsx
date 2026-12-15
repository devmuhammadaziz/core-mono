import type { Metadata } from "next";
import { PageHeader } from "@/components/console/PageHeader";
import { StorageLive } from "@/components/storage/StorageLive";
import { adminJson } from "@/lib/admin-fetch";
import { rethrowIfRedirect } from "@/lib/api-error";

export const metadata: Metadata = { title: "Storage" };

type Overview = {
  status: "operational" | "degraded" | "down" | "not_configured";
  configured: boolean;
  lastProbe: {
    at: string;
    ok: boolean;
    putMs: number;
    getMs: number;
    deleteMs: number;
    publicMs: number | null;
    error: string | null;
  } | null;
  today: {
    classA: number;
    classB: number;
    puts: number;
    photos: number;
    errors: number;
    bytesUploaded: number;
    latencyP50Ms: number;
    latencyP95Ms: number;
    source: string;
  };
  month: { classA: number; classB: number; bytesUploaded: number; errors: number; source: string };
  objects: { photos: number; variants: number; source: string };
  freeTier: { storageBytes: number; classAPerMonth: number; classBPerMonth: number };
  cloudflare: {
    available: boolean;
    reason?: string;
    classA?: number;
    classB?: number;
    storageBytes?: number;
    objectCount?: number;
    source: string;
  };
};

export default async function StoragePage() {
  let initial: Overview | null = null;
  try {
    const res = await adminJson<{ data: Overview }>("storage/overview");
    initial = res.data;
  } catch (error) {
    rethrowIfRedirect(error);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Storage"
        description="Cloudflare R2 health, free-tier usage, and image diagnostics. Refreshes every 20 seconds."
      />
      <StorageLive initial={initial} />
    </div>
  );
}
