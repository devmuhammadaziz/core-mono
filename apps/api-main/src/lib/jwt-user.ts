import { createHmac, timingSafeEqual } from "node:crypto";

export const USER_JWT_ISS = "jayla-user";
export const USER_JWT_AUD = "jayla-web";
export const USER_ACCESS_TTL_SECONDS = 15 * 60;

const JWT_SECRET_MIN = 32;

export type UserAccessClaims = {
  sub: string;
  sid: string;
  role: "user" | "admin";
  iat: number;
  exp: number;
};

export class UserTokenError extends Error {
  readonly reason: "malformed" | "expired" | "invalid";

  constructor(reason: "malformed" | "expired" | "invalid") {
    super(reason);
    this.name = "UserTokenError";
    this.reason = reason;
  }
}

function readSecret(secret?: string): string {
  const value = secret ?? process.env.USER_JWT_SECRET ?? process.env.JWT_SECRET ?? "";
  if (value.length < JWT_SECRET_MIN) {
    throw new Error("USER_JWT_SECRET is not configured");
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
    throw new UserTokenError("malformed");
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

export function signUserAccessToken(
  claims: Pick<UserAccessClaims, "sub" | "sid" | "role">,
  nowSeconds = Math.floor(Date.now() / 1000),
  secret?: string,
): string {
  const header = encodeJson({ alg: "HS256", typ: "JWT" });
  const payload = encodeJson({
    iss: USER_JWT_ISS,
    aud: USER_JWT_AUD,
    sub: claims.sub,
    sid: claims.sid,
    role: claims.role,
    iat: nowSeconds,
    exp: nowSeconds + USER_ACCESS_TTL_SECONDS,
  });
  const data = `${header}.${payload}`;
  const signature = createHmac("sha256", readSecret(secret)).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifyUserAccessToken(
  token: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  secret?: string,
): UserAccessClaims {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new UserTokenError("malformed");
  }
  const [headerPart, payloadPart, signaturePart] = parts;
  if (!headerPart || !payloadPart || !signaturePart) {
    throw new UserTokenError("malformed");
  }

  const header = decodeJson(headerPart);
  if (!isRecord(header) || header.alg !== "HS256" || header.typ !== "JWT") {
    throw new UserTokenError("malformed");
  }

  const expected = createHmac("sha256", readSecret(secret))
    .update(`${headerPart}.${payloadPart}`)
    .digest("base64url");
  if (!signaturesMatch(expected, signaturePart)) {
    throw new UserTokenError("invalid");
  }

  const payload = decodeJson(payloadPart);
  if (!isRecord(payload)) {
    throw new UserTokenError("malformed");
  }
  if (payload.iss !== USER_JWT_ISS || payload.aud !== USER_JWT_AUD) {
    throw new UserTokenError("invalid");
  }
  if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
    throw new UserTokenError("malformed");
  }
  if (!/^[a-fA-F0-9]{24}$/.test(payload.sub) || !/^[a-fA-F0-9]{24}$/.test(payload.sid)) {
    throw new UserTokenError("invalid");
  }
  if (payload.role !== "user" && payload.role !== "admin") {
    throw new UserTokenError("invalid");
  }
  if (typeof payload.iat !== "number" || typeof payload.exp !== "number") {
    throw new UserTokenError("malformed");
  }
  if (payload.iat > nowSeconds + 60) {
    throw new UserTokenError("invalid");
  }
  if (payload.exp - payload.iat > USER_ACCESS_TTL_SECONDS + 30) {
    throw new UserTokenError("invalid");
  }
  if (payload.exp <= nowSeconds) {
    throw new UserTokenError("expired");
  }

  return {
    sub: payload.sub,
    sid: payload.sid,
    role: payload.role,
    iat: payload.iat,
    exp: payload.exp,
  };
}
