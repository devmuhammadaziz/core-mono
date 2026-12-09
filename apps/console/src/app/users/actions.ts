"use server";

import type { AdminUsersPage } from "@core/shared-types";
import { fetchAdminUsers } from "@/lib/admin-api";

export async function loadMoreAdminUsers(
  q: string | undefined,
  cursor: string
): Promise<AdminUsersPage> {
  return fetchAdminUsers({ q: q?.trim() || undefined, cursor, limit: 20 });
}