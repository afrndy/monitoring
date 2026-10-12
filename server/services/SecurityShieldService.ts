import fs from "fs";
import path from "path";
import { DatabaseService } from "./DatabaseService";

export interface LoginAuditRecord {
  id: string;
  ip: string;
  username: string;
  status: "success" | "failed" | "blocked";
  reason?: string;
  userAgent?: string;
  timestamp: string;
}

export interface BannedIpRecord {
  ip: string;
  bannedAt: string;
  expiresAt: string;
  reason: string;
  failedCount: number;
}

export class SecurityShieldService {
  private static instance: SecurityShieldService;
  private loginHistory: LoginAuditRecord[] = [];
  private bannedIps: Map<string, BannedIpRecord> = new Map();
  private failedAttempts: Map<string, { count: number; firstAttemptAt: number }> = new Map();

  constructor() {
    this.loadFromDb();
  }

  public static getInstance(): SecurityShieldService {
    if (!SecurityShieldService.instance) {
      SecurityShieldService.instance = new SecurityShieldService();
    }
    return SecurityShieldService.instance;
  }

  private loadFromDb(): void {
    try {
      const db = DatabaseService.getInstance().getData();
      if (Array.isArray(db.loginAuditHistory) && db.loginAuditHistory.length > 0) {
        this.loginHistory = [...db.loginAuditHistory];
        return;
      }
    } catch (_) {}

    try {
      const dataDir = path.join(process.cwd(), "data");
      const runtimeDbPath = path.join(dataDir, "runtime_db.json");
      const seedPath = path.join(process.cwd(), "db.json");
      const targetPath = fs.existsSync(runtimeDbPath) ? runtimeDbPath : seedPath;
      if (fs.existsSync(targetPath)) {
        const raw = fs.readFileSync(targetPath, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.loginAuditHistory) && parsed.loginAuditHistory.length > 0) {
          this.loginHistory = [...parsed.loginAuditHistory];
        }
      }
    } catch (_) {}
  }

  private saveToDb(): void {
    try {
      const dbService = DatabaseService.getInstance();
      const db = dbService.getData();
      db.loginAuditHistory = this.loginHistory.slice(0, 200);
      dbService.saveData(db);
    } catch (_) {}

    try {
      const dataDir = path.join(process.cwd(), "data");
      const runtimeDbPath = path.join(dataDir, "runtime_db.json");
      const seedPath = path.join(process.cwd(), "db.json");
      const targetPath = fs.existsSync(runtimeDbPath) ? runtimeDbPath : seedPath;
      if (fs.existsSync(targetPath)) {
        const raw = fs.readFileSync(targetPath, "utf8");
        const parsed = JSON.parse(raw);
        parsed.loginAuditHistory = this.loginHistory.slice(0, 200);
        fs.writeFileSync(targetPath, JSON.stringify(parsed, null, 2));
      }
    } catch (_) {}
  }

  public sanitizeIp(ip: string): string {
    let clean = (ip || "127.0.0.1").trim();
    if (clean === "::1" || clean === "1") return "127.0.0.1";
    if (clean.includes(":")) {
      const stripped = clean.replace(/^.*:/, "");
      clean = stripped === "1" || !stripped ? "127.0.0.1" : stripped;
    }
    return clean;
  }

  /**
   * Check if an IP is currently banned/jailed
   */
  public isIpBanned(ip: string): { banned: boolean; remainingMinutes: number; reason?: string } {
    const cleanIp = this.sanitizeIp(ip);
    const record = this.bannedIps.get(cleanIp);
    if (!record) return { banned: false, remainingMinutes: 0 };

    const now = Date.now();
    const expireTime = new Date(record.expiresAt).getTime();

    if (now >= expireTime) {
      this.bannedIps.delete(cleanIp);
      this.failedAttempts.delete(cleanIp);
      return { banned: false, remainingMinutes: 0 };
    }

    const remainingMinutes = Math.ceil((expireTime - now) / 60000);
    return { banned: true, remainingMinutes, reason: record.reason };
  }

  /**
   * Record a login attempt and trigger auto-jail if brute-force threshold exceeded
   */
  public recordLoginAttempt(
    ip: string,
    username: string,
    status: "success" | "failed",
    userAgent?: string,
    reason?: string
  ): { banned: boolean; record: LoginAuditRecord } {
    const cleanIp = this.sanitizeIp(ip);
    const now = Date.now();

    const auditItem: LoginAuditRecord = {
      id: `sec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      ip: cleanIp,
      username: username || "unknown",
      status,
      reason,
      userAgent: (userAgent || "").substring(0, 150),
      timestamp: new Date().toISOString()
    };

    // Store in circular buffer (max 200 records)
    this.loginHistory.unshift(auditItem);
    if (this.loginHistory.length > 200) {
      this.loginHistory.pop();
    }

    if (status === "success") {
      // Clear failed count on successful login
      this.failedAttempts.delete(cleanIp);
      this.saveToDb();
      return { banned: false, record: auditItem };
    }

    // Process failed attempt
    const attempt = this.failedAttempts.get(cleanIp) || { count: 0, firstAttemptAt: now };
    if (now - attempt.firstAttemptAt > 5 * 60 * 1000) {
      // Reset window if older than 5 minutes
      attempt.count = 1;
      attempt.firstAttemptAt = now;
    } else {
      attempt.count++;
    }
    this.failedAttempts.set(cleanIp, attempt);

    // Auto-Jail threshold: >= 5 failed attempts in 5 minutes
    if (attempt.count >= 5) {
      this.banIp(cleanIp, 30, `Terdeteksi ${attempt.count} kali kegagalan login berturut-turut (Brute-force Shield)`);
      auditItem.status = "blocked";
      this.saveToDb();
      return { banned: true, record: auditItem };
    }

    this.saveToDb();
    return { banned: false, record: auditItem };
  }

  /**
   * Manually or automatically ban an IP for a specific duration (minutes)
   */
  public banIp(ip: string, arg2?: number | string, arg3?: number | string): void {
    const cleanIp = this.sanitizeIp(ip);
    if (!cleanIp) return;

    let durationMinutes = 30;
    let reason = "Manual administrator ban";

    if (typeof arg2 === "number") {
      durationMinutes = arg2;
      if (typeof arg3 === "string") reason = arg3;
    } else if (typeof arg2 === "string") {
      reason = arg2;
      if (typeof arg3 === "number") durationMinutes = arg3;
    }

    const safeMinutes = Math.max(1, isNaN(durationMinutes) ? 30 : durationMinutes);
    const expiresAt = new Date(Date.now() + safeMinutes * 60 * 1000).toISOString();
    this.bannedIps.set(cleanIp, {
      ip: cleanIp,
      bannedAt: new Date().toISOString(),
      expiresAt,
      reason,
      failedCount: this.failedAttempts.get(cleanIp)?.count || 5
    });
  }

  /**
   * Unban / release an IP from jail
   */
  public unbanIp(ip: string): boolean {
    const cleanIp = this.sanitizeIp(ip);
    const exists = this.bannedIps.has(cleanIp);
    this.bannedIps.delete(cleanIp);
    this.failedAttempts.delete(cleanIp);
    return exists;
  }

  /**
   * Record general administrative security audit event (CRUD server, user, 2fa, exclusion, terminal, etc.)
   */
  public recordAuditEvent(
    action: string,
    username: string,
    ip: string,
    details?: string,
    status: "success" | "failed" | "blocked" = "success",
    userAgent?: string
  ): LoginAuditRecord {
    const cleanIp = this.sanitizeIp(ip);
    const auditItem: LoginAuditRecord = {
      id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      ip: cleanIp,
      username: username || "system",
      status,
      reason: `[${action.toUpperCase()}] ${details || ""}`.trim(),
      userAgent: (userAgent || "").substring(0, 150),
      timestamp: new Date().toISOString()
    };

    this.loginHistory.unshift(auditItem);
    if (this.loginHistory.length > 500) {
      this.loginHistory.pop();
    }
    this.saveToDb();
    return auditItem;
  }

  public getLoginAuditHistory(): LoginAuditRecord[] {
    return [...this.loginHistory];
  }

  public getBannedIps(): BannedIpRecord[] {
    const now = Date.now();
    const activeBans: BannedIpRecord[] = [];
    this.bannedIps.forEach((val, key) => {
      if (new Date(val.expiresAt).getTime() > now) {
        activeBans.push(val);
      } else {
        this.bannedIps.delete(key);
      }
    });
    return activeBans;
  }

  /**
   * Get all active bans and recent login attempts
   */
  public getSecuritySummary(): {
    bannedIps: BannedIpRecord[];
    recentAttempts: LoginAuditRecord[];
    stats: { totalAttempts: number; failedCount: number; blockedCount: number };
  } {
    // Clean expired bans
    const now = Date.now();
    const activeBans: BannedIpRecord[] = [];
    this.bannedIps.forEach((val, key) => {
      if (new Date(val.expiresAt).getTime() > now) {
        activeBans.push(val);
      } else {
        this.bannedIps.delete(key);
      }
    });

    const failedCount = this.loginHistory.filter((r) => r.status === "failed").length;
    const blockedCount = this.loginHistory.filter((r) => r.status === "blocked").length;

    return {
      bannedIps: activeBans,
      recentAttempts: this.loginHistory.slice(0, 50),
      stats: {
        totalAttempts: this.loginHistory.length,
        failedCount,
        blockedCount: activeBans.length
      }
    };
  }
}
