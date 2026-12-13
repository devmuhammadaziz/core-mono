"use client";

import { ArrowDown2, DocumentText, Element3, Heart, Logout, Setting2 } from "iconsax-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Avatar } from "@/components/ui/Avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { useAuth } from "@/components/auth/AuthProvider";
import type { PublicUser } from "@/lib/auth";

function avatarSrc(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("/")) return url;
  try {
    const host = new URL(url).hostname;
    if (host === "lh3.googleusercontent.com" || host.endsWith(".googleusercontent.com")) return url;
  } catch {
    return undefined;
  }
  return undefined;
}

function MenuLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <DropdownMenuItem asChild>
      <Link href={href} className="menu-item">
        {icon}
        {label}
      </Link>
    </DropdownMenuItem>
  );
}

export function UserMenu({ user }: { user: PublicUser }) {
  const t = useTranslations("nav");
  const router = useRouter();
  const { logout } = useAuth();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-[12px] px-1.5 hover:bg-canvas"
          aria-label={t("account")}
        >
          <Avatar name={user.name} src={avatarSrc(user.avatarUrl)} size={36} />
          <ArrowDown2 size={16} color="currentColor" className="hidden text-muted sm:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <MenuLink href="/dashboard" icon={<Element3 size={20} color="currentColor" />} label={t("dashboard")} />
        <MenuLink
          href="/dashboard?tab=listings"
          icon={<DocumentText size={20} color="currentColor" />}
          label={t("myListings")}
        />
        <MenuLink href="/favorites" icon={<Heart size={20} color="currentColor" />} label={t("favorites")} />
        <MenuLink
          href="/dashboard?tab=settings"
          icon={<Setting2 size={20} color="currentColor" />}
          label={t("settings")}
        />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void logout().then(() => router.push("/"));
          }}
        >
          <Logout size={20} color="currentColor" />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
