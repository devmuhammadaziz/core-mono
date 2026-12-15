import type { Icon } from "iconsax-react";
import {
  Buildings,
  Cloud,
  DocumentText,
  Element3,
  Health,
  MessageQuestion,
  Profile2User,
  Send2,
  Setting2,
  StatusUp,
} from "iconsax-react";

export type NavItem = {
  href: string;
  label: string;
  icon: Icon;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  { label: "Overview", items: [{ href: "/", label: "Dashboard", icon: Element3 }] },
  {
    label: "Marketplace",
    items: [
      { href: "/listings", label: "Listings", icon: Buildings },
      { href: "/users", label: "Users", icon: Profile2User },
      { href: "/support", label: "Support", icon: MessageQuestion },
    ],
  },
  {
    label: "Insights",
    items: [
      { href: "/analytics", label: "Analytics", icon: StatusUp },
      { href: "/health", label: "Health", icon: Health },
    ],
  },
  { label: "Growth", items: [{ href: "/broadcasts", label: "Broadcasts", icon: Send2 }] },
  {
    label: "System",
    items: [
      { href: "/storage", label: "Storage", icon: Cloud },
      { href: "/audit", label: "Audit log", icon: DocumentText },
      { href: "/settings", label: "Settings", icon: Setting2 },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
