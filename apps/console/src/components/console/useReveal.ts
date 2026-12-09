"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { messageOf } from "@/lib/api-error";
import { bffJson } from "@/lib/bff-client";
import { readPhone } from "@/lib/readers";

export function useReveal(path: string | null) {
  const [phone, setPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!phone) return;
    const timer = window.setTimeout(() => setPhone(null), 10_000);
    return () => window.clearTimeout(timer);
  }, [phone]);

  useEffect(() => {
    setPhone(null);
  }, [path]);

  async function reveal() {
    if (!path) return;
    setLoading(true);
    try {
      const value = readPhone(await bffJson<unknown>(path, { method: "POST" }));
      if (!value) throw new Error("Phone was not returned");
      setPhone(value);
    } catch (error) {
      toast.error(messageOf(error, "Could not reveal the phone"));
    } finally {
      setLoading(false);
    }
  }

  return { phone, loading, reveal };
}
