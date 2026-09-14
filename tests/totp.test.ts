import { describe, it, expect } from "vitest";
import { TotpService } from "../server/services/TotpService";

describe("TotpService (RFC 6238 Google Authenticator) Unit Tests", () => {
  const totp = TotpService.getInstance();

  it("should generate a valid 32-character Base32 secret", () => {
    const secret = totp.generateSecret();
    expect(secret).toBeDefined();
    expect(secret.length).toBe(32);
    expect(/^[A-Z2-7]+$/.test(secret)).toBe(true);
  });

  it("should generate a 6-digit numeric token", () => {
    const secret = totp.generateSecret();
    const token = totp.generateToken(secret);
    expect(token).toBeDefined();
    expect(token.length).toBe(6);
    expect(/^\d{6}$/.test(token)).toBe(true);
  });

  it("should verify valid token successfully", () => {
    const secret = totp.generateSecret();
    const now = Date.now();
    const token = totp.generateToken(secret, now);

    const isValid = totp.verifyToken(token, secret, 1, now);
    expect(isValid).toBe(true);
  });

  it("should verify token with +-30s window tolerance", () => {
    const secret = totp.generateSecret();
    const now = Date.now();
    
    // Token generated 25 seconds ago (within current or previous 30s window)
    const tokenPast = totp.generateToken(secret, now - 25000);
    expect(totp.verifyToken(tokenPast, secret, 1, now)).toBe(true);

    // Token generated 25 seconds in future (within next 30s window)
    const tokenFuture = totp.generateToken(secret, now + 25000);
    expect(totp.verifyToken(tokenFuture, secret, 1, now)).toBe(true);
  });

  it("should reject incorrect or malformed token", () => {
    const secret = totp.generateSecret();
    expect(totp.verifyToken("000000", secret)).toBe(false);
    expect(totp.verifyToken("abc", secret)).toBe(false);
    expect(totp.verifyToken("", secret)).toBe(false);
  });

  it("should generate valid otpauth URI for QR codes", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const uri = totp.generateOtpauthUri("admin", secret, "ServerGuard Enterprise");
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain("secret=" + secret);
    expect(uri).toContain("issuer=ServerGuard");
  });
});
