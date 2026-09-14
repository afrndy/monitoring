import crypto from "crypto";

export class TotpService {
  private static instance: TotpService;

  public static getInstance(): TotpService {
    if (!TotpService.instance) {
      TotpService.instance = new TotpService();
    }
    return TotpService.instance;
  }

  // Base32 character set (RFC 4648)
  private static BASE32_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

  /**
   * Generates a random Base32 secret key (160-bit / 20 bytes = 32 Base32 chars)
   */
  public generateSecret(length = 20): string {
    const randomBytes = crypto.randomBytes(length);
    let base32 = "";
    let bits = 0;
    let value = 0;

    for (let i = 0; i < randomBytes.length; i++) {
      value = (value << 8) | randomBytes[i];
      bits += 8;
      while (bits >= 5) {
        base32 += TotpService.BASE32_CHARS[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      base32 += TotpService.BASE32_CHARS[(value << (5 - bits)) & 31];
    }
    return base32;
  }

  /**
   * Decodes a Base32 string to Buffer
   */
  public decodeBase32(input: string): Buffer {
    const cleanInput = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
    let bits = 0;
    let value = 0;
    const output: number[] = [];

    for (let i = 0; i < cleanInput.length; i++) {
      const idx = TotpService.BASE32_CHARS.indexOf(cleanInput[i]);
      if (idx === -1) continue;
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        output.push((value >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return Buffer.from(output);
  }

  /**
   * Generates a 6-digit TOTP token for the given secret at a specific timestamp
   */
  public generateToken(secret: string, timestampMs = Date.now(), stepSeconds = 30): string {
    const key = this.decodeBase32(secret);
    const counter = Math.floor(timestampMs / 1000 / stepSeconds);

    const buffer = Buffer.alloc(8);
    buffer.writeBigInt64BE(BigInt(counter));

    const hmac = crypto.createHmac("sha1", key);
    hmac.update(buffer);
    const digest = hmac.digest();

    const offset = digest[digest.length - 1] & 0xf;
    const code =
      ((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff);

    const token = (code % 1000000).toString().padStart(6, "0");
    return token;
  }

  /**
   * Validates a user-provided 6-digit token against the secret with a window tolerance
   */
  public verifyToken(token: string, secret: string, window = 1, timestampMs = Date.now(), stepSeconds = 30): boolean {
    if (!token || !secret) return false;
    const cleanToken = token.trim();
    if (cleanToken.length !== 6 || !/^\d{6}$/.test(cleanToken)) return false;

    for (let i = -window; i <= window; i++) {
      const checkTime = timestampMs + i * stepSeconds * 1000;
      const expected = this.generateToken(secret, checkTime, stepSeconds);
      if (crypto.timingSafeEqual(Buffer.from(cleanToken), Buffer.from(expected))) {
        return true;
      }
    }
    return false;
  }

  /**
   * Generates standard otpauth URL for QR Code scanner apps (Google Authenticator, Authy, etc.)
   */
  public getOtpAuthUrl(accountName: string, issuer: string, secret: string): string {
    const encodedIssuer = encodeURIComponent(issuer);
    const encodedAccount = encodeURIComponent(accountName);
    return `otpauth://totp/${encodedIssuer}:${encodedAccount}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
  }

  public generateOtpauthUri(accountName: string, secret: string, issuer = "ServerGuard"): string {
    return this.getOtpAuthUrl(accountName, issuer, secret);
  }
}
