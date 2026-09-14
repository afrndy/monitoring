import { describe, it, expect } from "vitest";
import { PrometheusExporterService } from "../server/services/PrometheusExporterService";

describe("PrometheusExporterService (OpenMetrics) Unit Tests", () => {
  it("should generate valid Prometheus / OpenMetrics metric format with server metrics", () => {
    const mockDb = {
      servers: [
        {
          id: "srv-1",
          name: "App Gateway",
          ip: "192.168.1.10",
          group: "Production",
          status: "online",
          operatingSystem: "Linux",
          latency: 24,
          isInactive: false,
          sla: { uptimePercentage: 99.95, month: "2026-09" },
        },
        {
          id: "srv-2",
          name: "Database Master",
          ip: "192.168.1.20",
          group: "Database",
          status: "offline",
          latency: 0,
          isInactive: false,
          sla: { uptimePercentage: 98.5, month: "2026-09" },
        },
      ],
      httpMonitors: [
        {
          id: "probe-1",
          name: "API Gateway Health",
          url: "https://api.example.com/health",
          method: "GET",
          status: "up",
          lastStatusCode: 200,
          lastResponseTimeMs: 45,
          lastDnsTimeMs: 10,
          lastTlsTimeMs: 15,
          lastTtfbMs: 20,
          uptimePercent: 99.9,
          isPaused: false,
        },
      ],
    };

    const exporter = new PrometheusExporterService(() => mockDb);
    const metricsOutput = exporter.generateMetrics();

    // Verify OpenMetrics text format characteristics
    expect(typeof metricsOutput).toBe("string");
    expect(metricsOutput).toContain("# HELP serverguard_server_status");
    expect(metricsOutput).toContain("# TYPE serverguard_server_status gauge");
    expect(metricsOutput).toContain('serverguard_server_status{id="srv-1",name="App Gateway",ip="192.168.1.10",group="Production",type=""} 1');
    expect(metricsOutput).toContain('serverguard_server_status{id="srv-2",name="Database Master",ip="192.168.1.20",group="Database",type=""} 0');

    // Verify SLA percentage
    expect(metricsOutput).toContain("# HELP serverguard_server_sla_percent");
    expect(metricsOutput).toContain('serverguard_server_sla_percent{id="srv-1",name="App Gateway"} 99.95');

    // Verify Synthetic HTTP probe metrics
    expect(metricsOutput).toContain("# HELP serverguard_synthetic_http_up");
    expect(metricsOutput).toContain('serverguard_synthetic_http_up{id="probe-1",name="API Gateway Health",url="https://api.example.com/health",method="GET"} 1');
    expect(metricsOutput).toContain('serverguard_synthetic_http_response_time_ms{id="probe-1",name="API Gateway Health"} 45');
    expect(metricsOutput).toContain('serverguard_synthetic_http_dns_time_ms{id="probe-1",name="API Gateway Health"} 10');
    expect(metricsOutput).toContain('serverguard_synthetic_http_tls_time_ms{id="probe-1",name="API Gateway Health"} 15');
    expect(metricsOutput).toContain('serverguard_synthetic_http_ttfb_ms{id="probe-1",name="API Gateway Health"} 20');

    // Verify Jailed IPs metric
    expect(metricsOutput).toContain("# HELP serverguard_security_jailed_ips");
    expect(metricsOutput).toContain("# TYPE serverguard_security_jailed_ips gauge");
  });

  it("should handle empty or null database gracefully", () => {
    const exporter = new PrometheusExporterService(() => ({}));
    const metricsOutput = exporter.generateMetrics();

    expect(typeof metricsOutput).toBe("string");
    expect(metricsOutput).toContain("# HELP serverguard_server_status");
    expect(metricsOutput).toContain("serverguard_security_jailed_ips");
  });
});
