import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleRequestError, rethrowIfRedirect } from "@/lib/api-error";
import { adminJson } from "@/lib/admin-fetch";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { SupportBrowser } from "@/components/support/SupportBrowser";

export const metadata: Metadata = { title: "Support messages" };

export type SupportMessageRow = {
  id: string;
  userId?: string;
  telegramId?: number;
  telegramUsername?: string;
  telegramChatId?: number;
  phone?: string;
  name?: string;
  reason: string;
  message: string;
  source: "web" | "telegram";
  status: "open" | "resolved";
  adminReply?: string;
  repliedAt?: string;
  createdAt: string;
  resolvedAt?: string;
};

function readMessages(value: unknown): SupportMessageRow[] | null {
  if (!value || typeof value !== "object" || !("data" in value)) return null;
  const data = (value as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;
  return data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    if (typeof item.id !== "string" || typeof item.reason !== "string" || typeof item.message !== "string") {
      return [];
    }
    const status = item.status === "resolved" ? "resolved" : "open";
    const source = item.source === "telegram" ? "telegram" : "web";
    return [
      {
        id: item.id,
        reason: item.reason,
        message: item.message,
        source,
        status,
        createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
        ...(typeof item.userId === "string" ? { userId: item.userId } : {}),
        ...(typeof item.telegramId === "number" ? { telegramId: item.telegramId } : {}),
        ...(typeof item.telegramUsername === "string" ? { telegramUsername: item.telegramUsername } : {}),
        ...(typeof item.telegramChatId === "number" ? { telegramChatId: item.telegramChatId } : {}),
        ...(typeof item.phone === "string" ? { phone: item.phone } : {}),
        ...(typeof item.name === "string" ? { name: item.name } : {}),
        ...(typeof item.adminReply === "string" ? { adminReply: item.adminReply } : {}),
        ...(typeof item.repliedAt === "string" ? { repliedAt: item.repliedAt } : {}),
        ...(typeof item.resolvedAt === "string" ? { resolvedAt: item.resolvedAt } : {}),
      },
    ];
  });
}

type PageProps = { searchParams: Promise<{ status?: string }> };

async function SupportBody({ status }: { status?: string }) {
  const suffix =
    status === "open" || status === "resolved"
      ? `support-messages?status=${status}`
      : "support-messages";
  try {
    const payload = await adminJson<unknown>(suffix);
    const rows = readMessages(payload);
    if (!rows) return <LoadError message="Support messages were not usable." />;
    const statusFilter = status === "open" || status === "resolved" ? status : "all";
    return <SupportBrowser key={statusFilter} initial={rows} statusFilter={statusFilter} />;
  } catch (error) {
    rethrowIfRedirect(error);
    return (
      <LoadError
        message={error instanceof ConsoleRequestError ? error.message : "Could not load support messages."}
      />
    );
  }
}

export default async function SupportPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Support messages"
        description="Website contact forms and Telegram bot Help messages. Reply only from this page — admin group is notify-only."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
        <SupportBody status={params.status} />
      </Suspense>
    </div>
  );
}
