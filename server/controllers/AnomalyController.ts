import { Request, Response } from "express";
import { Server } from "../../src/types";
import { AnomalyDetectionService } from "../services/AnomalyDetectionService";

export class AnomalyController {
  private getDb: () => any;
  private anomalyService: AnomalyDetectionService;

  constructor(getDb: () => any) {
    this.getDb = getDb;
    this.anomalyService = AnomalyDetectionService.getInstance();
  }

  /**
   * GET /api/anomalies
   * Returns all detected performance anomalies & memory leak warnings
   */
  public getAllAnomalies = (req: Request, res: Response) => {
    try {
      const db = this.getDb();
      const servers: Server[] = db.servers || [];
      const anomalyMap = this.anomalyService.analyzeAllServers(servers);

      const anomalyList: any[] = [];
      anomalyMap.forEach((reports, serverId) => {
        reports.forEach((r) => anomalyList.push(r));
      });

      return res.json({
        success: true,
        count: anomalyList.length,
        anomalies: anomalyList
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * GET /api/anomalies/:serverId
   */
  public getServerAnomalies = (req: Request, res: Response) => {
    try {
      const { serverId } = req.params;
      const db = this.getDb();
      const server = (db.servers || []).find((s: Server) => s.id === serverId);

      if (!server) {
        return res.status(404).json({ success: false, error: "Server tidak ditemukan" });
      }

      const anomalies = this.anomalyService.analyzeServer(server);
      return res.json({
        success: true,
        serverId,
        count: anomalies.length,
        anomalies
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };
}
