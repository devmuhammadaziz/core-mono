"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

export default function ContactPage() {
  const t = useTranslations("contact");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        message: z.string().min(10),
      })
      .safeParse({ name, email, message });
    if (!parsed.success) {
      setError(t("error"));
      return;
    }
    setError("");
    toast.success(t("sent"));
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <div className="mx-auto max-w-[640px] space-y-6 px-4 py-10 md:px-6">
      <h1 className="text-[28px] font-bold text-ink">{t("title")}</h1>
      <p className="text-sm text-muted">{t("intro")}</p>
      <form className="space-y-4" onSubmit={submit}>
        <Input label={t("name")} value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          label={t("email")}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Textarea
          label={t("message")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          error={error || undefined}
        />
        <Button type="submit">{t("send")}</Button>
      </form>
    </div>
  );
}
