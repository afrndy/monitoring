import { Express, Request, Response } from "express";
import crypto from "crypto";
import { DatabaseService } from "../services/DatabaseService";
import { authRateLimiter } from "../middlewares/rateLimiter";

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
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60
    };
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
    return `${header}.${body}.${signature}`;
  }

  public registerRoutes(app: Express): void {
    // Login route protected by authRateLimiter
    app.post("/api/auth/login", authRateLimiter, (req: Request, res: Response) => {
      const { username, password } = req.body || {};
      if (!username || !password) {
        return res.status(400).json({ success: false, error: "Username and password are required" });
      }

      const db = this.dbService.getData();
      const users = db.users || [];
      const user = users.find((u: any) => u.username && u.username.toLowerCase() === username.toLowerCase());

      if (!user) {
        return res.status(401).json({ success: false, error: "Username atau password salah" });
      }

      if (user.status === "inactive") {
        return res.status(403).json({ success: false, error: "Akun ini telah dinonaktifkan. Hubungi Administrator." });
      }

      const isValid = AuthController.verifyPassword(password, user.password);
      if (!isValid) {
        return res.status(401).json({ success: false, error: "Username atau password salah" });
      }

      // Update last active
      user.lastActive = new Date().toISOString();
      this.dbService.saveData(db);

      const token = AuthController.createSessionToken(user);
      const { password: _, ...userWithoutPassword } = user;

      return res.json({
        success: true,
        token,
        user: userWithoutPassword
      });
    });
  }
}
