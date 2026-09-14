import { Request, Response } from "express";
import { PrometheusExporterService } from "../services/PrometheusExporterService";

export class PrometheusController {
  private exporterService: PrometheusExporterService;

  constructor(getDb?: () => any) {
    this.exporterService = PrometheusExporterService.getInstance(getDb);
  }

  /**
   * GET /metrics
   * Standard OpenMetrics / Prometheus scrape endpoint
   */
  public getMetrics = (req: Request, res: Response) => {
    try {
      const metricsText = this.exporterService.generateMetrics();
      res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
      return res.status(200).send(metricsText);
    } catch (err: any) {
      return res.status(500).setHeader("Content-Type", "text/plain").send(`# ERROR: ${err.message}\n`);
    }
  };
}
