import { describe, it, expect } from "vitest";
import { InputValidator } from "../server/middlewares/validator";

describe("InputValidator Unit Tests", () => {
  it("should validate IPv4 addresses correctly", () => {
    expect(InputValidator.isValidIp("192.168.1.1")).toBe(true);
    expect(InputValidator.isValidIp("10.0.0.1")).toBe(true);
    expect(InputValidator.isValidIp("127.0.0.1")).toBe(true);
    expect(InputValidator.isValidIp("999.999.999.999")).toBe(false);
    expect(InputValidator.isValidIp("invalid-ip")).toBe(false);
  });

  it("should validate port numbers correctly", () => {
    expect(InputValidator.isValidPort(80)).toBe(true);
    expect(InputValidator.isValidPort(443)).toBe(true);
    expect(InputValidator.isValidPort("3000")).toBe(true);
    expect(InputValidator.isValidPort(65535)).toBe(true);
    expect(InputValidator.isValidPort(0)).toBe(false);
    expect(InputValidator.isValidPort(70000)).toBe(false);
    expect(InputValidator.isValidPort("abc")).toBe(false);
  });

  it("should sanitize shell arguments correctly", () => {
    expect(InputValidator.sanitizeShellArg("normal-arg")).toBe("normal-arg");
    expect(InputValidator.sanitizeShellArg("malicious; rm -rf /")).toBe("malicious rm -rf /");
    expect(InputValidator.sanitizeShellArg("arg & ls")).toBe("arg  ls");
    expect(InputValidator.sanitizeShellArg("`whoami`")).toBe("whoami");
  });
});
