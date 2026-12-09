"use client";

import { useEffect, useState } from "react";
import type { AdminUserDTO } from "@core/shared-types";
import { ConsoleRequestError, errorCode, errorMessage } from "@/lib/api-error";
import { formatCountdown } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/auth/PasswordInput";

const LOCK_MS = 15 * 60 * 1000;
const RATE_MS = 60 * 1000;

export function LoginForm({ nextPath, showDemoHint }: { nextPath: string; showDemoHint: boolean }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!lockedUntil) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  const remaining = lockedUntil ? Math.ceil((lockedUntil - now) / 1000) : 0;
  const locked = remaining > 0;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (locked || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "console" },
        body: JSON.stringify({ username, password }),
      });
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const code = errorCode(json) ?? "";
        if (code === "ACCOUNT_LOCKED") setLockedUntil(Date.now() + LOCK_MS);
        if (code === "RATE_LIMITED") setLockedUntil(Date.now() + RATE_MS);
        setError(errorMessage(json) ?? "Invalid username or password");
        return;
      }
      const data = json && typeof json === "object" && "data" in json ? json.data : null;
      const mustChange = !!data && typeof data === "object" && "mustChangePassword" in data && data.mustChangePassword === true;
      const user = data && typeof data === "object" && "user" in data ? data.user : null;
      const userMust = !!user && typeof user === "object" && "mustChangePassword" in user && (user as AdminUserDTO).mustChangePassword === true;
      window.location.assign(mustChange || userMust ? "/force-password-change" : nextPath);
    } catch (err) {
      setError(err instanceof ConsoleRequestError ? err.message : "Could not sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
      <Input label="Username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required maxLength={64} />
      <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
      {locked ? (
        <p className="text-sm font-medium text-danger" role="status">
          Try again in {formatCountdown(remaining)}
        </p>
      ) : null}
      {error && !locked ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" loading={loading} disabled={locked}>
        Sign in
      </Button>
      {showDemoHint ? <p className="text-center text-sm text-muted">Demo login: admin / demo1234</p> : null}
    </form>
  );
}
