import { Request, Response } from "express";
import { HttpSyntheticService } from "../services/HttpSyntheticService";
import { HttpMonitorTarget } from "../../src/types";

export class HttpSyntheticController {
  private getDb: () => any;
  private saveDb: (data: any) => void;
  private syntheticService: HttpSyntheticService;

  constructor(
    getDb: () => any,
    saveDb: (data: any) => void,
    syntheticService?: HttpSyntheticService
  ) {
    this.getDb = getDb;
    this.saveDb = saveDb;
    this.syntheticService = syntheticService || HttpSyntheticService.getInstance(getDb, saveDb);
  }

  /**
   * GET /api/synthetic/monitors
   */
  public getMonitors = (req: Request, res: Response) => {
    try {
      const db = this.getDb();
      const monitors = db.httpMonitors || [];
      return res.json({ success: true, monitors });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/synthetic/monitors
   */
  public createMonitor = async (req: Request, res: Response) => {
    try {
      const {
        name,
        url,
        method = "GET",
        headers,
        body,
        expectedStatusCode = 200,
        keywordAssertion,
        intervalSeconds = 30,
        timeoutMs = 5000
      } = req.body || {};

      if (!name || !url) {
        return res.status(400).json({ success: false, error: "Name and target URL are required" });
      }

      const db = this.getDb();
      if (!db.httpMonitors) db.httpMonitors = [];

      // Initial on-demand probe
      const initialProbe = await this.syntheticService.probe(url, {
        method,
        headers,
        body,
        expectedStatusCode,
        keywordAssertion,
        timeoutMs
      });

      const newMonitor: HttpMonitorTarget = {
        id: `http-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: name.trim(),
        url: url.trim(),
        method,
        headers,
        body,
        expectedStatusCode: Number(expectedStatusCode) || 200,
        keywordAssertion: keywordAssertion ? keywordAssertion.trim() : undefined,
        intervalSeconds: Number(intervalSeconds) || 30,
        timeoutMs: Number(timeoutMs) || 5000,
        status: initialProbe.success
          ? initialProbe.responseTimeMs > 2000
            ? "degraded"
            : "up"
          : "down",
        lastChecked: new Date().toISOString(),
        responseTimeMs: initialProbe.responseTimeMs,
        dnsTimeMs: initialProbe.dnsTimeMs,
        tlsTimeMs: initialProbe.tlsTimeMs,
        ttfbMs: initialProbe.ttfbMs,
        httpStatusCode: initialProbe.statusCode,
        errorMessage: initialProbe.errorMessage,
        uptimePercent: initialProbe.success ? 100 : 0,
        createdAt: new Date().toISOString(),
        history: [
          {
            timestamp: new Date().toISOString(),
            responseTimeMs: initialProbe.responseTimeMs,
            statusCode: initialProbe.statusCode,
            success: initialProbe.success
          }
        ]
      };

      db.httpMonitors.push(newMonitor);
      this.saveDb(db);

      return res.status(201).json({ success: true, monitor: newMonitor, probeResult: initialProbe });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * PUT /api/synthetic/monitors/:id
   */
  public updateMonitor = (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const db = this.getDb();
      const monitors: HttpMonitorTarget[] = db.httpMonitors || [];
      const index = monitors.findIndex((m) => m.id === id);

      if (index === -1) {
        return res.status(404).json({ success: false, error: "HTTP Monitor target not found" });
      }

      const current = monitors[index];
      const updated: HttpMonitorTarget = {
        ...current,
        ...req.body,
        id: current.id,
        createdAt: current.createdAt
      };

      monitors[index] = updated;
      this.saveDb(db);

      return res.json({ success: true, monitor: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * DELETE /api/synthetic/monitors/:id
   */
  public deleteMonitor = (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const db = this.getDb();
      const initialLength = (db.httpMonitors || []).length;
      db.httpMonitors = (db.httpMonitors || []).filter((m: HttpMonitorTarget) => m.id !== id);

      if (db.httpMonitors.length === initialLength) {
        return res.status(404).json({ success: false, error: "HTTP Monitor not found" });
      }

      this.saveDb(db);
      return res.json({ success: true, deletedId: id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/synthetic/test (Execute live probe without saving)
   */
  public testProbe = async (req: Request, res: Response) => {
    try {
      const {
        url,
        method = "GET",
        headers,
        body,
        expectedStatusCode = 200,
        keywordAssertion,
        timeoutMs = 8000
      } = req.body || {};

      if (!url) {
        return res.status(400).json({ success: false, error: "URL is required for test probe" });
      }

      const result = await this.syntheticService.probe(url, {
        method,
        headers,
        body,
        expectedStatusCode: Number(expectedStatusCode) || 200,
        keywordAssertion,
        timeoutMs: Number(timeoutMs) || 8000
      });

      return res.json({ success: true, probeResult: result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };
}
