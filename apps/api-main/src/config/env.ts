import { z } from "zod";

const SECRET_MIN = 32;

function blankToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
}

function requiredString(min: number, max: number) {
  return z.preprocess(blankToUndefined, z.string().trim().min(min).max(max));
}

function intWithDefault(fallback: number, min: number, max: number) {
  return z.preprocess(blankToUndefined, z.coerce.number().int().min(min).max(max).default(fallback));
}

function envFlag(fallback: boolean) {
  return z.preprocess(blankToUndefined, z.string().optional()).transform((value, ctx) => {
    if (value === undefined) {
      return fallback;
    }
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") {
      return true;
    }
    if (normalized === "false" || normalized === "0") {
      return false;
    }
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "must be true or false",
    });
    return z.NEVER;
  });
}

const envSchema = z.object({
  PORT: intWithDefault(8000, 1, 65535),
  MONGODB_URI: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine(
      (value) => value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
      "must be a mongodb URI",
    ),
  JWT_SECRET: requiredString(SECRET_MIN, 512),
  NODE_ENV: z.preprocess(
    blankToUndefined,
    z.enum(["development", "test", "production"]).default("development"),
  ),
  CORS_ORIGINS: z.preprocess(
    blankToUndefined,
    z.string().max(2000).default("http://localhost:3000,http://localhost:4000"),
  ),
  SERVICE_TOKEN: requiredString(SECRET_MIN, 512),
  USER_WEB_URL: z.preprocess(
    blankToUndefined,
    z.string().url().max(300).default("http://localhost:3000"),
  ),
  STORAGE_DIR: z.preprocess(blankToUndefined, z.string().trim().min(1).max(256).default("./storage")),
  ALLOW_DEFAULT_ADMIN: envFlag(false),
  CONSOLE_ORIGIN: z.preprocess(
    blankToUndefined,
    z.string().url().max(300).default("http://localhost:4000"),
  ),
  DAILY_POST_LIMIT: intWithDefault(5, 1, 100),
  MAX_PENDING_PER_USER: intWithDefault(3, 1, 50),
  USER_JWT_SECRET: z.preprocess(blankToUndefined, z.string().trim().min(SECRET_MIN).max(512).optional()),
  GOOGLE_CLIENT_ID: z.preprocess(blankToUndefined, z.string().trim().min(8).max(256).optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess(blankToUndefined, z.string().trim().min(8).max(256).optional()),
  GOOGLE_REDIRECT_URI: z.preprocess(
    blankToUndefined,
    z.string().url().max(400).default("http://localhost:8000/auth/google/callback"),
  ),
  BOT_USERNAME: z.preprocess(blankToUndefined, z.string().trim().min(3).max(64).default("jaylakz_bot")),
  ADMIN_CHAT_ID: z.preprocess(blankToUndefined, z.string().trim().max(64).optional()),
});

export type AppEnv = {
  PORT: number;
  MONGODB_URI: string;
  JWT_SECRET: string;
  USER_JWT_SECRET: string;
  NODE_ENV: "development" | "test" | "production";
  CORS_ORIGINS: string;
  corsOrigins: readonly string[];
  SERVICE_TOKEN: string;
  USER_WEB_URL: string;
  STORAGE_DIR: string;
  ALLOW_DEFAULT_ADMIN: boolean;
  CONSOLE_ORIGIN: string;
  DAILY_POST_LIMIT: number;
  MAX_PENDING_PER_USER: number;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI: string;
  BOT_USERNAME: string;
  ADMIN_CHAT_ID?: string;
};

function uniqueOrigins(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const origins: string[] = [];
  for (const value of values) {
    const candidate = value.trim();
    if (!candidate || candidate === "*") {
      continue;
    }
    let origin: string;
    try {
      const url = new URL(candidate);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        continue;
      }
      origin = url.origin;
    } catch {
      continue;
    }
    if (seen.has(origin)) {
      continue;
    }
    seen.add(origin);
    origins.push(origin);
  }
  return origins;
}

export function parseEnv(source: NodeJS.ProcessEnv): AppEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${details}`);
  }

  const data = parsed.data;
  const corsOrigins = uniqueOrigins([
    ...data.CORS_ORIGINS.split(","),
    data.USER_WEB_URL,
    data.CONSOLE_ORIGIN,
  ]);

  return Object.freeze({
    PORT: data.PORT,
    MONGODB_URI: data.MONGODB_URI,
    JWT_SECRET: data.JWT_SECRET,
    USER_JWT_SECRET: data.USER_JWT_SECRET ?? data.JWT_SECRET,
    NODE_ENV: data.NODE_ENV,
    CORS_ORIGINS: data.CORS_ORIGINS,
    corsOrigins,
    SERVICE_TOKEN: data.SERVICE_TOKEN,
    USER_WEB_URL: data.USER_WEB_URL.replace(/\/$/, ""),
    STORAGE_DIR: data.STORAGE_DIR,
    ALLOW_DEFAULT_ADMIN: data.ALLOW_DEFAULT_ADMIN,
    CONSOLE_ORIGIN: data.CONSOLE_ORIGIN.replace(/\/$/, ""),
    DAILY_POST_LIMIT: data.DAILY_POST_LIMIT,
    MAX_PENDING_PER_USER: data.MAX_PENDING_PER_USER,
    ...(data.GOOGLE_CLIENT_ID ? { GOOGLE_CLIENT_ID: data.GOOGLE_CLIENT_ID } : {}),
    ...(data.GOOGLE_CLIENT_SECRET ? { GOOGLE_CLIENT_SECRET: data.GOOGLE_CLIENT_SECRET } : {}),
    GOOGLE_REDIRECT_URI: data.GOOGLE_REDIRECT_URI.replace(/\/$/, "").replace(
      /\/callback$/,
      "/callback",
    ),
    BOT_USERNAME: data.BOT_USERNAME.replace(/^@/, ""),
    ...(data.ADMIN_CHAT_ID ? { ADMIN_CHAT_ID: data.ADMIN_CHAT_ID } : {}),
  });
}

function loadEnv(): AppEnv {
  try {
    return parseEnv(process.env);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid environment";
    console.error(`[api-main] ${message}`);
    throw error;
  }
}

export const env: AppEnv = loadEnv();
