import { setRequestLocale } from "next-intl/server";
import { PostWizard } from "@/components/post/PostWizard";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ edit?: string }>;
};

export default async function PostPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { edit } = await searchParams;
  return <PostWizard editId={edit} />;
}
