"use client";

import { LoadError } from "@/components/console/LoadError";

export default function ConsoleError({ error }: { error: Error & { digest?: string } }) {
  const message = error.name === "ConsoleRequestError" ? error.message : "The console could not load this page.";
  return <LoadError message={message} />;
}
