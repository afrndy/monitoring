import { Server, HttpMonitorTarget } from "../../src/types";
import { SecurityShieldService } from "./SecurityShieldService";

export class PrometheusExporterService {
  private static instance: PrometheusExporterService;
  private getDb: () => any;

  constructor(getDb?: () => any) {
    this.getDb = getDb || (() => ({}));
  }

  public static getInstance(getDb?: () => any): PrometheusExporterService {
    if (!PrometheusExporterService.instance && getDb) {
      PrometheusExporterService.instance = new PrometheusExporterService(getDb);
    }
    return PrometheusExporterService.instance;
  }

  private escapeLabel(val: string | number | undefined): string {
    if (val === undefined || val === null) return "";
    return String(val)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n");
  }

  /**
   * Generates Prometheus / OpenMetrics compliant plain-text payload
   */
  public generateMetrics(): string {
    const db = this.getDb();
    const servers: Server[] = db.servers || [];
    const httpMonitors: HttpMonitorTarget[] = db.httpMonitors || [];
    const securityShield = SecurityShieldService.getInstance();
    const lines: string[] = [];

    // Header comment
    lines.push("# ServerGuard Enterprise Monitoring - Prometheus Metrics Exporter");
    lines.push(`# Generated At: ${new Date().toISOString()}`);
    lines.push("");

    // 1. Server Status Metric (Gauge)
    lines.push("# HELP serverguard_server_status Current operational status of monitored node (1=online, 0.5=warning, 0=offline)");
    lines.push("# TYPE serverguard_server_status gauge");
    servers.forEach((s) => {
      const statusVal = s.status === "online" ? 1 : s.status === "warning" ? 0.5 : 0;
      const cleanIp = (s.ip || "").split(":")[0];
      lines.push(
        `serverguard_server_status{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}",ip="${this.escapeLabel(cleanIp)}",group="${this.escapeLabel(s.group || "Default")}",type="${this.escapeLabel(s.monitoringType)}"} ${statusVal}`
      );
    });
    lines.push("");

    // 2. Server Latency Metric (Gauge)
    lines.push("# HELP serverguard_server_latency_ms Current roundtrip ping/agent latency in milliseconds");
    lines.push("# TYPE serverguard_server_latency_ms gauge");
    servers.forEach((s) => {
      const lat = s.latency !== undefined ? s.latency : 0;
      lines.push(
        `serverguard_server_latency_ms{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}"} ${lat}`
      );
    });
    lines.push("");

    // 3. Server SLA Availability (Gauge)
    lines.push("# HELP serverguard_server_sla_percent Calculated uptime SLA percentage for server node");
    lines.push("# TYPE serverguard_server_sla_percent gauge");
    servers.forEach((s) => {
      let sla = 100;
      if (typeof s.sla === "number") {
        sla = s.sla;
      } else if (s.sla && typeof s.sla === "object" && typeof (s.sla as any).uptimePercentage === "number") {
        sla = (s.sla as any).uptimePercentage;
      }
      lines.push(
        `serverguard_server_sla_percent{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}"} ${sla}`
      );
    });
    lines.push("");

    // 4. Hardware Telemetry: NTI Enviromux Sensors
    const ntiServers = servers.filter((s) => s.monitoringType === "nti" || (s.name && s.name.toLowerCase().includes("nti")));
    if (ntiServers.length > 0) {
      lines.push("# HELP serverguard_nti_temperature_celsius NTI Enviromux sensor ambient temperature in Celsius");
      lines.push("# TYPE serverguard_nti_temperature_celsius gauge");
      ntiServers.forEach((s) => {
        const temp = s.temperature !== undefined ? s.temperature : (s.details?.temp || 0);
        lines.push(`serverguard_nti_temperature_celsius{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}"} ${temp}`);
      });
      lines.push("");

      lines.push("# HELP serverguard_nti_humidity_percent NTI Enviromux sensor relative humidity percentage");
      lines.push("# TYPE serverguard_nti_humidity_percent gauge");
      ntiServers.forEach((s) => {
        const hum = s.humidity !== undefined ? s.humidity : (s.details?.humidity || 0);
        lines.push(`serverguard_nti_humidity_percent{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}"} ${hum}`);
      });
      lines.push("");
    }

    // 5. Hardware Telemetry: APC UPS Power Grid
    const upsServers = servers.filter((s) => s.monitoringType === "ups" || (s.name && s.name.toLowerCase().includes("ups")));
    if (upsServers.length > 0) {
      lines.push("# HELP serverguard_ups_battery_percent APC UPS battery charge level percentage");
      lines.push("# TYPE serverguard_ups_battery_percent gauge");
      upsServers.forEach((s) => {
        const batt = s.upsBattery !== undefined ? s.upsBattery : (s.details?.battery || 100);
        lines.push(`serverguard_ups_battery_percent{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}"} ${batt}`);
      });
      lines.push("");

      lines.push("# HELP serverguard_ups_load_percent APC UPS load output level percentage");
      lines.push("# TYPE serverguard_ups_load_percent gauge");
      upsServers.forEach((s) => {
        const load = s.upsLoad !== undefined ? s.upsLoad : (s.details?.load || 0);
        lines.push(`serverguard_ups_load_percent{id="${this.escapeLabel(s.id)}",name="${this.escapeLabel(s.name)}"} ${load}`);
      });
      lines.push("");
    }

    // 6. Synthetic HTTP Endpoint Monitors
    if (httpMonitors.length > 0) {
      lines.push("# HELP serverguard_synthetic_http_up Status of synthetic HTTP endpoint probe (1=up, 0.5=degraded, 0=down)");
      lines.push("# TYPE serverguard_synthetic_http_up gauge");
      httpMonitors.forEach((m) => {
        const val = m.status === "up" ? 1 : m.status === "degraded" ? 0.5 : 0;
        lines.push(
          `serverguard_synthetic_http_up{id="${this.escapeLabel(m.id)}",name="${this.escapeLabel(m.name)}",url="${this.escapeLabel(m.url)}",method="${this.escapeLabel(m.method)}"} ${val}`
        );
      });
      lines.push("");

      lines.push("# HELP serverguard_synthetic_http_response_time_ms Total response time of synthetic probe in ms");
      lines.push("# TYPE serverguard_synthetic_http_response_time_ms gauge");
      httpMonitors.forEach((m) => {
        const respTime = m.lastResponseTimeMs !== undefined ? m.lastResponseTimeMs : (m.responseTimeMs || 0);
        lines.push(
          `serverguard_synthetic_http_response_time_ms{id="${this.escapeLabel(m.id)}",name="${this.escapeLabel(m.name)}"} ${respTime}`
        );
      });
      lines.push("");

      lines.push("# HELP serverguard_synthetic_http_dns_time_ms DNS resolution time of synthetic probe in ms");
      lines.push("# TYPE serverguard_synthetic_http_dns_time_ms gauge");
      httpMonitors.forEach((m) => {
        const dnsTime = m.lastDnsTimeMs || 0;
        lines.push(
          `serverguard_synthetic_http_dns_time_ms{id="${this.escapeLabel(m.id)}",name="${this.escapeLabel(m.name)}"} ${dnsTime}`
        );
      });
      lines.push("");

      lines.push("# HELP serverguard_synthetic_http_tls_time_ms TLS handshake time of synthetic probe in ms");
      lines.push("# TYPE serverguard_synthetic_http_tls_time_ms gauge");
      httpMonitors.forEach((m) => {
        const tlsTime = m.lastTlsTimeMs || 0;
        lines.push(
          `serverguard_synthetic_http_tls_time_ms{id="${this.escapeLabel(m.id)}",name="${this.escapeLabel(m.name)}"} ${tlsTime}`
        );
      });
      lines.push("");

      lines.push("# HELP serverguard_synthetic_http_ttfb_ms Time to first byte (TTFB) of synthetic probe in ms");
      lines.push("# TYPE serverguard_synthetic_http_ttfb_ms gauge");
      httpMonitors.forEach((m) => {
        const ttfb = m.lastTtfbMs || 0;
        lines.push(
          `serverguard_synthetic_http_ttfb_ms{id="${this.escapeLabel(m.id)}",name="${this.escapeLabel(m.name)}"} ${ttfb}`
        );
      });
      lines.push("");
    }

    // 7. Security Shield & Fail2Ban Metrics
    const bannedIps = securityShield.getBannedIps();
    const auditSummary = securityShield.getSecuritySummary();

    lines.push("# HELP serverguard_security_jailed_ips Total currently jailed IP addresses by Fail2Ban shield");
    lines.push("# TYPE serverguard_security_jailed_ips gauge");
    lines.push(`serverguard_security_jailed_ips ${bannedIps.length}`);
    lines.push("");

    lines.push("# HELP serverguard_security_login_attempts_total Total recorded login attempts by status");
    lines.push("# TYPE serverguard_security_login_attempts_total counter");
    lines.push(`serverguard_security_login_attempts_total{status="success"} ${auditSummary.stats.totalAttempts - auditSummary.stats.failedCount}`);
    lines.push(`serverguard_security_login_attempts_total{status="failed"} ${auditSummary.stats.failedCount}`);
    lines.push(`serverguard_security_login_attempts_total{status="blocked"} ${auditSummary.stats.blockedCount}`);
    lines.push("");

    return lines.join("\n");
  }
}
