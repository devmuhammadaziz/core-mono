import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO = "https://www.googleapis.com/oauth2/v3/userinfo";

function requireGoogleConfig(): { clientId: string; clientSecret: string; redirectUri: string } {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new ApiError(503, "GOOGLE_NOT_CONFIGURED", "Google sign-in is not configured");
  }
  return {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI,
  };
}

export function buildGoogleAuthorizeUrl(input: {
  state: string;
  codeChallenge: string;
}): string {
  const { clientId, redirectUri } = requireGoogleConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    code_challenge: input.codeChallenge,
    code_challenge_method: "S256",
    access_type: "online",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH}?${params.toString()}`;
}

export async function exchangeGoogleCode(input: {
  code: string;
  codeVerifier: string;
}): Promise<{
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  emailVerified: boolean;
}> {
  const { clientId, clientSecret, redirectUri } = requireGoogleConfig();
  const body = new URLSearchParams({
    code: input.code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    code_verifier: input.codeVerifier,
  });

  const tokenRes = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!tokenRes.ok) {
    throw new ApiError(401, "GOOGLE_TOKEN_FAILED", "Google authorization failed");
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new ApiError(401, "GOOGLE_TOKEN_FAILED", "Google authorization failed");
  }

  const profileRes = await fetch(GOOGLE_USERINFO, {
    headers: { authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!profileRes.ok) {
    throw new ApiError(401, "GOOGLE_PROFILE_FAILED", "Could not load Google profile");
  }
  const profile = (await profileRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
    given_name?: string;
    picture?: string;
  };

  const emailVerified = profile.email_verified === true || profile.email_verified === "true";
  if (!emailVerified) {
    throw new ApiError(401, "GOOGLE_EMAIL_UNVERIFIED", "Google email is not verified");
  }
  const sub = typeof profile.sub === "string" ? profile.sub : "";
  const email = typeof profile.email === "string" ? profile.email : "";
  if (!sub || !email) {
    throw new ApiError(401, "GOOGLE_TOKEN_INVALID", "Invalid Google profile");
  }
  const name =
    (typeof profile.name === "string" && profile.name) ||
    (typeof profile.given_name === "string" && profile.given_name) ||
    email.split("@")[0] ||
    "User";
  const avatarUrl = typeof profile.picture === "string" ? profile.picture : undefined;

  return {
    googleId: sub,
    email,
    name,
    ...(avatarUrl ? { avatarUrl } : {}),
    emailVerified: true,
  };
}
