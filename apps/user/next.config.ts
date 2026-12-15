import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function apiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:8000";
  }
}

function apiImagePattern() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000");
    return {
      protocol: url.protocol.replace(":", "") as "http" | "https",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname: "/**",
    };
  } catch {
    return { protocol: "http" as const, hostname: "localhost", port: "8000", pathname: "/**" };
  }
}

function mediaImagePatterns() {
  const raw = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim();
  if (!raw) return [] as Array<{ protocol: "http" | "https"; hostname: string; port?: string; pathname: string }>;
  try {
    const url = new URL(raw);
    return [
      {
        protocol: url.protocol.replace(":", "") as "http" | "https",
        hostname: url.hostname,
        ...(url.port ? { port: url.port } : {}),
        pathname: "/**",
      },
    ];
  } catch {
    return [];
  }
}

function mediaOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim();
  if (!raw) return "";
  try {
    return new URL(raw).origin;
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  transpilePackages: ["@core/shared-types", "@core/listing-flow"],
  // Keep the Next.js "N" badge off CTAs / drawers in local UI review
  devIndicators: false,
  // iconsax-react ships ~2000 icon modules via a barrel — without this, every route
  // pulls a huge graph (multi-second compiles and fat client JS).
  experimental: {
    optimizePackageImports: ["iconsax-react"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      apiImagePattern(),
      ...mediaImagePatterns(),
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "**.googleusercontent.com" },
      { protocol: "https", hostname: "*.r2.dev" },
    ],
  },
  async headers() {
    const media = mediaOrigin();
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              `img-src 'self' data: blob: ${apiOrigin()}${media ? ` ${media}` : ""} https://*.r2.dev`,
              "font-src 'self' data:",
              `connect-src 'self' ${apiOrigin()}`,
              "frame-src https://www.openstreetmap.org",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
