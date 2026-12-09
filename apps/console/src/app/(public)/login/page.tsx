import type { Metadata } from "next";
import { Home2, Lock1, ShieldTick } from "iconsax-react";
import { safeNextPath } from "@/lib/safe-next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

type PageProps = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);
  const showDemoHint = process.env.NODE_ENV !== "production";

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between bg-hero-navy p-12 text-on-navy lg:flex">
        <div className="flex items-center gap-2">
          <Home2 size={24} variant="Bold" color="currentColor" />
          <span className="text-xl font-extrabold">Jayla</span>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-on-navy/70">Admin console</p>
          <h1 className="mt-3 max-w-md text-4xl font-extrabold leading-tight tracking-tight">Run the marketplace from one place.</h1>
          <ul className="mt-8 flex flex-col gap-4 text-sm text-on-navy/80">
            <li className="flex items-center gap-3">
              <ShieldTick size={20} variant="Bold" color="currentColor" />
              Review listings before they go live
            </li>
            <li className="flex items-center gap-3">
              <Lock1 size={20} variant="Bold" color="currentColor" />
              Sessions stay in httpOnly cookies
            </li>
          </ul>
        </div>
        <p className="text-sm text-on-navy/60">Asia/Almaty</p>
      </section>
      <section className="flex min-h-screen flex-col bg-canvas">
        <div className="flex items-center gap-2 bg-hero-navy px-6 py-8 text-on-navy lg:hidden">
          <Home2 size={24} variant="Bold" color="currentColor" />
          <span className="text-xl font-extrabold">Jayla</span>
        </div>
        <div className="flex flex-1 flex-col justify-center px-6 py-12">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-surface p-6 md:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Sign in</h1>
            <p className="mt-1 mb-6 text-sm text-muted">Use your Jayla admin account.</p>
            <LoginForm nextPath={nextPath} showDemoHint={showDemoHint} />
          </div>
        </div>
      </section>
    </div>
  );
}
