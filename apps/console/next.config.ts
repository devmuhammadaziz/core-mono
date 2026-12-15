import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const scriptSrc = ["'self'", "'unsafe-inline'", isProd ? "" : "'unsafe-eval'"].filter(Boolean).join(" ");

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
  transpilePackages: ["@core/shared-types"],
  devIndicators: false,
  // iconsax + recharts barrels otherwise explode the client graph on every console route.
  experimental: {
    optimizePackageImports: ["iconsax-react", "recharts", "date-fns"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      ...mediaImagePatterns(),
      { protocol: "https", hostname: "*.r2.dev" },
    ],
  },
  async headers() {
    const media = mediaOrigin();
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src ${scriptSrc}`,
              "style-src 'self' 'unsafe-inline'",
              `img-src 'self' data: blob:${media ? ` ${media}` : ""} https://*.r2.dev`,
              "font-src 'self' data:",
              "connect-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join("; "),
          },
          ...(isProd
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
