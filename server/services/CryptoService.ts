import crypto from "crypto";

const MASTER_KEY = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || "serverguard-super-secret-key-lpdb-2026-secure";

export class CryptoService {
  private static getKey(): Buffer {
    return crypto.createHash("sha256").update(MASTER_KEY).digest();
  }

  /**
   * Encrypt plaintext string using AES-256-GCM
   */
  public static encrypt(text: string): string {
    if (!text || typeof text !== "string") return text;
    // Do not double-encrypt
    if (text.startsWith("enc:v1:")) return text;
    try {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv("aes-256-gcm", this.getKey(), iv);
      let encrypted = cipher.update(text, "utf8", "hex");
      encrypted += cipher.final("hex");
      const tag = cipher.getAuthTag().toString("hex");
      return `enc:v1:${iv.toString("hex")}:${tag}:${encrypted}`;
    } catch {
      return text;
    }
  }

  /**
   * Decrypt AES-256-GCM encrypted string, returns original text if unencrypted
   */
  public static decrypt(encryptedText: string): string {
    if (!encryptedText || typeof encryptedText !== "string") return encryptedText;
    if (!encryptedText.startsWith("enc:v1:")) return encryptedText;
    try {
      const parts = encryptedText.split(":");
      if (parts.length !== 5) return encryptedText;
      const iv = Buffer.from(parts[2], "hex");
      const tag = Buffer.from(parts[3], "hex");
      const encrypted = parts[4];
      const decipher = crypto.createDecipheriv("aes-256-gcm", this.getKey(), iv);
      decipher.setAuthTag(tag);
      let decrypted = decipher.update(encrypted, "hex", "utf8");
      decrypted += decipher.final("utf8");
      return decrypted;
    } catch {
      return encryptedText;
    }
  }
}
