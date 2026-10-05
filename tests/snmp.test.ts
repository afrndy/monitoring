import { describe, it, expect } from "vitest";
import { SnmpService } from "../server/services/SnmpService";

describe("SnmpService Unit Tests", () => {
  it("should generate a valid ASN.1 BER SNMP v2c GetRequest packet", () => {
    const packet = SnmpService.buildGetRequest("public", "v2c", 0x12345678);
    expect(Buffer.isBuffer(packet)).toBe(true);
    // Outer sequence tag 0x30
    expect(packet[0]).toBe(0x30);
    // Check community string 'public' contained in packet
    expect(packet.toString("utf8")).toContain("public");
  });

  it("should generate a valid ASN.1 BER SNMP v1 GetRequest packet", () => {
    const packet = SnmpService.buildGetRequest("custom-community", "v1", 0x9999);
    expect(Buffer.isBuffer(packet)).toBe(true);
    expect(packet[0]).toBe(0x30);
    expect(packet.toString("utf8")).toContain("custom-community");
    // Version INTEGER tag: packet[2] is 0x02, packet[3] is 0x01, packet[4] is value (0x00 for v1)
    expect(packet[2]).toBe(0x02);
    expect(packet[3]).toBe(0x01);
    expect(packet[4]).toBe(0x00);
  });

  it("should return isOnline: false when probing non-existent SNMP host / port without timeout hanging", async () => {
    // 192.0.2.1 is TEST-NET-1 (RFC 5737), which drops packets safely
    const result = await SnmpService.probe("192.0.2.1", 161, "public", "v2c", 200);
    expect(result.isOnline).toBe(false);
    expect(result.latency).toBe(-1);
    expect(result.message).toContain("did not respond");
  });

  it("should handle invalid host inputs gracefully", async () => {
    const result = await SnmpService.probe("", 161, "public", "v2c", 100);
    expect(result.isOnline).toBe(false);
    expect(result.message).toContain("Invalid host");
  });
});
