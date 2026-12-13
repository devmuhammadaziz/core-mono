"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError } from "@/lib/api-client";
import { submitSupport } from "@/lib/auth";

export function SupportForm() {
  const t = useTranslations("auth");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedMessage = message.trim();
    if (trimmedName.length < 2) {
      setError(t("errors.name"));
      return;
    }
    if (trimmedMessage.length < 5) {
      setError(t("supportError"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      await submitSupport({ name: trimmedName, message: trimmedMessage });
      setSent(true);
      toast.success(t("supportSent"));
    } catch (caught) {
      setError(caught instanceof ApiError ? t("supportError") : t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return <p className="text-sm text-muted">{t("supportSent")}</p>;
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void onSubmit(event)}>
      <Input label={t("supportName")} value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
      <Textarea
        label={t("supportMessage")}
        value={message}
        maxLength={1000}
        onChange={(event) => setMessage(event.target.value)}
      />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" className="w-full" loading={loading}>
        {t("supportSend")}
      </Button>
    </form>
  );
}
