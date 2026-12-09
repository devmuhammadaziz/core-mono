import { createHmac } from "node:crypto";
import { describe, expect, test } from "bun:test";
import {
  ADMIN_ACCESS_TTL_SECONDS,
  ADMIN_JWT_AUD,
  ADMIN_JWT_ISS,
  AdminTokenError,
  signAdminAccessToken,
  verifyAdminAccessToken,
} from "./jwt-admin";

const SECRET = "test-secret-test-secret-test-secret-xx";
const SUB = "64b7f3c2a1d4e5f678901234";
const SID = "64b7f3c2a1d4e5f678901235";

function token(now = 1_700_000_000) {
  return signAdminAccessToken(
    { sub: SUB, sid: SID, role: "owner", mustChangePassword: true },
    now,
    SECRET,
  );
}

describe("admin JWT", () => {
  test("round-trips HS256 claims with issuer and audience", () => {
    const now = 1_700_000_000;
    const claims = verifyAdminAccessToken(token(now), now + 10, SECRET);
    expect(claims.sub).toBe(SUB);
    expect(claims.sid).toBe(SID);
    expect(claims.role).toBe("owner");
    expect(claims.mustChangePassword).toBe(true);
    expect(claims.exp - claims.iat).toBe(ADMIN_ACCESS_TTL_SECONDS);
  });

  test("rejects a tampered payload, a bad issuer, alg none, and an expired token", () => {
    const now = 1_700_000_000;
    const signed = token(now);
    const [header, payload, signature] = signed.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        iss: ADMIN_JWT_ISS,
        aud: ADMIN_JWT_AUD,
        sub: "aaaaaaaaaaaaaaaaaaaaaaaa",
        sid: SID,
        role: "owner",
        mcp: false,
        iat: now,
        exp: now + ADMIN_ACCESS_TTL_SECONDS,
      }),
    ).toString("base64url");
    expect(() => verifyAdminAccessToken(`${header}.${tamperedPayload}.${signature}`, now, SECRET)).toThrow(
      AdminTokenError,
    );

    const wrongIss = Buffer.from(
      JSON.stringify({
        iss: "other",
        aud: ADMIN_JWT_AUD,
        sub: SUB,
        sid: SID,
        role: "owner",
        mcp: false,
        iat: now,
        exp: now + 60,
      }),
    ).toString("base64url");
    const wrongSig = createHmac("sha256", SECRET).update(`${header}.${wrongIss}`).digest("base64url");
    expect(() => verifyAdminAccessToken(`${header}.${wrongIss}.${wrongSig}`, now, SECRET)).toThrow(
      AdminTokenError,
    );

    const noneHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    expect(() => verifyAdminAccessToken(`${noneHeader}.${payload}.`, now, SECRET)).toThrow(AdminTokenError);

    expect(() => verifyAdminAccessToken(signed, now + ADMIN_ACCESS_TTL_SECONDS, SECRET)).toThrow(AdminTokenError);
  });
});
