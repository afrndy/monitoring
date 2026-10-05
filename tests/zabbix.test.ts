import { describe, it, expect } from "vitest";
import { ZabbixService } from "../server/services/ZabbixService";

describe("ZabbixService", () => {
  it("should build a valid Zabbix passive check packet with ZBXD header and 8-byte length", () => {
    const key = "system.cpu.util";
    const packet = ZabbixService.buildItemPacket(key);

    // Header: 'ZBXD\x01' (5 bytes)
    expect(packet.subarray(0, 4).toString("utf8")).toBe("ZBXD");
    expect(packet[4]).toBe(0x01);

    // Length: 8 bytes LE
    const dataLen = packet.readUInt32LE(5);
    expect(dataLen).toBe(Buffer.byteLength(key, "utf8"));

    // Payload: key string
    const payload = packet.subarray(13).toString("utf8");
    expect(payload).toBe(key);
  });

  it("should parse standard Zabbix response correctly", () => {
    const payloadStr = "25.4";
    const payloadBuf = Buffer.from(payloadStr, "utf8");
    const headerBuf = Buffer.from("ZBXD\x01", "utf8");
    const lenBuf = Buffer.alloc(8);
    lenBuf.writeUInt32LE(payloadBuf.length, 0);

    const fullResponse = Buffer.concat([headerBuf, lenBuf, payloadBuf]);
    const parsed = ZabbixService.parseResponse(fullResponse);
    expect(parsed).toBe("25.4");
  });

  it("should return null on ZBX_NOTSUPPORTED response", () => {
    const notSupportedStr = "ZBX_NOTSUPPORTED\0Key not found";
    const payloadBuf = Buffer.from(notSupportedStr, "utf8");
    const headerBuf = Buffer.from("ZBXD\x01", "utf8");
    const lenBuf = Buffer.alloc(8);
    lenBuf.writeUInt32LE(payloadBuf.length, 0);

    const fullResponse = Buffer.concat([headerBuf, lenBuf, payloadBuf]);
    const parsed = ZabbixService.parseResponse(fullResponse);
    expect(parsed).toBeNull();
  });

  it("should handle empty or malformed buffers gracefully without throwing", () => {
    expect(ZabbixService.parseResponse(Buffer.alloc(0))).toBeNull();
    expect(ZabbixService.parseResponse(Buffer.from("invalid data"))).toBe("invalid data");
  });
});
