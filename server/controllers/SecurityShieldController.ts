import { Request, Response } from "express";
import { TotpService } from "../services/TotpService";
import { SecurityShieldService } from "../services/SecurityShieldService";
import { ReportDigestService } from "../services/ReportDigestService";
import { AppUser } from "../../src/types";

export class SecurityShieldController {
  private getDb: () => any;
  private saveDb: (data: any) => void;
  private totpService: TotpService;
  private securityShield: SecurityShieldService;
  private reportDigestService: ReportDigestService;

  constructor(getDb: () => any, saveDb: (data: any) => void) {
    this.getDb = getDb;
    this.saveDb = saveDb;
    this.totpService = TotpService.getInstance();
    this.securityShield = SecurityShieldService.getInstance();
    this.reportDigestService = ReportDigestService.getInstance();
  }

  /**
   * POST /api/auth/2fa/generate
   */
  public generate2faSecret = (req: Request, res: Response) => {
    try {
      const { userId } = req.body;
      const db = this.getDb();
      const user = (db.users || []).find((u: AppUser) => u.id === userId);

      if (!user) {
        return res.status(404).json({ success: false, error: "User not found" });
      }

      const secret = this.totpService.generateSecret();
      const otpAuthUrl = this.totpService.getOtpAuthUrl(
        user.username || user.name || "user",
        "ServerGuard",
        secret
      );

      return res.json({
        success: true,
        secret,
        otpAuthUrl,
        otpauthUrl: otpAuthUrl
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/auth/2fa/verify
   * Verify first OTP code to permanently activate 2FA for user
   */
  public verifyAndEnable2fa = (req: Request, res: Response) => {
    try {
      const { userId, secret, token } = req.body;
      if (!userId || !secret || !token) {
        return res.status(400).json({ success: false, error: "userId, secret, and 6-digit token are required" });
      }

      const isValid = this.totpService.verifyToken(token, secret);
      if (!isValid) {
        return res.status(400).json({ success: false, error: "Kode verifikasi 6-digit salah atau telah kadaluarsa." });
      }

      const db = this.getDb();
      const user = (db.users || []).find((u: AppUser) => u.id === userId);
      if (!user) {
        return res.status(404).json({ success: false, error: "User not found" });
      }

      user.twoFactorEnabled = true;
      user.twoFactorSecret = secret;
      this.saveDb(db);

      return res.json({
        success: true,
        message: "Two-Factor Authentication (2FA) berhasil diaktifkan!"
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/auth/2fa/disable
   */
  public disable2fa = (req: Request, res: Response) => {
    try {
      const { userId } = req.body;
      const db = this.getDb();
      const user = (db.users || []).find((u: AppUser) => u.id === userId);

      if (!user) {
        return res.status(404).json({ success: false, error: "User not found" });
      }

      user.twoFactorEnabled = false;
      user.twoFactorSecret = undefined;
      this.saveDb(db);

      return res.json({
        success: true,
        message: "Two-Factor Authentication (2FA) dinonaktifkan."
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/security/reset-2fa
   * Reset / disable 2FA for a user account (Super Admin only)
   */
  public resetUser2fa = (req: Request, res: Response) => {
    try {
      const { targetUserId, operatorUsername } = req.body || {};
      if (!targetUserId) {
        return res.status(400).json({ success: false, error: "targetUserId is required" });
      }

      const db = this.getDb();
      const user = (db.users || []).find((u: AppUser) => u.id === targetUserId);

      if (!user) {
        return res.status(404).json({ success: false, error: "User not found" });
      }

      user.twoFactorEnabled = false;
      user.twoFactorSecret = undefined;
      this.saveDb(db);

      const ip = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      this.securityShield.recordLoginAttempt(
        ip,
        user.username,
        "success",
        req.headers["user-agent"] || "ServerGuard Web App",
        `2FA Reset by Super Admin (${operatorUsername || "SuperAdmin"})`
      );

      return res.json({
        success: true,
        message: `2FA untuk akun ${user.username} berhasil di-reset.`
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * GET /api/security/policy
   */
  public getSecurityPolicy = (req: Request, res: Response) => {
    try {
      const db = this.getDb();
      const policy = db.securityPolicy || {
        enforce2faSuperAdmin: false,
        enforce2faAllUsers: false
      };
      return res.json({ success: true, policy });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/security/policy
   */
  public updateSecurityPolicy = (req: Request, res: Response) => {
    try {
      const { enforce2faSuperAdmin, enforce2faAllUsers } = req.body || {};
      const db = this.getDb();
      db.securityPolicy = {
        ...(db.securityPolicy || {}),
        enforce2faSuperAdmin: Boolean(enforce2faSuperAdmin),
        enforce2faAllUsers: Boolean(enforce2faAllUsers)
      };
      this.saveDb(db);

      return res.json({
        success: true,
        policy: db.securityPolicy,
        message: "Kebijakan keamanan 2FA berhasil disimpan."
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * GET /api/security/login-audit
   */
  public getSecurityAudit = (req: Request, res: Response) => {
    try {
      if (this.securityShield.getLoginAuditHistory().length === 0 && (req as any).user) {
        const currentUser = (req as any).user;
        const ip = (req.ip || (req.headers["x-forwarded-for"] as string) || "127.0.0.1").replace(/^.*:/, "");
        this.securityShield.recordLoginAttempt(ip, currentUser.username || "admin", "success", req.headers["user-agent"] as string, "Current active admin session");
      }
      const summary = this.securityShield.getSecuritySummary();
      const auditLogs = this.securityShield.getLoginAuditHistory();
      return res.json({ 
        success: true, 
        auditLogs,
        recentAttempts: summary.recentAttempts,
        bannedIps: summary.bannedIps,
        stats: summary.stats
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/security/unban-ip
   */
  public unbanIp = (req: Request, res: Response) => {
    try {
      const { ip } = req.body;
      if (!ip) return res.status(400).json({ success: false, error: "IP address is required" });

      const released = this.securityShield.unbanIp(ip);
      return res.json({ success: true, released, message: `IP ${ip} berhasil dilepaskan dari blokir.` });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/security/ban-ip
   */
  public banIp = (req: Request, res: Response) => {
    try {
      const { ip, durationMinutes, reason } = req.body;
      if (!ip) return res.status(400).json({ success: false, error: "IP address is required" });

      this.securityShield.banIp(ip, durationMinutes || 60, reason || "Manual admin ban");
      return res.json({ success: true, message: `IP ${ip} berhasil diblokir.` });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/reports/send-digest
   */
  public sendReportDigest = async (req: Request, res: Response) => {
    try {
      const { periodType, email } = req.body || {};
      const db = this.getDb();
      const servers = db.servers || [];
      const downtimes = db.downtimeHistories || [];

      const result = await this.reportDigestService.generateAndSendDigest(servers, downtimes, periodType || "on_demand", email);
      return res.json({ success: true, message: "Ringkasan laporan SLA berhasil dikirim!", ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };
}
