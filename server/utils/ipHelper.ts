import { Request } from "express";

/**
 * Normalizes an IP string:
 * - Strips IPv6 mapped IPv4 prefix (e.g. ::ffff:192.168.1.1 -> 192.168.1.1)
 * - Converts IPv6 localhost ::1 to 127.0.0.1
 * - Strips port suffix if present on IPv4 (e.g. 192.168.1.1:54321 -> 192.168.1.1)
 */
export function cleanIp(rawIp?: string | null): string {
  if (!rawIp) return "127.0.0.1";
  let ip = String(rawIp).trim();

  // Strip IPv6 mapped IPv4 (e.g. ::ffff:192.168.1.1)
  if (ip.startsWith("::ffff:")) {
    ip = ip.substring(7);
  }

  // Handle IPv6 localhost
  if (ip === "::1") {
    return "127.0.0.1";
  }

  // Handle IPv4 with port (e.g. 192.168.1.1:54321)
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }

  return ip || "127.0.0.1";
}

/**
 * Extracts the real client IP address from an Express request.
 * Prioritizes proxy headers forwarded by Nginx, Cloudflare, or Docker reverse proxies.
 * Note: X-Forwarded-For is prioritized over X-Real-IP because intermediate reverse proxies
 * (e.g. Gateway/Load Balancer -> Host Nginx -> Docker) overwrite X-Real-IP with the intermediate proxy's IP,
 * while preserving the original client IP as the first element in X-Forwarded-For.
 */
export function getClientIp(req: Request | any): string {
  if (!req) return "127.0.0.1";

  // 1. Cloudflare Connecting IP header
  const cfIp = req.headers?.["cf-connecting-ip"];
  if (typeof cfIp === "string" && cfIp.trim()) {
    return cleanIp(cfIp);
  }

  // 2. Standard X-Forwarded-For header (original client is the first comma-separated address)
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const firstIp = forwarded.split(",")[0].trim();
    if (firstIp) {
      return cleanIp(firstIp);
    }
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    const firstIp = String(forwarded[0]).split(",")[0].trim();
    if (firstIp) {
      return cleanIp(firstIp);
    }
  }

  // 3. Nginx X-Real-IP header (fallback if X-Forwarded-For is not present)
  const realIp = req.headers?.["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return cleanIp(realIp);
  }

  // 4. Express req.ip (when app.set("trust proxy", true) is enabled)
  if (req.ip && typeof req.ip === "string" && req.ip.trim()) {
    const candidate = cleanIp(req.ip);
    if (candidate) return candidate;
  }

  // 5. Direct TCP socket connection
  const socketIp = req.socket?.remoteAddress;
  if (typeof socketIp === "string" && socketIp.trim()) {
    return cleanIp(socketIp);
  }

  return "127.0.0.1";
}
