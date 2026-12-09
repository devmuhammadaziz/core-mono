import type { Metadata } from "next";
import type { BroadcastPage } from "@core/shared-types";
import { BroadcastsBoard } from "@/components/broadcasts/BroadcastsBoard";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { adminJson } from "@/lib/admin-fetch";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { readBroadcastPage } from "@/lib/readers";

export const metadata: Metadata = { title: "Broadcasts" };

export default async function BroadcastsPage() {
  let initial: BroadcastPage | null = null;
  let message: string | null = null;
  try {
    initial = readBroadcastPage(await adminJson<unknown>("broadcasts?limit=20"));
    if (!initial) message = "The broadcasts response was not usable.";
  } catch (error) {
    rethrowIfRedirect(error);
    message = error instanceof ConsoleRequestError ? error.message : "Could not load broadcasts.";
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Broadcasts" description="Draft a Telegram message, confirm the audience count, then send." />
      {message ? <LoadError message={message} /> : null}
      {initial ? <BroadcastsBoard initial={initial} /> : null}
    </div>
  );
}
