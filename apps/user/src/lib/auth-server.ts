import { cookies } from "next/headers";
import { getMe, type PublicUser } from "@/lib/auth";

const ACCESS_COOKIE = "jayla_at";
const REFRESH_COOKIE = "jayla_rt";

function cookiePair(name: string, value: string): string {
  return `${name}=${encodeURIComponent(value)}`;
}

export async function getServerUser(): Promise<PublicUser | null> {
  try {
    const jar = await cookies();
    const access = jar.get(ACCESS_COOKIE)?.value;
    const refresh = jar.get(REFRESH_COOKIE)?.value;
    if (!access && !refresh) return null;
    const header = [
      access ? cookiePair(ACCESS_COOKIE, access) : "",
      refresh ? cookiePair(REFRESH_COOKIE, refresh) : "",
    ]
      .filter(Boolean)
      .join("; ");
    return await getMe(header);
  } catch {
    return null;
  }
}
