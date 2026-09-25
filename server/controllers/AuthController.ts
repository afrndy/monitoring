import { Express, Request, Response } from "express";
import crypto from "crypto";
import { DatabaseService } from "../services/DatabaseService";
import { authRateLimiter } from "../middlewares/rateLimiter";
import { TotpService } from "../services/TotpService";
import { SecurityShieldService } from "../services/SecurityShieldService";

const JWT_SECRET = process.env.JWT_SECRET || "serverguard-super-secret-key-lpdb-2026-secure";

export class AuthController {
  constructor(private dbService: DatabaseService) {}

  public static hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const iterations = 10000;
    const hash = crypto.pbkdf2Sync(password, salt, iterations, 64, "sha512").toString("hex");
    return `pbkdf2$${iterations}$${salt}$${hash}`;
  }

  public static verifyPassword(password: string, storedHash: string): boolean {
    if (!storedHash || !password) return false;
    if (!storedHash.startsWith("pbkdf2$")) {
      return storedHash === password;
    }
    const parts = storedHash.split("$");
    if (parts.length !== 4) return false;
    const iterations = parseInt(parts[1], 10);
    const salt = parts[2];
    const originalHash = parts[3];
    const derivedHash = crypto.pbkdf2Sync(password, salt, iterations, 64, "sha512").toString("hex");
    try {
      return crypto.timingSafeEqual(Buffer.from(originalHash, "hex"), Buffer.from(derivedHash, "hex"));
    } catch {
      return false;
    }
  }

  public static createSessionToken(user: any): string {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const payload = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60 // 12 hours session token limit
    };
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
    return `${header}.${body}.${signature}`;
  }

  public registerRoutes(app: Express): void {
    // Login route protected by authRateLimiter, SecurityShield brute-force jail, and 2FA
    app.post("/api/auth/login", authRateLimiter, (req: Request, res: Response) => {
      const ip = (req.ip || (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1").replace(/^.*:/, "");
      const userAgent = (req.headers["user-agent"] as string) || "";
      const securityShield = SecurityShieldService.getInstance();

      // Check Fail2Ban IP Jail
      const jail = securityShield.isIpBanned(ip);
      if (jail.banned) {
        return res.status(403).json({
          success: false,
          error: `IP Anda (${ip}) diblokir sementara karena terlalu banyak percobaan login gagal (${jail.reason || "Brute-force"}). Silakan coba lagi dalam ${jail.remainingMinutes} menit.`
        });
      }

      const { username, password, twoFactorToken } = req.body || {};
      if (!username) {
        return res.status(400).json({ success: false, error: "Username wajib diisi" });
      }

      const db = this.dbService.getData();
      const users = db.users || [];
      const user = users.find((u: any) => u.username && u.username.toLowerCase() === username.toLowerCase().trim());

      if (!user) {
        securityShield.recordLoginAttempt(ip, username, "failed", userAgent, "User not found");
        return res.status(401).json({ success: false, error: "Username atau password salah" });
      }

      if (user.status === "inactive") {
        securityShield.recordLoginAttempt(ip, username, "failed", userAgent, "Account inactive");
        return res.status(403).json({ success: false, error: "Akun ini telah dinonaktifkan. Hubungi Administrator." });
      }

      // If user has a password configured, verify it
      if (user.password) {
        if (!password) {
          return res.status(400).json({ success: false, error: "Password wajib diisi" });
        }
        const isValid = AuthController.verifyPassword(password, user.password);
        if (!isValid) {
          const jailResult = securityShield.recordLoginAttempt(ip, username, "failed", userAgent, "Password salah");
          if (jailResult.banned) {
            return res.status(403).json({
              success: false,
              error: `Terlalu banyak percobaan login gagal! IP Anda (${ip}) telah diblokir selama 30 menit.`
            });
          }
          return res.status(401).json({ success: false, error: "Username atau password salah" });
        }
      }

      // Check 2FA Enforcement Policy
      const securityPolicy = db.securityPolicy || {};
      const isSuperAdminEnforced = Boolean(securityPolicy.enforce2faSuperAdmin && user.role === "super_admin");
      const isAllUsersEnforced = Boolean(securityPolicy.enforce2faAllUsers);
      const isUserEnforced = Boolean(user.twoFactorEnforced);
      const isEnforced = isSuperAdminEnforced || isAllUsersEnforced || isUserEnforced;

      // Check Two-Factor Authentication (2FA / Google Authenticator)
      if (user.twoFactorEnabled && user.twoFactorSecret) {
        if (!twoFactorToken) {
          // Instruct client to prompt for 2FA OTP
          return res.json({
            success: true,
            require2fa: true,
            message: "Verifikasi Two-Factor Authentication (2FA) diperlukan."
          });
        }

        const isOtpValid = TotpService.getInstance().verifyToken(twoFactorToken, user.twoFactorSecret);
        if (!isOtpValid) {
          securityShield.recordLoginAttempt(ip, username, "failed", userAgent, "Invalid 2FA OTP");
          return res.status(401).json({
            success: false,
            error: "Kode OTP 2FA salah atau telah kedaluwarsa. Silakan masukkan 6 digit angka dari aplikasi Google Authenticator."
          });
        }
      }

      // Login Successful: record audit and clear failures
      securityShield.recordLoginAttempt(ip, username, "success", userAgent);

      // Update last active
      user.lastActive = new Date().toISOString();
      this.dbService.saveData(db);

      const token = AuthController.createSessionToken(user);
      const { password: _, twoFactorSecret: __, ...userWithoutPassword } = user;

      // If 2FA is not enabled but is enforced, notify client to prompt mandatory setup
      const require2faSetup = isEnforced && (!user.twoFactorEnabled || !user.twoFactorSecret);

      return res.json({
        success: true,
        require2faSetup,
        token,
        user: userWithoutPassword
      });
    });
  }
}
