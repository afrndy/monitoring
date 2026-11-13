import net from "net";

export interface ZabbixMetricsResult {
  isOnline: boolean;
  latency: number;
  message: string;
  version?: string;
  cpu?: number;
  ram?: number;
  disk?: number;
  ramTotalMb?: number;
  ramUsedMb?: number;
  diskTotalGb?: number;
  diskUsedGb?: number;
  uptime?: string;
  networkTxMbps?: number;
  networkRxMbps?: number;
}

export class ZabbixService {
  /**
   * Builds a Zabbix passive check request buffer.
   * Format: 'ZBXD\x01' + 8-byte uint64LE payload length + payload key
   */
  static buildItemPacket(key: string): Buffer {
    const payload = Buffer.from(key, "utf8");
    const header = Buffer.from("ZBXD\x01", "utf8"); // 5 bytes
    const lenBuf = Buffer.alloc(8);
    lenBuf.writeUInt32LE(payload.length, 0);
    lenBuf.writeUInt32LE(0, 4);
    return Buffer.concat([header, lenBuf, payload]);
  }

  /**
   * Decodes a Zabbix agent response buffer.
   */
  static parseResponse(buf: Buffer): string | null {
    if (!buf || buf.length === 0) return null;
    if (buf.length >= 13 && buf.subarray(0, 4).toString("utf8") === "ZBXD" && buf[4] === 0x01) {
      const dataLen = buf.readUInt32LE(5);
      const payload = buf.subarray(13, 13 + dataLen).toString("utf8").trim();
      if (payload.startsWith("ZBX_NOTSUPPORTED")) {
        return null;
      }
      return payload;
    }
    // Fallback: try raw string if agent replied with plain text
    const raw = buf.toString("utf8").trim();
    return raw.length > 0 ? raw : null;
  }

  /**
   * Sends a single item key request to a Zabbix Agent passive check over TCP.
   */
  static queryItem(
    host: string,
    port: number = 10050,
    key: string,
    timeoutMs: number = 2000
  ): Promise<{ success: boolean; value?: string; latency: number; error?: string }> {
    return new Promise((resolve) => {
      const cleanHost = (host || "").split(":")[0].trim();
      if (!cleanHost) {
        return resolve({ success: false, latency: -1, error: "Invalid host / IP address" });
      }

      const startTime = Date.now();
      let isResolved = false;
      const packet = this.buildItemPacket(key);
      const chunks: Buffer[] = [];

      const socket = new net.Socket();
      socket.setTimeout(timeoutMs);

      const cleanup = () => {
        try {
          socket.removeAllListeners();
          socket.destroy();
        } catch (_) {}
      };

      const finish = (res: { success: boolean; value?: string; latency: number; error?: string }) => {
        if (!isResolved) {
          isResolved = true;
          cleanup();
          resolve(res);
        }
      };

      socket.on("connect", () => {
        try {
          socket.write(packet);
        } catch (e: any) {
          finish({ success: false, latency: Date.now() - startTime, error: e.message });
        }
      });

      socket.on("data", (data) => {
        chunks.push(data);
      });

      socket.on("end", () => {
        const fullBuf = Buffer.concat(chunks);
        const parsed = ZabbixService.parseResponse(fullBuf);
        const latency = Math.max(1, Date.now() - startTime);
        if (parsed !== null) {
          finish({ success: true, value: parsed, latency });
        } else {
          finish({ success: false, latency, error: "Empty or unsupported item key response" });
        }
      });

      socket.on("timeout", () => {
        finish({ success: false, latency: -1, error: `Connection timed out after ${timeoutMs}ms` });
      });

      socket.on("error", (err) => {
        finish({ success: false, latency: -1, error: err.message });
      });

      try {
        socket.connect(port, cleanHost);
      } catch (e: any) {
        finish({ success: false, latency: -1, error: e.message });
      }
    });
  }

  /**
   * Complete probe and telemetry retrieval for a Zabbix Agent node.
   */
  static async probeAndFetchMetrics(
    host: string,
    port: number = 10050,
    timeoutMs: number = 2500
  ): Promise<ZabbixMetricsResult> {
    const cleanHost = (host || "").split(":")[0].trim();
    if (!cleanHost) {
      return { isOnline: false, latency: -1, message: "Invalid host" };
    }

    // 1. Check basic connectivity via agent.ping or TCP handshake
    const pingRes = await this.queryItem(cleanHost, port, "agent.ping", Math.min(1500, timeoutMs));
    let isOnline = false;
    let latency = pingRes.latency;

    if (pingRes.success && (pingRes.value === "1" || pingRes.value === "1\n")) {
      isOnline = true;
    } else {
      // Test TCP port connect directly as fallback
      const portLatency = await new Promise<number>((resolve) => {
        const start = Date.now();
        const sock = net.createConnection({ host: cleanHost, port, timeout: timeoutMs }, () => {
          const lat = Date.now() - start;
          sock.destroy();
          resolve(lat);
        });
        sock.on("error", () => {
          sock.destroy();
          resolve(-1);
        });
        sock.on("timeout", () => {
          sock.destroy();
          resolve(-1);
        });
      });

      if (portLatency >= 0) {
        isOnline = true;
        latency = portLatency;
      }
    }

    if (!isOnline) {
      return {
        isOnline: false,
        latency: -1,
        message: `Zabbix agent unreachable on ${cleanHost}:${port}`
      };
    }

    const result: ZabbixMetricsResult = {
      isOnline: true,
      latency: Math.max(1, latency),
      message: `Zabbix agent online on ${cleanHost}:${port}`
    };

    // 2. Fetch live metrics from passive agent item keys in parallel
    const [verRes, cpuRes, memTotalRes, memAvailRes, diskTotalRes, diskUsedRes, diskRes, uptimeRes] = await Promise.all([
      this.queryItem(cleanHost, port, "agent.version", 1200),
      this.queryItem(cleanHost, port, "system.cpu.util", 1200),
      this.queryItem(cleanHost, port, "vm.memory.size[total]", 1200),
      this.queryItem(cleanHost, port, "vm.memory.size[available]", 1200),
      this.queryItem(cleanHost, port, "vfs.fs.size[/,total]", 1200),
      this.queryItem(cleanHost, port, "vfs.fs.size[/,used]", 1200),
      this.queryItem(cleanHost, port, "vfs.fs.size[/,pused]", 1200),
      this.queryItem(cleanHost, port, "system.uptime", 1200)
    ]);

    if (verRes.success && verRes.value) {
      result.version = verRes.value.trim();
    }

    if (cpuRes.success && cpuRes.value) {
      const parsedCpu = parseFloat(cpuRes.value);
      if (!isNaN(parsedCpu)) {
        result.cpu = Math.round(Math.min(100, Math.max(0, parsedCpu)) * 10) / 10;
      }
    }

    if (memTotalRes.success && memTotalRes.value && memAvailRes.success && memAvailRes.value) {
      const totalBytes = parseFloat(memTotalRes.value);
      const availBytes = parseFloat(memAvailRes.value);
      if (!isNaN(totalBytes) && totalBytes > 0 && !isNaN(availBytes)) {
        const usedBytes = Math.max(0, totalBytes - availBytes);
        result.ramTotalMb = Math.round(totalBytes / (1024 * 1024));
        result.ramUsedMb = Math.round(usedBytes / (1024 * 1024));
        result.ram = Math.round((usedBytes / totalBytes) * 100);
      }
    }

    if (diskTotalRes.success && diskTotalRes.value) {
      const totalBytes = parseFloat(diskTotalRes.value);
      if (!isNaN(totalBytes) && totalBytes > 0) {
        result.diskTotalGb = Math.round((totalBytes / (1024 * 1024 * 1024)) * 10) / 10;
      }
    }
    if (diskUsedRes.success && diskUsedRes.value) {
      const usedBytes = parseFloat(diskUsedRes.value);
      if (!isNaN(usedBytes) && usedBytes >= 0) {
        result.diskUsedGb = Math.round((usedBytes / (1024 * 1024 * 1024)) * 10) / 10;
      }
    }

    if (diskRes.success && diskRes.value) {
      const parsedDisk = parseFloat(diskRes.value);
      if (!isNaN(parsedDisk)) {
        result.disk = Math.round(Math.min(100, Math.max(0, parsedDisk)));
      }
    }

    if (uptimeRes.success && uptimeRes.value) {
      const sec = parseInt(uptimeRes.value, 10);
      if (!isNaN(sec)) {
        const days = Math.floor(sec / 86400);
        const hours = Math.floor((sec % 86400) / 3600);
        const mins = Math.floor((sec % 3600) / 60);
        result.uptime = `${days}d ${hours}h ${mins}m`;
      }
    }

    return result;
  }
}
