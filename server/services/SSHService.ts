import { Client as SshClient, ConnectConfig } from "ssh2";

export interface TestSshParams {
  ip: string;
  port?: string | number;
  username?: string;
  password?: string;
}

export interface LiveMetricsResult {
  success: boolean;
  cpu?: number;
  ram?: number;
  disk?: number;
  ramTotalMb?: number;
  ramUsedMb?: number;
  diskTotalGb?: number;
  diskUsedGb?: number;
  loadAverage?: string;
  uptime?: string;
  error?: string;
}

import { CryptoService } from "./CryptoService";

const SSH_ALGORITHMS: ConnectConfig["algorithms"] = {
  serverHostKey: [
    "ssh-rsa",
    "ssh-dss",
    "ecdsa-sha2-nistp256",
    "ecdsa-sha2-nistp384",
    "ecdsa-sha2-nistp521",
    "rsa-sha2-256",
    "rsa-sha2-512",
    "ssh-ed25519"
  ]
};

export class SSHService {
  public async testConnection(params: TestSshParams): Promise<{ success: boolean; message?: string; error?: string }> {
    return new Promise((resolve) => {
      const { ip, port, username, password } = params;
      if (!ip) return resolve({ success: false, error: "IP address is required" });

      const cleanIp = ip.split(":")[0].trim();
      const sshPort = parseInt(String(port || "22"), 10);
      const plainPassword = CryptoService.decrypt(password || "");

      try {
        const conn = new SshClient();
        let responded = false;

        const connTimeout = setTimeout(() => {
          if (!responded) {
            responded = true;
            try { conn.end(); } catch (e) { }
            return resolve({ success: false, error: `Connection timeout (7s) to ${cleanIp}:${sshPort}` });
          }
        }, 7500);

        conn.on("ready", () => {
          if (!responded) {
            responded = true;
            clearTimeout(connTimeout);
            try { conn.end(); } catch (e) { }
            return resolve({ success: true, message: `Koneksi & Autentikasi SSH Berhasil ke ${cleanIp}:${sshPort}` });
          }
        }).on("error", (err: any) => {
          if (!responded) {
            responded = true;
            clearTimeout(connTimeout);
            return resolve({ success: false, error: err.message || "Gagal melakukan koneksi SSH" });
          }
        }).connect({
          host: cleanIp,
          port: sshPort,
          username: username || "root",
          password: plainPassword,
          readyTimeout: 6500,
          algorithms: SSH_ALGORITHMS
        });
      } catch (err: any) {
        return resolve({ success: false, error: err.message || "Gagal menguji SSH" });
      }
    });
  }

  public async collectLiveMetrics(params: TestSshParams): Promise<LiveMetricsResult> {
    return new Promise((resolve) => {
      const { ip, port, username, password } = params;
      if (!ip) return resolve({ success: false, error: "IP required" });

      const cleanIp = ip.split(":")[0].trim();
      const sshPort = parseInt(String(port || "22"), 10);
      const plainPassword = CryptoService.decrypt(password || "");

      try {
        const conn = new SshClient();
        let responded = false;

        const timer = setTimeout(() => {
          if (!responded) {
            responded = true;
            try { conn.end(); } catch (_) { }
            return resolve({ success: false, error: "SSH metrics collection timeout (6s)" });
          }
        }, 6500);

        conn.on("ready", () => {
          // Robust, multi-distro POSIX metrics extraction command
          const cmd = `sh -c '
            CPU=$(top -bn1 2>/dev/null | grep -i "Cpu(s)" | sed "s/.*, *\\([0-9.]*\\)%* id.*/\\1/" | awk "{print 100 - \\$1}" || echo "0")
            MEM=$(free -m 2>/dev/null | awk "/Mem:/ { total=\\$2; avail=(\\$7 ? \\$7 : (\\$4+\\$6)); used=total-avail; if (used < 0) used=\\$3; pct=(total>0 ? (used/total)*100 : 0); printf \\"%d %d %.2f\\", total, used, pct }" || echo "0 0 0")
            DISK=$(df -P -h / 2>/dev/null | awk "NR==2 {print \\$2, \\$3, \\$5}" | tr -d "%" || echo "0 0 0")
            LOAD=$(uptime 2>/dev/null | awk -F "load average:" "{print \\$2}" | xargs || echo "N/A")
            UPTIME=$(uptime -p 2>/dev/null || uptime 2>/dev/null | awk -F "up " "{print \\$2}" | awk -F "," "{print \\$1}" || echo "Up")
            echo "STAT:CPU=$CPU|MEM=$MEM|DISK=$DISK|LOAD=$LOAD|UPTIME=$UPTIME"
          '`;

          conn.exec(cmd, (err: any, stream: any) => {
            if (err) {
              clearTimeout(timer);
              if (!responded) {
                responded = true;
                try { conn.end(); } catch (_) { }
                return resolve({ success: false, error: err.message });
              }
              return;
            }

            let stdout = "";
            stream.on("data", (data: Buffer) => {
              stdout += data.toString("utf-8");
            });

            stream.on("close", () => {
              clearTimeout(timer);
              if (!responded) {
                responded = true;
                try { conn.end(); } catch (_) { }
                const result = this.parseMetricsOutput(stdout);
                return resolve(result);
              }
            });
          });
        }).on("error", (err: any) => {
          clearTimeout(timer);
          if (!responded) {
            responded = true;
            return resolve({ success: false, error: err.message });
          }
        }).connect({
          host: cleanIp,
          port: sshPort,
          username: username || "root",
          password: plainPassword,
          readyTimeout: 6000,
          algorithms: SSH_ALGORITHMS
        });
      } catch (err: any) {
        return resolve({ success: false, error: err.message });
      }
    });
  }

  private parseMetricsOutput(stdout: string): LiveMetricsResult {
    const line = stdout.split("\n").find(l => l.startsWith("STAT:"));
    if (!line) {
      return { success: false, error: "Invalid metrics signature output from remote host" };
    }

    try {
      const parts = line.replace("STAT:", "").trim().split("|");
      const data: Record<string, string> = {};
      for (const p of parts) {
        const [k, ...rest] = p.split("=");
        data[k] = rest.join("=");
      }

      // CPU
      const cpu = Math.min(100, Math.max(0, parseFloat(data["CPU"] || "0") || 0));

      // MEM: totalMb usedMb percent
      const memTokens = (data["MEM"] || "0 0 0").trim().split(/\s+/);
      const ramTotalMb = parseInt(memTokens[0], 10) || 0;
      const ramUsedMb = parseInt(memTokens[1], 10) || 0;
      const ramPercent = parseFloat(memTokens[2]) || (ramTotalMb > 0 ? (ramUsedMb / ramTotalMb) * 100 : 0);

      // DISK: total used percent
      const diskTokens = (data["DISK"] || "0 0 0").trim().split(/\s+/);
      const diskTotalStr = diskTokens[0] || "0G";
      const diskUsedStr = diskTokens[1] || "0G";
      const diskPercent = parseFloat(diskTokens[2]) || 0;

      const parseGb = (val: string) => {
        const clean = val.trim();
        const num = parseFloat(clean) || 0;
        const upper = clean.toUpperCase();
        if (upper.endsWith("T") || upper.endsWith("TB") || upper.endsWith("TI")) return num * 1024;
        if (upper.endsWith("G") || upper.endsWith("GB") || upper.endsWith("GI")) return num;
        if (upper.endsWith("M") || upper.endsWith("MB") || upper.endsWith("MI")) return num / 1024;
        if (upper.endsWith("K") || upper.endsWith("KB") || upper.endsWith("KI")) return num / (1024 * 1024);
        return num;
      };

      return {
        success: true,
        cpu: Math.round(cpu * 10) / 10,
        ram: Math.round(ramPercent * 10) / 10,
        disk: Math.round(diskPercent * 10) / 10,
        ramTotalMb,
        ramUsedMb,
        diskTotalGb: Math.round(parseGb(diskTotalStr) * 10) / 10,
        diskUsedGb: Math.round(parseGb(diskUsedStr) * 10) / 10,
        loadAverage: data["LOAD"] || "-",
        uptime: data["UPTIME"] || "-"
      };
    } catch (e: any) {
      return { success: false, error: `Failed to parse metrics: ${e.message}` };
    }
  }
}
