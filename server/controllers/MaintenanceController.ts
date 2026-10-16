import { Request, Response } from "express";
import { MaintenanceWindow } from "../../src/types";
import { MaintenanceService } from "../services/MaintenanceService";

export class MaintenanceController {
  private getDb: () => any;
  private saveDb: (data: any) => void;
  private maintenanceService: MaintenanceService;

  constructor(getDb: () => any, saveDb: (data: any) => void) {
    this.getDb = getDb;
    this.saveDb = saveDb;
    this.maintenanceService = MaintenanceService.getInstance();
  }

  /**
   * GET /api/maintenance/windows
   */
  public getWindows = (req: Request, res: Response) => {
    try {
      const db = this.getDb();
      const rawWindows: MaintenanceWindow[] = db.maintenanceWindows || [];
      const { updated, windows } = this.maintenanceService.syncWindowStatuses(rawWindows);

      if (updated) {
        db.maintenanceWindows = windows;
        this.saveDb(db);
      }

      return res.json({ success: true, windows });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * POST /api/maintenance/windows
   */
  public createWindow = (req: Request, res: Response) => {
    try {
      const { title, description, serverIds, startTime, endTime } = req.body;
      if (!title || !serverIds || !startTime || !endTime) {
        return res.status(400).json({ success: false, error: "Parameter title, serverIds, startTime, dan endTime wajib diisi" });
      }

      const db = this.getDb();
      if (!db.maintenanceWindows) {
        db.maintenanceWindows = [];
      }

      const now = new Date();
      const start = new Date(startTime).getTime();
      const end = new Date(endTime).getTime();

      let initialStatus: "scheduled" | "active" | "completed" = "scheduled";
      if (now.getTime() >= start && now.getTime() <= end) {
        initialStatus = "active";
      } else if (now.getTime() > end) {
        initialStatus = "completed";
      }

      const newWindow: MaintenanceWindow = {
        id: `maint-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        title,
        description: description || "",
        serverIds: Array.isArray(serverIds) ? serverIds : [serverIds],
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        status: initialStatus,
        createdBy: (req as any).user?.name || "Admin",
        createdAt: new Date().toISOString()
      };

      db.maintenanceWindows.unshift(newWindow);
      this.saveDb(db);

      console.log(`[MAINTENANCE] Created maintenance window "${newWindow.title}" (${newWindow.id}). Total windows: ${db.maintenanceWindows.length}`);

      return res.status(201).json({ success: true, window: newWindow });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * PUT /api/maintenance/windows/:id
   */
  public updateWindow = (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const db = this.getDb();
      const windows: MaintenanceWindow[] = db.maintenanceWindows || [];
      const index = windows.findIndex((w) => w.id === id);

      if (index === -1) {
        return res.status(404).json({ success: false, error: "Jadwal maintenance tidak ditemukan" });
      }

      const updated = {
        ...windows[index],
        ...req.body,
        id // Immutable
      };

      windows[index] = updated;
      db.maintenanceWindows = windows;
      this.saveDb(db);

      return res.json({ success: true, window: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  /**
   * DELETE /api/maintenance/windows/:id
   */
  public deleteWindow = (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const db = this.getDb();
      const windows: MaintenanceWindow[] = db.maintenanceWindows || [];
      const filtered = windows.filter((w) => w.id !== id);

      db.maintenanceWindows = filtered;
      this.saveDb(db);

      return res.json({ success: true, message: "Jadwal maintenance berhasil dihapus" });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };
}
