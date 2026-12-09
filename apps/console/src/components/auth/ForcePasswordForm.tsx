"use client";

import { useState } from "react";
import { TickCircle } from "iconsax-react";
import { ConsoleRequestError } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { normalizeUsername, passwordRules, passwordStrength, usernameOk } from "@/lib/password-rules";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Progress } from "@/components/ui/Progress";
import { PasswordInput } from "@/components/auth/PasswordInput";

export function ForcePasswordForm({ currentUsername }: { currentUsername: string }) {
  const [username, setUsername] = useState(currentUsername);
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const normalized = normalizeUsername(username);
  const mustRename = currentUsername === "admin";
  const rules = passwordRules(nextPassword, normalized, currentPassword);
  const strength = passwordStrength(rules);
  const confirmed = nextPassword.length > 0 && nextPassword === confirm;
  const ready = usernameOk(normalized) && (!mustRename || normalized !== "admin") && rules.every((rule) => rule.ok) && confirmed;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || loading) return;
    setLoading(true);
    setError(null);
    try {
      if (!passwordSaved) {
        await bffJson("auth/change-password", {
          method: "POST",
          body: JSON.stringify({ currentPassword, newPassword: nextPassword }),
        });
        setPasswordSaved(true);
      }
      if (normalized !== currentUsername) {
        await bffJson("auth/profile", {
          method: "PATCH",
          body: JSON.stringify({ username: normalized, currentPassword: nextPassword }),
        });
      }
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof ConsoleRequestError ? err.message : "Could not update the account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
      <Input
        label="Username"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        autoComplete="username"
        hint={mustRename ? "Choose a username other than admin. 3–32 characters: a-z, 0-9, . _ -" : "3–32 characters: a-z, 0-9, . _ -"}
        error={username.length > 0 && !usernameOk(normalized) ? "Username format is invalid" : undefined}
      />
      <PasswordInput label="Current password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
      <PasswordInput label="New password" value={nextPassword} onChange={setNextPassword} autoComplete="new-password" />
      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted">
          <span>Strength</span>
          <span>{strength}%</span>
        </div>
        <Progress value={strength} />
      </div>
      <ul className="flex flex-col gap-1.5">
        {rules.map((rule) => (
          <li key={rule.id} className={rule.ok ? "flex items-center gap-2 text-sm text-success" : "flex items-center gap-2 text-sm text-muted"}>
            <TickCircle size={16} variant={rule.ok ? "Bold" : "Linear"} color="currentColor" />
            {rule.label}
          </li>
        ))}
        <li className={confirmed ? "flex items-center gap-2 text-sm text-success" : "flex items-center gap-2 text-sm text-muted"}>
          <TickCircle size={16} variant={confirmed ? "Bold" : "Linear"} color="currentColor" />
          Confirmation matches
        </li>
      </ul>
      <PasswordInput label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" loading={loading} disabled={!ready}>
        Save and continue
      </Button>
    </form>
  );
}
