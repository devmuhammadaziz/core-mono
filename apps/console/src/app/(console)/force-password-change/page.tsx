import type { Metadata } from "next";
import { requireMe } from "@/lib/session";
import { ForcePasswordForm } from "@/components/auth/ForcePasswordForm";
import { PageHeader } from "@/components/console/PageHeader";

export const metadata: Metadata = { title: "Update password" };

export default async function ForcePasswordPage() {
  const me = await requireMe();
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
      <PageHeader
        title="Update your account"
        description="Choose a username and a new password before using the console."
      />
      <div className="rounded-2xl border border-border bg-surface p-6">
        <ForcePasswordForm currentUsername={me.username} />
      </div>
    </div>
  );
}
