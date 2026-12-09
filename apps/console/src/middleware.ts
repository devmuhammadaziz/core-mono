import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

function parseBasicAuth(value: string): { user: string; password: string } | null {
  const colon = value.indexOf(":");
  if (colon <= 0) {
    return null;
  }
  return {
    user: value.slice(0, colon),
    password: value.slice(colon + 1),
  };
}

function unauthorized(): NextResponse {
  return new NextResponse("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Jayla Console", charset="UTF-8"',
    },
  });
}

export function middleware(request: NextRequest) {
  const configured = process.env.CONSOLE_BASIC_AUTH;
  if (!configured) {
    return NextResponse.next();
  }

  const expected = parseBasicAuth(configured);
  if (!expected) {
    return unauthorized();
  }

  const header = request.headers.get("authorization");
  if (!header?.startsWith("Basic ")) {
    return unauthorized();
  }

  let decoded: string;
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return unauthorized();
  }

  const colon = decoded.indexOf(":");
  if (colon < 0) {
    return unauthorized();
  }

  const user = decoded.slice(0, colon);
  const password = decoded.slice(colon + 1);

  if (user === expected.user && password === expected.password) {
    return NextResponse.next();
  }

  return unauthorized();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};