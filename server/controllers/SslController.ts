import { Express, Request, Response } from "express";
import { DatabaseService } from "../services/DatabaseService";
import { SslScannerService } from "../services/SslScannerService";
import { NotificationService } from "../services/NotificationService";

export class SslController {
  private sslScanner: SslScannerService;

  constructor(
    private dbService: DatabaseService,
    private notificationService: NotificationService
  ) {
    this.sslScanner = new SslScannerService();
  }

  public registerRoutes(app: Express): void {
    // Scan SSL for a specific server or all HTTPS servers
    app.post("/api/ssl/scan", async (req: Request, res: Response) => {
      try {
        const serverId = req.body?.serverId;
        const hostOverride = req.body?.host;
        const db = this.dbService.getData();
        const servers = db.servers || [];

        let targets = serverId
          ? servers.filter((s: any) => s.id === serverId || s.ip === serverId)
          : servers.filter((s: any) => !s.isInactive && (s.hasSsl || s.sslExpiryDate || (s.activeServices && s.activeServices.some((svc: string) => svc.includes("443") || svc.includes("HTTPS")))));

        if (hostOverride) {
          const certInfo = await this.sslScanner.probeCertificate(hostOverride, 443);
          return res.json({ success: true, results: [certInfo] });
        }

        if (targets.length === 0) {
          return res.json({ success: true, message: "Tidak ada server dengan HTTPS/SSL yang terdaftar.", results: [] });
        }

        const results: any[] = [];
        let updatedCount = 0;

        for (const srv of targets) {
          const cleanHost = (srv.ip || "").split(":")[0].trim();
          if (!cleanHost || cleanHost === "127.0.0.1" || cleanHost === "localhost") continue;

          const certInfo = await this.sslScanner.probeCertificate(cleanHost, 443);
          results.push({
            serverId: srv.id,
            serverName: srv.name,
            ...certInfo
          });

          if (certInfo.validTo) {
            srv.sslExpiryDate = certInfo.validTo;
            srv.sslDaysRemaining = certInfo.daysRemaining;
            srv.sslIsExpired = certInfo.isExpired;
            srv.hasSsl = true;
            (srv as any).sslIssuer = certInfo.issuer;
            updatedCount++;

            // Dispatch alert if expiring soon or expired
            if (certInfo.isWarning || certInfo.isCritical || certInfo.isExpired) {
              this.notificationService.sendSslExpiryAlert(
                srv.name,
                cleanHost,
                certInfo.daysRemaining ?? 0,
                certInfo.validTo,
                certInfo.issuer
              ).catch((err) => console.warn("[SSL Alert Send Error]", err));
            }
          }
        }

        if (updatedCount > 0) {
          this.dbService.saveData(db);
        }

        res.json({
          success: true,
          scannedCount: targets.length,
          updatedCount,
          results
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    // Get SSL status summary across all monitored servers
    app.get("/api/ssl/summary", (req: Request, res: Response) => {
      try {
        const db = this.dbService.getData();
        const servers = db.servers || [];

        const sslServers = servers.filter((s: any) => !s.isInactive && (s.hasSsl || s.sslExpiryDate));
        let expired = 0;
        let critical = 0; // <= 7 days
        let warning = 0;  // <= 30 days
        let healthy = 0;

        const now = Date.now();
        const details = sslServers.map((s: any) => {
          let days = s.sslDaysRemaining;
          if (s.sslExpiryDate) {
            const exp = new Date(s.sslExpiryDate).getTime();
            days = Math.floor((exp - now) / (1000 * 60 * 60 * 24));
          }

          let status = "healthy";
          if (days !== undefined) {
            if (days <= 0) {
              status = "expired";
              expired++;
            } else if (days <= 7) {
              status = "critical";
              critical++;
            } else if (days <= 30) {
              status = "warning";
              warning++;
            } else {
              healthy++;
            }
          }

          return {
            id: s.id,
            name: s.name,
            ip: s.ip,
            sslExpiryDate: s.sslExpiryDate,
            daysRemaining: days,
            issuer: (s as any).sslIssuer,
            status
          };
        });

        res.json({
          success: true,
          total: sslServers.length,
          summary: {
            healthy,
            warning,
            critical,
            expired
          },
          servers: details
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    });
  }
}
