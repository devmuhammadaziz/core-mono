import type { Metadata } from "next";
import type { AdminSessionDTO, AdminUserDTO, AppSettingsDTO } from "@core/shared-types";
import { AppearanceTab } from "@/components/settings/AppearanceTab";
import { PlatformForm } from "@/components/settings/PlatformForm";
import { ProfileForms } from "@/components/settings/ProfileForms";
import { SessionsCard } from "@/components/settings/SessionsCard";
import { LoadError } from "@/components/console/LoadError";
import { PageHeader } from "@/components/console/PageHeader";
import { QueryTabs } from "@/components/console/QueryTabs";
import { adminJson } from "@/lib/admin-fetch";
import { rethrowIfRedirect } from "@/lib/api-error";
import { readSessions, readSettings } from "@/lib/readers";
import { getMe } from "@/lib/session";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Settings" };

const TABS = [
  { value: "profile", label: "Profile & security" },
  { value: "platform", label: "Platform" },
  { value: "appearance", label: "Appearance" },
] as const;

type Tab = (typeof TABS)[number]["value"];
type PageProps = { searchParams: Promise<{ tab?: string }> };

function isTab(value: string | undefined): value is Tab {
  return TABS.some((tab) => tab.value === value);
}

export default async function SettingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const tab: Tab = isTab(params.tab) ? params.tab : "profile";
  let me: AdminUserDTO | null = null;
  let sessions: AdminSessionDTO[] | null = null;
  let settings: AppSettingsDTO | null = null;
  let sessionsError: string | null = null;
  let settingsError: string | null = null;

  try {
    const [meResult, sessionResult, settingsResult] = await Promise.all([
      getMe(),
      settle(() => adminJson<unknown>("auth/sessions"), readSessions, "Could not load sessions"),
      settle(() => adminJson<unknown>("settings"), readSettings, "Could not load settings"),
    ]);
    me = meResult;
    sessions = sessionResult.data;
    sessionsError = sessionResult.error;
    settings = settingsResult.data;
    settingsError = settingsResult.error;
  } catch (error) {
    rethrowIfRedirect(error);
    sessionsError = "Could not load settings.";
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Your account, platform controls, and how this console looks." />
      <QueryTabs
        active={tab}
        options={[...TABS]}
        hrefFor={(value) => (value === "profile" ? "/settings" : `/settings?tab=${value}`)}
      />
      {tab === "profile" ? (
        me ? (
          <div className="flex flex-col gap-4">
            <ProfileForms me={me} />
            {sessionsError ? <LoadError message={sessionsError} /> : null}
            {sessions ? <SessionsCard initial={sessions} /> : null}
          </div>
        ) : (
          <LoadError message="Could not load your profile." />
        )
      ) : null}
      {tab === "platform" ? settings ? <PlatformForm initial={settings} /> : <LoadError message={settingsError ?? "Settings are unavailable."} /> : null}
      {tab === "appearance" ? <AppearanceTab /> : null}
    </div>
  );
}
