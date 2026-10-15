import { Express, Request, Response } from "express";
import { DatabaseService } from "../services/DatabaseService";

export class SlaController {
  constructor(private dbService: DatabaseService) {}

  public registerRoutes(app: Express): void {
    // Get SLA Report
    app.get("/api/sla/report", (req: Request, res: Response) => {
      const db = this.dbService.getData();
      const servers = db.servers || [];
      const exclusions = db.exclusions || [];
      const downtimeHistory = db.downtimeHistory || [];

      const report = servers.map((server: any) => {
        const serverDowntimes = downtimeHistory.filter((d: any) => d.serverId === server.id && !d.isMaintenance);
        const serverExclusions = exclusions.filter((e: any) => e.serverId === server.id && e.status === "approved");

        const totalDownSeconds = serverDowntimes.reduce((acc: number, d: any) => acc + (d.durationSeconds || 0), 0);
        const totalExcludedSeconds = serverExclusions.reduce((acc: number, e: any) => acc + (e.durationSeconds || 0), 0);
        const adjustedDownSeconds = Math.max(0, totalDownSeconds - totalExcludedSeconds);

        const totalPeriodSeconds = 30 * 24 * 3600; // 30-day baseline
        const upSeconds = Math.max(0, totalPeriodSeconds - adjustedDownSeconds);
        const availability = totalPeriodSeconds > 0 ? Number(((upSeconds / totalPeriodSeconds) * 100).toFixed(2)) : 100;

        return {
          serverId: server.id,
          serverName: server.name,
          serverIp: server.ip,
          group: server.group,
          status: server.status,
          totalDownSeconds,
          adjustedDownSeconds,
          availability: Math.min(100, Math.max(0, availability)),
          targetSla: server.sla || 99.5,
          slaMet: availability >= (server.sla || 99.5)
        };
      });

      return res.json({
        success: true,
        period: "Last 30 Days",
        generatedAt: new Date().toISOString(),
        report
      });
    });
  }
}
