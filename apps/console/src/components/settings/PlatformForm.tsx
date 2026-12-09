"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { AppSettingsDTO, BannerLevel } from "@core/shared-types";
import { Panel } from "@/components/console/Panel";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { readSettings } from "@/lib/readers";

type Draft = {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationsOpen: boolean;
  listingsOpen: boolean;
  dailyPostLimit: string;
  maxPendingPerUser: string;
  telegramAlertsEnabled: boolean;
  bannerEnabled: boolean;
  bannerLevel: BannerLevel;
  bannerMessage: string;
  ru: string;
  kk: string;
  en: string;
};

function fromSettings(settings: AppSettingsDTO): Draft {
  return {
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
    registrationsOpen: settings.registrationsOpen,
    listingsOpen: settings.listingsOpen,
    dailyPostLimit: String(settings.dailyPostLimit),
    maxPendingPerUser: String(settings.maxPendingPerUser),
    telegramAlertsEnabled: settings.telegramAlertsEnabled,
    bannerEnabled: settings.bannerEnabled,
    bannerLevel: settings.bannerLevel,
    bannerMessage: settings.bannerMessage,
    ru: settings.bannerText.ru,
    kk: settings.bannerText.kk,
    en: settings.bannerText.en,
  };
}

function integerIn(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? parsed : null;
}

export function PlatformForm({ initial }: { initial: AppSettingsDTO }) {
  const [saved, setSaved] = useState(fromSettings(initial));
  const [draft, setDraft] = useState(saved);
  const [loading, setLoading] = useState(false);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  function patch(partial: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  async function save() {
    const daily = integerIn(draft.dailyPostLimit, 1, 100);
    const pending = integerIn(draft.maxPendingPerUser, 1, 50);
    if (daily === null || pending === null) {
      toast.error("Limits must be whole numbers in range");
      return;
    }
    setLoading(true);
    try {
      const updated = readSettings(await bffJson<unknown>("settings", {
        method: "PATCH",
        body: JSON.stringify({
          maintenanceMode: draft.maintenanceMode,
          maintenanceMessage: draft.maintenanceMessage,
          registrationsOpen: draft.registrationsOpen,
          listingsOpen: draft.listingsOpen,
          dailyPostLimit: daily,
          maxPendingPerUser: pending,
          telegramAlertsEnabled: draft.telegramAlertsEnabled,
          bannerEnabled: draft.bannerEnabled,
          bannerLevel: draft.bannerLevel,
          bannerMessage: draft.bannerMessage,
          bannerText: { ru: draft.ru, kk: draft.kk, en: draft.en },
        }),
      }));
      if (!updated) throw new Error("Settings were not usable");
      const next = fromSettings(updated);
      setSaved(next);
      setDraft(next);
      toast.success("Platform settings saved");
    } catch (error) {
      toast.error(messageOf(error, "Could not save settings"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      <Panel title="Maintenance">
        <div className="flex flex-col gap-3">
          <Switch label="Maintenance mode" checked={draft.maintenanceMode} onCheckedChange={(checked) => patch({ maintenanceMode: checked })} />
          <Input label="Maintenance message" value={draft.maintenanceMessage} maxLength={300} onChange={(event) => patch({ maintenanceMessage: event.target.value })} />
        </div>
      </Panel>
      <Panel title="Posting">
        <div className="flex flex-col gap-3">
          <Switch label="Registrations open" checked={draft.registrationsOpen} onCheckedChange={(checked) => patch({ registrationsOpen: checked })} />
          <Switch label="Listing posts open" checked={draft.listingsOpen} onCheckedChange={(checked) => patch({ listingsOpen: checked })} />
          <Switch label="Telegram alerts" checked={draft.telegramAlertsEnabled} onCheckedChange={(checked) => patch({ telegramAlertsEnabled: checked })} />
        </div>
      </Panel>
      <Panel title="Limits">
        <div className="grid gap-3 md:grid-cols-2">
          <Input label="Daily post limit" value={draft.dailyPostLimit} inputMode="numeric" hint="1–100" onChange={(event) => patch({ dailyPostLimit: event.target.value })} />
          <Input label="Max pending per user" value={draft.maxPendingPerUser} inputMode="numeric" hint="1–50" onChange={(event) => patch({ maxPendingPerUser: event.target.value })} />
        </div>
      </Panel>
      <Panel title="Banner">
        <div className="flex flex-col gap-3">
          <Switch label="Banner enabled" checked={draft.bannerEnabled} onCheckedChange={(checked) => patch({ bannerEnabled: checked })} />
          <Select
            ariaLabel="Banner level"
            value={draft.bannerLevel}
            onValueChange={(value) => {
              if (value === "info" || value === "warning" || value === "critical") patch({ bannerLevel: value });
            }}
            options={[
              { value: "info", label: "Info" },
              { value: "warning", label: "Warning" },
              { value: "critical", label: "Critical" },
            ]}
          />
          <Input label="Fallback message" value={draft.bannerMessage} maxLength={300} onChange={(event) => patch({ bannerMessage: event.target.value })} />
          <Textarea label="Russian" value={draft.ru} maxLength={300} onChange={(event) => patch({ ru: event.target.value })} />
          <Textarea label="Kazakh" value={draft.kk} maxLength={300} onChange={(event) => patch({ kk: event.target.value })} />
          <Textarea label="English" value={draft.en} maxLength={300} onChange={(event) => patch({ en: event.target.value })} />
        </div>
      </Panel>
      {dirty ? (
        <div className="sticky bottom-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-float">
          <p className="text-sm font-medium text-ink">Unsaved platform changes</p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" disabled={loading} onClick={() => setDraft(saved)}>Discard</Button>
            <Button size="sm" loading={loading} onClick={() => void save()}>Save</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
