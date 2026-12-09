import Link from "next/link";
import { SearchStatus } from "iconsax-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <SearchStatus size={24} variant="Bold" color="currentColor" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-ink">Page not found</h1>
      <p className="mt-1 text-sm text-muted">That console route does not exist.</p>
      <Link href="/" className="mt-6 inline-flex h-10 items-center rounded-[12px] bg-primary px-4 text-sm font-semibold text-on-primary">
        Back to dashboard
      </Link>
    </div>
  );
}
