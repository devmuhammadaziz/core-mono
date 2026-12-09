export type RequestMeta = {
  ip?: string;
  userAgent?: string;
};

type RequestIpServer = {
  requestIP?: (request: Request) => { address?: string } | null;
};

export function requestMeta(request: Request, server: unknown): RequestMeta {
  let ip: string | undefined;
  if (server && typeof server === "object" && "requestIP" in server) {
    const address = (server as RequestIpServer).requestIP?.(request)?.address;
    if (address) {
      ip = address.slice(0, 64);
    }
  }
  const userAgentHeader = request.headers.get("user-agent");
  const userAgent = userAgentHeader ? userAgentHeader.slice(0, 256) : undefined;
  return { ip, userAgent };
}
