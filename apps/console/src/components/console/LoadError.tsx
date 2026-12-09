"use client";

import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/console/ErrorState";

export function LoadError({ message }: { message: string }) {
  const router = useRouter();
  return <ErrorState message={message} onRetry={() => router.refresh()} />;
}
