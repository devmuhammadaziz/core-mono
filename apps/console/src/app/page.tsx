import { HealthBadge } from "@/components/HealthBadge";

const title = process.env.NEXT_PUBLIC_ADMIN_TITLE ?? "AdminConsole";

export default function ConsoleHomePage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl gap-0 px-0 sm:px-4 sm:py-6">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--panel)] p-5 sm:flex sm:rounded-l-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
          {title}
        </p>
        <nav className="mt-8 flex flex-col gap-2 text-sm">
          <a
            href="#users"
            className="rounded-lg px-3 py-2 text-[var(--ink)] hover:bg-white/5"
          >
            Users Management
          </a>
          <a
            href="#pending"
            className="rounded-lg px-3 py-2 text-[var(--ink)] hover:bg-white/5"
          >
            Pending Posts Moderation
          </a>
        </nav>
      </aside>

      <main className="flex min-h-screen flex-1 flex-col bg-[var(--panel)]/80 p-5 sm:min-h-[calc(100vh-3rem)] sm:rounded-r-2xl sm:border sm:border-l-0 sm:border-[var(--line)] sm:p-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-6">
          <div>
            <p className="text-sm text-[var(--muted)]">Admin dashboard</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Hello World
            </h1>
          </div>
          <HealthBadge />
        </header>

        <nav className="mt-6 flex gap-2 sm:hidden">
          <a
            href="#users"
            className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
          >
            Users
          </a>
          <a
            href="#pending"
            className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"
          >
            Pending Posts
          </a>
        </nav>

        <section
          id="users"
          className="mt-8 rounded-xl border border-dashed border-[var(--line)] p-5"
        >
          <h2 className="text-lg font-semibold">Users Management</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Placeholder table for{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-[var(--accent)]">
              GET /api/admin/users
            </code>
            .
          </p>
        </section>

        <section
          id="pending"
          className="mt-4 rounded-xl border border-dashed border-[var(--line)] p-5"
        >
          <h2 className="text-lg font-semibold">Pending Posts Moderation</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Approve / reject listings via{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-[var(--warn)]">
              PATCH /api/admin/posts/:id/status
            </code>
            .
          </p>
        </section>
      </main>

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
        .badge-muted { background: #24302b; color: #93a39a; }
        .badge-ok { background: #1a3a2a; color: #3dbe7a; border-color: #2a5a40; }
        .badge-warn { background: #3a3218; color: #e8b84a; border-color: #5a4a20; }
        .badge-bad { background: #3a1a1a; color: #f07178; border-color: #5a2a2a; }
      `}</style>
    </div>
  );
}
