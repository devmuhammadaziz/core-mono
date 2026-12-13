"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMe, logout as logoutRequest, type PublicUser } from "@/lib/auth";

type AuthContextValue = {
  user: PublicUser | null;
  loading: boolean;
  refresh: () => Promise<PublicUser | null>;
  setUser: (user: PublicUser | null) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: PublicUser | null;
}) {
  const [user, setUserState] = useState<PublicUser | null>(initialUser);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((next: PublicUser | null) => {
    setUserState(next);
  }, []);

  const refresh = useCallback(async () => {
    const me = await getMe();
    apply(me);
    return me;
  }, [apply]);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Local session still ends if the network call fails.
    }
    apply(null);
  }, [apply]);

  useEffect(() => {
    let cancelled = false;
    getMe()
      .then((me) => {
        if (!cancelled) apply(me);
      })
      .catch(() => {
        if (!cancelled) apply(initialUser);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apply, initialUser]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, refresh, setUser: apply, logout }),
    [user, loading, refresh, apply, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is missing");
  return value;
}
