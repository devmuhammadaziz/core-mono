export class ConsoleRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ConsoleRequestError";
    this.status = status;
    this.code = code;
  }
}

export function isRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}

export function rethrowIfRedirect(error: unknown): void {
  if (isRedirectError(error)) {
    throw error;
  }
}

function errorRecord(value: unknown): { code?: string; message?: string } | null {
  if (!value || typeof value !== "object" || !("error" in value)) {
    return null;
  }
  const error = value.error;
  if (!error || typeof error !== "object") {
    return null;
  }
  const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
  const message = "message" in error && typeof error.message === "string" ? error.message : undefined;
  return { code, message };
}

export function errorCode(value: unknown): string | undefined {
  return errorRecord(value)?.code;
}

export function errorMessage(value: unknown): string | undefined {
  return errorRecord(value)?.message;
}

export function messageOf(error: unknown, fallback: string): string {
  return error instanceof ConsoleRequestError ? error.message : fallback;
}
