import { ConsoleRequestError, messageOf, rethrowIfRedirect } from "@/lib/api-error";

export type Loaded<T> = { data: T | null; error: string | null };

export async function settle<T>(
  run: () => Promise<unknown>,
  read: (value: unknown) => T | null,
  fallback: string,
): Promise<Loaded<T>> {
  try {
    const data = read(await run());
    return { data, error: data ? null : "The response was not usable." };
  } catch (error) {
    rethrowIfRedirect(error);
    if (error instanceof ConsoleRequestError) return { data: null, error: error.message };
    return { data: null, error: messageOf(error, fallback) };
  }
}
