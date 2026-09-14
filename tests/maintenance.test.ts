import { describe, it, expect } from "vitest";
import { MaintenanceService } from "../server/services/MaintenanceService";
import { MaintenanceWindow } from "../src/types";

describe("MaintenanceService", () => {
  const maintenanceService = MaintenanceService.getInstance();

  it("should correctly identify when a server is inside an active maintenance window", () => {
    const now = new Date("2026-09-14T10:00:00Z");
    const windows: MaintenanceWindow[] = [
      {
        id: "mw-1",
        title: "Database Kernel Patching",
        serverIds: ["srv-db-1", "srv-db-2"],
        startTime: "2026-09-14T09:00:00Z",
        endTime: "2026-09-14T11:00:00Z",
        status: "active",
        createdAt: "2026-09-14T08:00:00Z"
      },
      {
        id: "mw-2",
        title: "Future Maintenance",
        serverIds: ["srv-web-1"],
        startTime: "2026-09-14T15:00:00Z",
        endTime: "2026-09-14T17:00:00Z",
        status: "scheduled",
        createdAt: "2026-09-14T08:00:00Z"
      }
    ];

    expect(maintenanceService.isServerInMaintenance("srv-db-1", windows, now)).toBe(true);
    expect(maintenanceService.isServerInMaintenance("srv-db-2", windows, now)).toBe(true);
    expect(maintenanceService.isServerInMaintenance("srv-web-1", windows, now)).toBe(false);
    expect(maintenanceService.isServerInMaintenance("srv-unknown", windows, now)).toBe(false);
  });

  it("should handle wildcard server coverage (* or all)", () => {
    const now = new Date("2026-09-14T10:00:00Z");
    const windows: MaintenanceWindow[] = [
      {
        id: "mw-all",
        title: "Data Center Power Maintenance",
        serverIds: ["all"],
        startTime: "2026-09-14T09:00:00Z",
        endTime: "2026-09-14T12:00:00Z",
        status: "active",
        createdAt: "2026-09-14T08:00:00Z"
      }
    ];

    expect(maintenanceService.isServerInMaintenance("srv-any-123", windows, now)).toBe(true);
  });

  it("should transition window status from scheduled to active to completed automatically", () => {
    const pastTime = new Date("2026-09-14T12:00:00Z");
    const windows: MaintenanceWindow[] = [
      {
        id: "mw-expired",
        title: "Old Patching Window",
        serverIds: ["srv-1"],
        startTime: "2026-09-14T08:00:00Z",
        endTime: "2026-09-14T10:00:00Z",
        status: "active",
        createdAt: "2026-09-14T07:00:00Z"
      }
    ];

    const { updated, windows: synced } = maintenanceService.syncWindowStatuses(windows, pastTime);
    expect(updated).toBe(true);
    expect(synced[0].status).toBe("completed");
  });
});
