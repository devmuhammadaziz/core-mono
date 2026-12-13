"use client";

import { useAuth } from "@/components/auth/AuthProvider";

export function useSession() {
  const { user, loading, refresh, logout } = useAuth();
  return {
    user,
    ready: !loading,
    refresh,
    logout,
  };
}
