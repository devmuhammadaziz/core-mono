import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/session";
import { safeNextPath } from "@/lib/safe-next";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) {
    const path = safeNextPath((await headers()).get("x-console-path"));
    redirect(`/api/auth/refresh?next=${encodeURIComponent(path)}`);
  }
  return <AppShell me={me}>{children}</AppShell>;
}
