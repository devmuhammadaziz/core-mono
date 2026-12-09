"use client";

import { useEffect, useState } from "react";
import type { User } from "@core/shared-types";
import { getSession } from "@/lib/mock-db";
import { useMockStore } from "@/lib/mock-db/store";

export function useSession() {
  const session = useMockStore((s) => s.session);
  const favorites = useMockStore((s) => s.favorites);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void getSession().finally(() => setReady(true));
  }, []);

  const user: User | null = session
    ? {
        id: session.id,
        email: session.email,
        phone: session.phone,
        name: session.name,
        role: session.role,
        telegramId: session.telegramId,
        telegramUsername: session.telegramUsername,
        avatarUrl: session.avatarUrl,
        createdAt: session.createdAt,
      }
    : null;

  return { user, ready, favoritesCount: favorites.length };
}
