import { Server, AnomalyReport } from "../../src/types";

export class AnomalyDetectionService {
  private static instance: AnomalyDetectionService;

  public static getInstance(): AnomalyDetectionService {
    if (!AnomalyDetectionService.instance) {
      AnomalyDetectionService.instance = new AnomalyDetectionService();
    }
    return AnomalyDetectionService.instance;
  }

  /**
   * Run heuristic anomaly analysis across all registered active servers
   */
  public analyzeAllServers(servers: Server[]): Map<string, AnomalyReport[]> {
    const results = new Map<string, AnomalyReport[]>();
    for (const server of servers) {
      if (server.isInactive) continue;
      const anomalies = this.analyzeServer(server);
      if (anomalies.length > 0) {
        results.set(server.id, anomalies);
      }
    }
    return results;
  }

  /**
   * Analyze an individual server for performance anomalies & memory leak trends
   */
  public analyzeServer(server: Server): AnomalyReport[] {
    const anomalies: AnomalyReport[] = [];
    const history = server.metricsHistory || [];
    const now = new Date().toISOString();

    // 1. Memory Leak Heuristic Analysis
    if (history.length >= 4) {
      const recentHistory = history.slice(-8);
      const ramValues = recentHistory.map((h) => h.ram).filter((v) => typeof v === "number" && !isNaN(v));

      if (ramValues.length >= 4) {
        let monotonicIncreases = 0;
        let totalDelta = ramValues[ramValues.length - 1] - ramValues[0];

        for (let i = 1; i < ramValues.length; i++) {
          if (ramValues[i] >= ramValues[i - 1]) {
            monotonicIncreases++;
          }
        }

        const increaseRatio = monotonicIncreases / (ramValues.length - 1);
        const latestRam = ramValues[ramValues.length - 1];

        // If RAM is steadily rising without release and total increase >= 8% or latest RAM > 80%
        if (increaseRatio >= 0.75 && totalDelta >= 8 && latestRam >= 50) {
          anomalies.push({
            serverId: server.id,
            serverName: server.name,
            type: "memory_leak",
            severity: latestRam > 88 ? "critical" : latestRam > 75 ? "high" : "medium",
            title: `Indikasi Memory Leak (${latestRam.toFixed(1)}% RAM)`,
            description: `Penggunaan RAM meningkat konsisten sebesar +${totalDelta.toFixed(1)}% dalam ${ramValues.length} siklus observasi tanpa adanya pelepasan memory (garbage collection).`,
            recommendation: "Periksa proses aplikasi/worker yang menahan cache, restart service secara terjadwal, atau telusuri profiling heap memory.",
            detectedAt: now,
            metrics: {
              currentVal: latestRam,
              baselineVal: ramValues[0],
              confidenceScore: Math.round(increaseRatio * 100)
            }
          });
        }
      }
    }

    // 2. CPU Sustained Spike Analysis
    if (history.length >= 3) {
      const recentCpu = history.slice(-4).map((h) => h.cpu).filter((v) => typeof v === "number" && !isNaN(v));
      if (recentCpu.length >= 3) {
        const isSustainedHigh = recentCpu.every((val) => val >= 85);
        const avgCpu = recentCpu.reduce((a, b) => a + b, 0) / recentCpu.length;

        if (isSustainedHigh) {
          anomalies.push({
            serverId: server.id,
            serverName: server.name,
            type: "cpu_spike",
            severity: avgCpu >= 90 ? "critical" : "high",
            title: `Beban CPU Tinggi Persisten (${avgCpu.toFixed(1)}%)`,

            description: `Beban prosesor terus berada di atas ambang 85% selama beberapa siklus pemantauan beruntun.`,
            recommendation: "Identifikasi proses dengan konsumsi CPU tertinggi via Web Terminal/SSH, dan periksa antrean worker atau infinite loop.",
            detectedAt: now,
            metrics: {
              currentVal: avgCpu,
              baselineVal: 85,
              confidenceScore: 95
            }
          });
        }
      }
    }

    // 3. Disk Space Critical & Growth Projection
    const diskUsage = server.disk;
    if (typeof diskUsage === "number" && !isNaN(diskUsage)) {
      if (diskUsage >= 90) {
        anomalies.push({
          serverId: server.id,
          serverName: server.name,
          type: "disk_growth",
          severity: diskUsage >= 95 ? "critical" : "high",
          title: `Kapasitas Disk Kritis (${diskUsage.toFixed(1)}%)`,
          description: `Penyimpanan tersisa kurang dari ${ (100 - diskUsage).toFixed(1) }%. Berisiko menyebabkan kegagalan database atau crash OS.`,
          recommendation: "Bersihkan log lawas (/var/log), temporary files (/tmp), atau lakukan rotasi backup database.",
          detectedAt: now,
          metrics: {
            currentVal: diskUsage,
            projectedDaysToFull: diskUsage >= 98 ? 1 : 3
          }
        });
      }
    }

    // 4. Flapping State Detection (Frequent Up/Down oscilation)
    if (server.ping_history && Array.isArray(server.ping_history) && server.ping_history.length >= 6) {
      const pingSlice = server.ping_history.slice(-8);
      let stateChanges = 0;
      for (let i = 1; i < pingSlice.length; i++) {
        if (pingSlice[i] !== pingSlice[i - 1]) {
          stateChanges++;
        }
      }

      if (stateChanges >= 4) {
        anomalies.push({
          serverId: server.id,
          serverName: server.name,
          type: "flapping",
          severity: "medium",
          title: "Status Server Flapping (Tidak Stabil)",
          description: `Server terdeteksi berganti status online/offline sebanyak ${stateChanges} kali dalam interval singkat.`,
          recommendation: "Periksa kestabilan koneksi jaringan, konfigurasi timeout ICMP/HTTP, atau load balancer health check interval.",
          detectedAt: now,
          metrics: {
            confidenceScore: Math.min(100, stateChanges * 20)
          }
        });
      }
    }

    return anomalies;
  }
}
