"use client";

import { LoadError } from "@/components/console/LoadError";

export default function RootError() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-lg">
        <LoadError message="The console could not reach the admin API." />
      </div>
    </div>
  );
}
