import { describe, it, expect, beforeEach } from "vitest";
import { SecurityShieldService } from "../server/services/SecurityShieldService";

describe("SecurityShieldService (Brute-Force & Fail2Ban) Unit Tests", () => {
  let shield: SecurityShieldService;

  beforeEach(() => {
    shield = SecurityShieldService.getInstance();
  });

  it("should record successful login without banning", () => {
    const testIp = "10.0.0.1";
    const result = shield.recordLoginAttempt(testIp, "admin", "success");
    expect(result.banned).toBe(false);
    expect(shield.isIpBanned(testIp).banned).toBe(false);
  });

  it("should auto-jail IP after 5 failed login attempts in 5 minutes", () => {
    const testIp = "192.168.100.50";
    
    // Unban if already present
    shield.unbanIp(testIp);

    for (let i = 1; i <= 4; i++) {
      const res = shield.recordLoginAttempt(testIp, "attacker", "failed", "curl/7.68.0", "Wrong password");
      expect(res.banned).toBe(false);
      expect(shield.isIpBanned(testIp).banned).toBe(false);
    }

    // 5th attempt triggers auto-jail
    const res5 = shield.recordLoginAttempt(testIp, "attacker", "failed", "curl/7.68.0", "Wrong password");
    expect(res5.banned).toBe(true);

    const jailCheck = shield.isIpBanned(testIp);
    expect(jailCheck.banned).toBe(true);
    expect(jailCheck.remainingMinutes).toBeGreaterThan(0);
  });

  it("should allow manual ban and unban of an IP", () => {
    const testIp = "203.0.113.88";
    
    shield.banIp(testIp, "Manual admin block", 15);
    expect(shield.isIpBanned(testIp).banned).toBe(true);

    const unbanResult = shield.unbanIp(testIp);
    expect(unbanResult).toBe(true);
    expect(shield.isIpBanned(testIp).banned).toBe(false);
  });

  it("should maintain login audit history", () => {
    const audit = shield.getLoginAuditHistory();
    expect(Array.isArray(audit)).toBe(true);
    expect(audit.length).toBeGreaterThan(0);
  });
});
