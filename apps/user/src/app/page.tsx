import { HealthBadge } from "@/components/HealthBadge";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "UserPortal";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div>
          <p className="text-sm font-medium tracking-wide text-[var(--muted)]">
            {appName}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
            Hello World
          </h1>
        </div>
        <HealthBadge />
      </header>

      <nav className="mt-8 grid gap-3 sm:grid-cols-3">
        <a
          href="#browse"
          className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-4 transition hover:border-[var(--accent)]"
        >
          <p className="font-medium">Browse Listings</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            View active rentals across Astana districts.
          </p>
        </a>
        <a
          href="#login"
          className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-4 transition hover:border-[var(--accent)]"
        >
          <p className="font-medium">Login</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Sign in with email or phone to manage posts.
          </p>
        </a>
        <a
          href="#create"
          className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-4 transition hover:border-[var(--accent)]"
        >
          <p className="font-medium">Create Post</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Submit a new listing (payment flow coming soon).
          </p>
        </a>
      </nav>

      <section
        id="browse"
        className="mt-10 rounded-2xl border border-dashed border-[var(--line)] bg-white/70 p-6"
      >
        <h2 className="text-lg font-semibold">Browse Listings</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Placeholder for the listings grid wired to{" "}
          <code className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[var(--accent)]">
            GET /api/posts
          </code>
          .
        </p>
      </section>

      <section
        id="login"
        className="mt-4 rounded-2xl border border-dashed border-[var(--line)] bg-white/70 p-6"
      >
        <h2 className="text-lg font-semibold">Login</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Auth UI placeholder — ready for{" "}
          <code className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[var(--accent)]">
            /api/auth
          </code>{" "}
          integration.
        </p>
      </section>

      <section
        id="create"
        className="mt-4 rounded-2xl border border-dashed border-[var(--line)] bg-white/70 p-6"
      >
        <h2 className="text-lg font-semibold">Create Post</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Listing form placeholder — posts to{" "}
          <code className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[var(--accent)]">
            POST /api/posts
          </code>
          .
        </p>
      </section>

      <style>{`
        .badge {
          display: inline-flex;
          align-items: center;
          border-radius: 999px;
          padding: 0.4rem 0.85rem;
          font-size: 0.8rem;
          font-weight: 600;
          border: 1px solid transparent;
        }
        .badge-muted { background: #eef2f0; color: #5b6b63; }
        .badge-ok { background: #d9efe4; color: #14613c; border-color: #b7dfc8; }
        .badge-warn { background: #fff4d6; color: #8a6200; border-color: #f0d789; }
        .badge-bad { background: #fde8e8; color: #9b1c1c; border-color: #f5c2c2; }
      `}</style>
    </main>
  );
}
