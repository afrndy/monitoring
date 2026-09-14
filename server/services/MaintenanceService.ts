import { MaintenanceWindow } from "../../src/types";

export class MaintenanceService {
  private static instance: MaintenanceService;

  public static getInstance(): MaintenanceService {
    if (!MaintenanceService.instance) {
      MaintenanceService.instance = new MaintenanceService();
    }
    return MaintenanceService.instance;
  }

  /**
   * Evaluates and updates the state of all maintenance windows based on current timestamp
   */
  public syncWindowStatuses(windows: MaintenanceWindow[], now = new Date()): { updated: boolean; windows: MaintenanceWindow[] } {
    let updated = false;
    const nowTime = now.getTime();

    const processed = windows.map((w) => {
      const startTime = new Date(w.startTime).getTime();
      const endTime = new Date(w.endTime).getTime();

      let targetStatus = w.status;

      if (w.status !== "cancelled") {
        if (nowTime < startTime) {
          targetStatus = "scheduled";
        } else if (nowTime >= startTime && nowTime <= endTime) {
          targetStatus = "active";
        } else if (nowTime > endTime) {
          targetStatus = "completed";
        }
      }

      if (targetStatus !== w.status) {
        updated = true;
        return { ...w, status: targetStatus };
      }
      return w;
    });

    return { updated, windows: processed };
  }

  /**
   * Check if a specific server is covered by an active maintenance window right now
   */
  public isServerInMaintenance(serverId: string, windows: MaintenanceWindow[], now = new Date()): boolean {
    const nowTime = now.getTime();
    return windows.some((w) => {
      if (w.status === "cancelled") return false;
      const startTime = new Date(w.startTime).getTime();
      const endTime = new Date(w.endTime).getTime();
      const isWithinTime = nowTime >= startTime && nowTime <= endTime;
      const coversServer = w.serverIds.includes(serverId) || w.serverIds.includes("*") || w.serverIds.includes("all");
      return isWithinTime && coversServer;
    });
  }

  /**
   * Find the active maintenance window description/title for a given server
   */
  public getActiveWindow(serverId: string, windows: MaintenanceWindow[], now = new Date()): MaintenanceWindow | undefined {
    const nowTime = now.getTime();
    return windows.find((w) => {
      if (w.status === "cancelled") return false;
      const startTime = new Date(w.startTime).getTime();
      const endTime = new Date(w.endTime).getTime();
      const isWithinTime = nowTime >= startTime && nowTime <= endTime;
      const coversServer = w.serverIds.includes(serverId) || w.serverIds.includes("*") || w.serverIds.includes("all");
      return isWithinTime && coversServer;
    });
  }
}
