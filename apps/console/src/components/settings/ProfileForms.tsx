"use client";

import { useState } from "react";
import { TickCircle } from "iconsax-react";
import { toast } from "sonner";
import type { AdminUserDTO } from "@core/shared-types";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Panel } from "@/components/console/Panel";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Progress } from "@/components/ui/Progress";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { normalizeUsername, passwordRules, passwordStrength, usernameOk } from "@/lib/password-rules";
import { titleLabel } from "@/lib/labels";

export function ProfileForms({ me }: { me: AdminUserDTO }) {
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Account" description={`${titleLabel(me.role)} · last login shown in Asia/Almaty on the session list.`}>
        <UsernameForm username={me.username} />
      </Panel>
      <Panel title="Password">
        <PasswordForm username={me.username} />
      </Panel>
      <Panel title="Telegram" description="Used to confirm admin actions that originate in Telegram.">
        <TelegramForm telegramId={me.telegramId} />
      </Panel>
    </div>
  );
}

function UsernameForm({ username }: { username: string }) {
  const [name, setName] = useState(username);
  const [current, setCurrent] = useState("");
  const [loading, setLoading] = useState(false);
  const normalized = normalizeUsername(name);
  async function save() {
    setLoading(true);
    try {
      await bffJson("auth/profile", { method: "PATCH", body: JSON.stringify({ username: normalized, currentPassword: current }) });
      toast.success("Username updated");
      setCurrent("");
    } catch (error) {
      toast.error(messageOf(error, "Could not update the username"));
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <Input label="Username" value={name} onChange={(event) => setName(event.target.value)} autoComplete="username" />
      <PasswordInput label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <Button className="self-start" size="sm" disabled={!usernameOk(normalized) || current.length === 0} loading={loading} onClick={() => void save()}>
        Save username
      </Button>
    </div>
  );
}

function PasswordForm({ username }: { username: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const rules = passwordRules(next, username, current);
  const ready = rules.every((rule) => rule.ok) && next === confirm;
  async function save() {
    setLoading(true);
    try {
      await bffJson("auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword: current, newPassword: next }) });
      toast.success("Password updated");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (error) {
      toast.error(messageOf(error, "Could not change the password"));
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <PasswordInput label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <PasswordInput label="New password" value={next} onChange={setNext} autoComplete="new-password" />
      <PasswordInput label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" error={confirm.length > 0 && confirm !== next ? "Passwords do not match" : undefined} />
      <Progress value={passwordStrength(rules)} />
      <ul className="flex flex-col gap-1">
        {rules.map((rule) => (
          <li key={rule.id} className={rule.ok ? "flex items-center gap-2 text-sm text-success" : "flex items-center gap-2 text-sm text-muted"}>
            <TickCircle size={16} variant={rule.ok ? "Bold" : "Linear"} color="currentColor" />
            {rule.label}
          </li>
        ))}
      </ul>
      <Button className="self-start" size="sm" disabled={!ready} loading={loading} onClick={() => void save()}>
        Update password
      </Button>
    </div>
  );
}

function TelegramForm({ telegramId }: { telegramId?: number }) {
  const [value, setValue] = useState(telegramId ? String(telegramId) : "");
  const [loading, setLoading] = useState(false);
  const parsed = Number(value);
  const valid = Number.isInteger(parsed) && parsed > 0;
  async function save() {
    setLoading(true);
    try {
      await bffJson("auth/me/telegram", { method: "PATCH", body: JSON.stringify({ telegramId: parsed }) });
      toast.success("Telegram id saved");
    } catch (error) {
      toast.error(messageOf(error, "Could not save the Telegram id"));
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <Input label="Telegram id" value={value} inputMode="numeric" onChange={(event) => setValue(event.target.value)} />
      <Button className="self-start" size="sm" disabled={!valid} loading={loading} onClick={() => void save()}>
        Save Telegram id
      </Button>
    </div>
  );
}
