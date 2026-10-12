import { describe, it, expect } from "vitest";
import { getClientIp, cleanIp } from "../server/utils/ipHelper";

describe("IP Helper Utilities", () => {
  it("should clean IPv6-mapped IPv4 addresses", () => {
    expect(cleanIp("::ffff:192.168.1.100")).toBe("192.168.1.100");
    expect(cleanIp("::ffff:172.18.0.1")).toBe("172.18.0.1");
  });

  it("should convert IPv6 localhost to 127.0.0.1", () => {
    expect(cleanIp("::1")).toBe("127.0.0.1");
  });

  it("should strip port number from IPv4 addresses", () => {
    expect(cleanIp("192.168.1.50:54321")).toBe("192.168.1.50");
  });

  it("should prioritize CF-Connecting-IP when available", () => {
    const mockReq = {
      headers: {
        "cf-connecting-ip": "203.0.113.195",
        "x-real-ip": "198.51.100.1",
        "x-forwarded-for": "198.51.100.1, 10.0.0.1"
      },
      ip: "172.18.0.1",
      socket: { remoteAddress: "172.18.0.1" }
    };
    expect(getClientIp(mockReq)).toBe("203.0.113.195");
  });

  it("should prioritize original client in X-Forwarded-For over intermediate proxy in X-Real-IP", () => {
    // Scenario: Client (192.168.0.53) -> Gateway (172.20.20.2) -> Nginx (sets X-Real-IP: 172.20.20.2, X-Forwarded-For: 192.168.0.53, 172.20.20.2)
    const mockReq = {
      headers: {
        "x-real-ip": "172.20.20.2",
        "x-forwarded-for": "192.168.0.53, 172.20.20.2"
      },
      ip: "172.18.0.1",
      socket: { remoteAddress: "172.18.0.1" }
    };
    expect(getClientIp(mockReq)).toBe("192.168.0.53");
  });

  it("should fallback to X-Real-IP when X-Forwarded-For is absent", () => {
    const mockReq = {
      headers: {
        "x-real-ip": "10.10.20.30"
      },
      ip: "172.18.0.1",
      socket: { remoteAddress: "172.18.0.1" }
    };
    expect(getClientIp(mockReq)).toBe("10.10.20.30");
  });

  it("should fallback to req.ip and socket when no proxy headers exist", () => {
    const mockReq = {
      headers: {},
      ip: "192.168.1.99",
      socket: { remoteAddress: "192.168.1.99" }
    };
    expect(getClientIp(mockReq)).toBe("192.168.1.99");
  });

  it("should return 127.0.0.1 when req is empty", () => {
    expect(getClientIp(null)).toBe("127.0.0.1");
  });
});
