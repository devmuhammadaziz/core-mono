"use client";

import { useState } from "react";
import { Eye, EyeSlash } from "iconsax-react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { register, signInWithEmail } from "@/lib/mock-db";
import { cn } from "@/lib/cn";

type EmailFormProps = { onSuccess?: () => void };

export function EmailForm({ onSuccess }: EmailFormProps) {
  const t = useTranslations("auth");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const schema = z.object({
    email: z.string().email(t("errors.email")),
    password: z.string().min(10, t("errors.password")),
    name:
      mode === "register"
        ? z.string().min(2, t("errors.name"))
        : z.string().optional(),
  });

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = schema.safeParse({ email, password, name });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0] ?? "form")] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      if (mode === "login") {
        await signInWithEmail(email, password);
      } else {
        await register(email, password, name);
      }
      toast.success(t("welcome"));
      onSuccess?.();
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "INVALID_CREDENTIALS") {
        setErrors({ form: t("errors.invalid") });
      } else if (code === "EMAIL_EXISTS") {
        setErrors({ email: t("errors.exists") });
      } else {
        setErrors({ form: t("errors.generic") });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit} noValidate>
      <div className="grid grid-cols-2 gap-2 rounded-[10px] border border-border p-1">
        {(["login", "register"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={cn(
              "h-10 rounded-[8px] text-sm font-semibold transition-colors duration-150",
              mode === tab ? "bg-primary-soft text-primary" : "text-muted"
            )}
            onClick={() => setMode(tab)}
          >
            {t(tab)}
          </button>
        ))}
      </div>
      {mode === "register" ? (
        <Input name="name" label={t("name")} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />
      ) : null}
      <Input name="email" type="email" label={t("email")} value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="email" />
      <div className="relative">
        <Input
          name="password"
          type={showPassword ? "text" : "password"}
          label={t("password")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className="pr-12"
        />
        <button
          type="button"
          className="absolute right-2 top-8 inline-flex h-11 w-11 items-center justify-center text-muted"
          onClick={() => setShowPassword((v) => !v)}
          aria-label={showPassword ? t("hidePassword") : t("showPassword")}
        >
          {showPassword ? (
            <EyeSlash size={20} color="currentColor" variant="Linear" />
          ) : (
            <Eye size={20} color="currentColor" variant="Linear" />
          )}
        </button>
      </div>
      {errors.form ? (
        <p className="text-sm text-danger" role="alert">
          {errors.form}
        </p>
      ) : null}
      <Button type="submit" className="w-full" loading={loading}>
        {mode === "login" ? t("login") : t("register")}
      </Button>
    </form>
  );
}
