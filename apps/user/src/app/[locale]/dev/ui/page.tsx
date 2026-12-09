import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { DevUiClient } from "./DevUiClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function DevUiPage({ params }: Props) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  const { locale } = await params;
  setRequestLocale(locale);
  return <DevUiClient />;
}
