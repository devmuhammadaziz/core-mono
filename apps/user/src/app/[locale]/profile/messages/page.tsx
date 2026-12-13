import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { redirect, routing } from "@/i18n/routing";

export default async function ProfileMessagesRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  redirect({ href: "/dashboard", locale });
}
