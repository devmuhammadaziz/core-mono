import { createHmac, timingSafeEqual } from "node:crypto";
import type { AdminRole } from "@core/shared-types";
import { ADMIN_ROLES } from "@core/shared-types";

export const ADMIN_JWT_ISS = "jayla-admin";
export const ADMIN_JWT_AUD = "jayla-console";
export const ADMIN_ACCESS_TTL_SECONDS = 15 * 60;

const JWT_SECRET_MIN = 32;

export type AdminAccessClaims = {
  sub: string;
  sid: string;
  role: AdminRole;
  mustChangePassword: boolean;
  iat: number;
  exp: number;
};

export class AdminTokenError extends Error {
  readonly reason: "malformed" | "expired" | "invalid";

  constructor(reason: "malformed" | "expired" | "invalid") {
    super(reason);
    this.name = "AdminTokenError";
    this.reason = reason;
  }
}

function readSecret(secret?: string): string {
  const value = secret ?? process.env.JWT_SECRET ?? "";
  if (value.length < JWT_SECRET_MIN) {
    throw new Error("JWT_SECRET is not configured");
  }
  return value;
}

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeJson(segment: string): unknown {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as unknown;
  } catch {
    throw new AdminTokenError("malformed");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function signaturesMatch(expected: string, received: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(received);
  if (left.length !== right.length || left.length === 0) {
    return false;
  }
  return timingSafeEqual(left, right);
}

function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && (ADMIN_ROLES as readonly string[]).includes(value);
}

export function signAdminAccessToken(
  claims: Pick<AdminAccessClaims, "sub" | "sid" | "role" | "mustChangePassword">,
  nowSeconds = Math.floor(Date.now() / 1000),
  secret?: string,
): string {
  const header = encodeJson({ alg: "HS256", typ: "JWT" });
  const payload = encodeJson({
    iss: ADMIN_JWT_ISS,
    aud: ADMIN_JWT_AUD,
    sub: claims.sub,
    sid: claims.sid,
    role: claims.role,
    mcp: claims.mustChangePassword,
    iat: nowSeconds,
    exp: nowSeconds + ADMIN_ACCESS_TTL_SECONDS,
  });
  const data = `${header}.${payload}`;
  const signature = createHmac("sha256", readSecret(secret)).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifyAdminAccessToken(
  token: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  secret?: string,
): AdminAccessClaims {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new AdminTokenError("malformed");
  }
  const [headerPart, payloadPart, signaturePart] = parts;
  if (!headerPart || !payloadPart || !signaturePart) {
    throw new AdminTokenError("malformed");
  }

  const header = decodeJson(headerPart);
  if (!isRecord(header) || header.alg !== "HS256" || header.typ !== "JWT") {
    throw new AdminTokenError("malformed");
  }

  const expected = createHmac("sha256", readSecret(secret)).update(`${headerPart}.${payloadPart}`).digest("base64url");
  if (!signaturesMatch(expected, signaturePart)) {
    throw new AdminTokenError("invalid");
  }

  const payload = decodeJson(payloadPart);
  if (!isRecord(payload)) {
    throw new AdminTokenError("malformed");
  }
  if (payload.iss !== ADMIN_JWT_ISS || payload.aud !== ADMIN_JWT_AUD) {
    throw new AdminTokenError("invalid");
  }
  if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
    throw new AdminTokenError("malformed");
  }
  if (!/^[a-fA-F0-9]{24}$/.test(payload.sub) || !/^[a-fA-F0-9]{24}$/.test(payload.sid)) {
    throw new AdminTokenError("invalid");
  }
  if (!isAdminRole(payload.role) || typeof payload.mcp !== "boolean") {
    throw new AdminTokenError("invalid");
  }
  if (typeof payload.iat !== "number" || typeof payload.exp !== "number") {
    throw new AdminTokenError("malformed");
  }
  if (payload.iat > nowSeconds + 60) {
    throw new AdminTokenError("invalid");
  }
  if (payload.exp - payload.iat > ADMIN_ACCESS_TTL_SECONDS + 30) {
    throw new AdminTokenError("invalid");
  }
  if (payload.exp <= nowSeconds) {
    throw new AdminTokenError("expired");
  }

  return {
    sub: payload.sub,
    sid: payload.sid,
    role: payload.role,
    mustChangePassword: payload.mcp,
    iat: payload.iat,
    exp: payload.exp,
  };
}
