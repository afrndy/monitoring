import http from "http";
import https from "https";
import { URL } from "url";
import { HttpMonitorTarget } from "../../src/types";
import { NotificationService } from "./NotificationService";

export interface ProbeResult {
  success: boolean;
  statusCode: number;
  responseTimeMs: number;
  dnsTimeMs: number;
  tlsTimeMs: number;
  ttfbMs: number;
  responseBodySnippet?: string;
  errorMessage?: string;
}

export class HttpSyntheticService {
  private static instance: HttpSyntheticService;
  private isRunning = false;
  private pollerTimer: NodeJS.Timeout | null = null;
  private getDb: () => any;
  private saveDb: (data: any) => void;
  private notificationService: NotificationService;

  constructor(
    getDb?: () => any,
    saveDb?: (data: any) => void,
    notificationService?: NotificationService
  ) {
    this.getDb = getDb || (() => ({}));
    this.saveDb = saveDb || (() => {});
    this.notificationService = notificationService || new NotificationService();
  }

  public static getInstance(
    getDb?: () => any,
    saveDb?: (data: any) => void,
    notificationService?: NotificationService
  ): HttpSyntheticService {
    if (!HttpSyntheticService.instance && getDb && saveDb) {
      HttpSyntheticService.instance = new HttpSyntheticService(getDb, saveDb, notificationService);
    }
    return HttpSyntheticService.instance;
  }

  /**
   * Execute an on-demand synthetic HTTP probe against a target URL
   */
  public probe(
    targetUrl: string,
    options: {
      method?: "GET" | "POST" | "HEAD" | "PUT";
      headers?: Record<string, string>;
      body?: string;
      expectedStatusCode?: number;
      keywordAssertion?: string;
      timeoutMs?: number;
    } = {}
  ): Promise<ProbeResult> {
    return new Promise((resolve) => {
      try {
        const parsedUrl = new URL(targetUrl);
        const isHttps = parsedUrl.protocol === "https:";
        const transport = isHttps ? https : http;

        const startTime = Date.now();
        let dnsTime = 0;
        let tlsTime = 0;
        let ttfbTime = 0;

        const method = options.method || "GET";
        const timeout = options.timeoutMs || 8000;
        const expectedCode = options.expectedStatusCode || 200;

        const reqOptions: http.RequestOptions = {
          hostname: parsedUrl.hostname,
          port: parsedUrl.port ? Number(parsedUrl.port) : isHttps ? 443 : 80,
          path: (parsedUrl.pathname || "/") + (parsedUrl.search || ""),
          method,
          headers: {
            "User-Agent": "ServerGuard-SyntheticProbe/2.0",
            Accept: "*/*",
            ...(options.headers || {})
          },
          timeout,
          // Ignore self-signed certs for internal enterprise endpoints if needed
          ...(isHttps ? { rejectUnauthorized: false } : {})
        };

        const req = transport.request(reqOptions, (res) => {
          ttfbTime = Date.now() - startTime;
          let rawData = "";

          res.on("data", (chunk) => {
            if (rawData.length < 2048) {
              rawData += chunk.toString("utf-8");
            }
          });

          res.on("end", () => {
            const totalTime = Date.now() - startTime;
            const statusCode = res.statusCode || 0;

            let success = statusCode === expectedCode;
            let errorMessage: string | undefined;

            if (!success) {
              errorMessage = `Expected HTTP ${expectedCode}, but received ${statusCode}`;
            }

            if (success && options.keywordAssertion && options.keywordAssertion.trim()) {
              const kw = options.keywordAssertion.trim();
              if (!rawData.includes(kw)) {
                success = false;
                errorMessage = `Response body does not contain expected keyword: "${kw}"`;
              }
            }

            resolve({
              success,
              statusCode,
              responseTimeMs: totalTime,
              dnsTimeMs: dnsTime,
              tlsTimeMs: tlsTime,
              ttfbMs: ttfbTime,
              responseBodySnippet: rawData.substring(0, 300),
              errorMessage
            });
          });
        });

        // Socket timing listeners
        req.on("socket", (socket) => {
          socket.on("lookup", () => {
            dnsTime = Date.now() - startTime;
          });
          if (isHttps) {
            socket.on("secureConnect", () => {
              tlsTime = Date.now() - startTime;
            });
          }
        });

        req.on("error", (err: any) => {
          const totalTime = Date.now() - startTime;
          resolve({
            success: false,
            statusCode: 0,
            responseTimeMs: totalTime,
            dnsTimeMs: dnsTime,
            tlsTimeMs: tlsTime,
            ttfbMs: 0,
            errorMessage: err.message || "Connection error"
          });
        });

        req.on("timeout", () => {
          req.destroy();
          const totalTime = Date.now() - startTime;
          resolve({
            success: false,
            statusCode: 0,
            responseTimeMs: totalTime,
            dnsTimeMs: dnsTime,
            tlsTimeMs: tlsTime,
            ttfbMs: 0,
            errorMessage: `Request timed out after ${timeout}ms`
          });
        });

        if (options.body && (method === "POST" || method === "PUT")) {
          req.write(options.body);
        }

        req.end();
      } catch (err: any) {
        resolve({
          success: false,
          statusCode: 0,
          responseTimeMs: 0,
          dnsTimeMs: 0,
          tlsTimeMs: 0,
          ttfbMs: 0,
          errorMessage: `Invalid URL or configuration: ${err.message}`
        });
      }
    });
  }

  /**
   * Start the background synthetic polling loop
   */
  public startPoller(intervalMs: number = 30000): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.runPollerLoop();
  }

  public stopPoller(): void {
    this.isRunning = false;
    if (this.pollerTimer) {
      clearTimeout(this.pollerTimer);
      this.pollerTimer = null;
    }
  }

  private async runPollerLoop(): Promise<void> {
    if (!this.isRunning) return;

    try {
      const db = this.getDb();
      const monitors: HttpMonitorTarget[] = db.httpMonitors || [];
      const now = Date.now();
      let updated = false;

      for (const monitor of monitors) {
        if (monitor.status === "paused") continue;

        const intervalMs = (monitor.intervalSeconds || 30) * 1000;
        const lastCheckTime = monitor.lastChecked ? new Date(monitor.lastChecked).getTime() : 0;

        if (now - lastCheckTime >= intervalMs) {
          const result = await this.probe(monitor.url, {
            method: monitor.method,
            headers: monitor.headers,
            body: monitor.body,
            expectedStatusCode: monitor.expectedStatusCode,
            keywordAssertion: monitor.keywordAssertion,
            timeoutMs: monitor.timeoutMs
          });

          const previousStatus = monitor.status;
          const newStatus: "up" | "down" | "degraded" = result.success
            ? result.responseTimeMs > 2000
              ? "degraded"
              : "up"
            : "down";

          monitor.status = newStatus;
          monitor.lastChecked = new Date().toISOString();
          monitor.responseTimeMs = result.responseTimeMs;
          monitor.dnsTimeMs = result.dnsTimeMs;
          monitor.tlsTimeMs = result.tlsTimeMs;
          monitor.ttfbMs = result.ttfbMs;
          monitor.httpStatusCode = result.statusCode;
          monitor.errorMessage = result.errorMessage;

          // Rolling history (max 30 points)
          if (!monitor.history) monitor.history = [];
          monitor.history.unshift({
            timestamp: new Date().toISOString(),
            responseTimeMs: result.responseTimeMs,
            statusCode: result.statusCode,
            success: result.success
          });
          if (monitor.history.length > 30) {
            monitor.history.pop();
          }

          // Compute uptime percentage
          const totalProbes = monitor.history.length;
          const successProbes = monitor.history.filter((h) => h.success).length;
          monitor.uptimePercent = totalProbes > 0 ? parseFloat(((successProbes / totalProbes) * 100).toFixed(1)) : 100;

          updated = true;

          // Alert on transition
          if (previousStatus && previousStatus !== newStatus) {
            if (newStatus === "down") {
              this.notificationService.sendTelegramAlert({
                serverName: `Synthetic API: ${monitor.name}`,
                serverIp: monitor.url,
                status: "DOWN",
                latency: result.responseTimeMs,
                message: `🔴 *Synthetic HTTP Probe FAILED*\n*Target:* ${monitor.name}\n*URL:* ${monitor.url}\n*Error:* ${result.errorMessage || "Status code mismatch"}\n*Code:* ${result.statusCode}`,
                timestamp: new Date().toISOString()
              }).catch(() => {});
            } else if (previousStatus === "down" && newStatus === "up") {
              this.notificationService.sendTelegramAlert({
                serverName: `Synthetic API: ${monitor.name}`,
                serverIp: monitor.url,
                status: "UP",
                latency: result.responseTimeMs,
                message: `🟢 *Synthetic HTTP Probe RECOVERED*\n*Target:* ${monitor.name}\n*URL:* ${monitor.url}\n*Response Time:* ${result.responseTimeMs} ms\n*Status:* HTTP ${result.statusCode} OK`,
                timestamp: new Date().toISOString()
              }).catch(() => {});
            }
          }
        }
      }

      if (updated) {
        this.saveDb(db);
      }
    } catch (err) {
      console.warn("[HTTP SYNTHETIC POLLER ERROR]", err);
    }

    if (this.isRunning) {
      this.pollerTimer = setTimeout(() => this.runPollerLoop(), 5000);
    }
  }
}
