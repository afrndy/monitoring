import { describe, it, expect } from "vitest";
import { AnomalyDetectionService } from "../server/services/AnomalyDetectionService";
import { Server } from "../src/types";

describe("AnomalyDetectionService", () => {
  const anomalyService = AnomalyDetectionService.getInstance();

  it("should detect memory leak when RAM steadily increases across cycles", () => {
    const mockServer: Server = {
      id: "srv-leak-1",
      name: "Node App Cluster",
      ip: "192.168.1.50",
      group: "Application",
      monitoringType: "ping",
      status: "online",
      latency: 5,
      cpu: 15,
      ram: 85,
      disk: 40,
      sla: 99.9,
      lastChecked: new Date().toISOString(),
      metricsHistory: [
        { timestamp: "2026-09-14T01:00:00Z", cpu: 15, ram: 52, disk: 40 },
        { timestamp: "2026-09-14T02:00:00Z", cpu: 14, ram: 60, disk: 40 },
        { timestamp: "2026-09-14T03:00:00Z", cpu: 18, ram: 68, disk: 40 },
        { timestamp: "2026-09-14T04:00:00Z", cpu: 16, ram: 77, disk: 40 },
        { timestamp: "2026-09-14T05:00:00Z", cpu: 15, ram: 85, disk: 40 }
      ],
      details: {}
    };

    const anomalies = anomalyService.analyzeServer(mockServer);
    expect(anomalies.length).toBeGreaterThan(0);
    const memLeak = anomalies.find(a => a.type === "memory_leak");
    expect(memLeak).toBeDefined();
    expect(memLeak?.severity).toBe("high");
  });

  it("should detect persistent high CPU spike anomaly", () => {
    const mockServer: Server = {
      id: "srv-cpu-1",
      name: "Worker Node 02",
      ip: "192.168.1.51",
      group: "Workers",
      monitoringType: "ping",
      status: "online",
      latency: 5,
      cpu: 96,
      ram: 45,
      disk: 30,
      sla: 99.9,
      lastChecked: new Date().toISOString(),
      metricsHistory: [
        { timestamp: "2026-09-14T01:00:00Z", cpu: 92, ram: 45, disk: 30 },
        { timestamp: "2026-09-14T02:00:00Z", cpu: 95, ram: 45, disk: 30 },
        { timestamp: "2026-09-14T03:00:00Z", cpu: 96, ram: 45, disk: 30 }
      ],
      details: {}
    };

    const anomalies = anomalyService.analyzeServer(mockServer);
    const cpuSpike = anomalies.find(a => a.type === "cpu_spike");
    expect(cpuSpike).toBeDefined();
    expect(cpuSpike?.severity).toBe("critical");
  });

  it("should not flag anomalies on stable healthy server", () => {
    const healthyServer: Server = {
      id: "srv-healthy-1",
      name: "Gateway Node",
      ip: "192.168.1.1",
      group: "Gateway",
      monitoringType: "ping",
      status: "online",
      latency: 2,
      cpu: 10,
      ram: 30,
      disk: 25,
      sla: 100,
      lastChecked: new Date().toISOString(),
      metricsHistory: [
        { timestamp: "2026-09-14T01:00:00Z", cpu: 10, ram: 30, disk: 25 },
        { timestamp: "2026-09-14T02:00:00Z", cpu: 12, ram: 28, disk: 25 },
        { timestamp: "2026-09-14T03:00:00Z", cpu: 9, ram: 29, disk: 25 }
      ],
      details: {}
    };

    const anomalies = anomalyService.analyzeServer(healthyServer);
    expect(anomalies.length).toBe(0);
  });
});
