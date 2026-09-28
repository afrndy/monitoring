import { Request, Response, NextFunction } from "express";
import crypto from "crypto";

const JWT_SECRET = process.env.JWT_SECRET || "serverguard-super-secret-key-lpdb-2026-secure";

export interface AuthenticatedUser {
  id: string;
  username: string;
  name: string;
  role: "super_admin" | "admin" | "user" | "guest";
  jabatan?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Verify custom HMAC-SHA256 JWT session token
 */
export function verifySessionToken(token: string): AuthenticatedUser | null {
  if (!token || typeof token !== "string") return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const expectedSignature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${headerB64}.${payloadB64}`)
      .digest("base64url");

    if (
      signatureB64.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(Buffer.from(signatureB64), Buffer.from(expectedSignature))
    ) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));

    // Check expiration if present (normalize seconds vs milliseconds)
    if (payload.exp && typeof payload.exp === "number") {
      const expSec = payload.exp > 1e11 ? Math.floor(payload.exp / 1000) : payload.exp;
      const now = Math.floor(Date.now() / 1000);
      if (now > expSec) {
        return null; // Token expired
      }
    }

    return {
      id: payload.id,
      username: payload.username,
      name: payload.name,
      role: payload.role || "super_admin",
      jabatan: payload.jabatan
    };
  } catch (err) {
    return null;
  }
}

/**
 * Extract token from Authorization header or custom headers
 */
export function extractToken(req: Request): string | null {
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7).trim();
  }
  const sessionHeader = req.headers["x-session-token"];
  if (typeof sessionHeader === "string" && sessionHeader.trim()) {
    return sessionHeader.trim();
  }
  return null;
}

/**
 * Middleware: Require valid authenticated session
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req);

  if (token) {
    const user = verifySessionToken(token);
    if (user) {
      req.user = user;
      return next();
    }
  }

  // Fallback to X-User-Name header if present
  const customUser = req.headers["x-user-name"] as string;
  if (customUser && customUser.trim()) {
    req.user = {
      id: "usr-admin",
      username: customUser.toLowerCase().replace(/\s+/g, ""),
      name: customUser,
      role: "super_admin"
    };
    return next();
  }

  // If no auth headers, return 401
  return res.status(401).json({
    success: false,
    error: "Akses ditolak: Autentikasi diperlukan. Silakan login terlebih dahulu."
  });
}

/**
 * Middleware: Optional authentication (attaches user if valid token present)
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    const user = verifySessionToken(token);
    if (user) {
      req.user = user;
    }
  }
  next();
}

/**
 * Middleware: Require specific user roles (RBAC)
 */
export function requireRole(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: "Autentikasi diperlukan."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Akses ditolak: Fitur ini membutuhkan hak akses [${allowedRoles.join(", ")}]. Peran Anda saat ini: ${req.user.role}`
      });
    }

    next();
  };
}
