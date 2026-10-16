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

import { MaintenanceController } from "../server/controllers/MaintenanceController";

describe("MaintenanceController Persistence", () => {
  it("should create and persist maintenance windows in shared database state without loss", () => {
    const mockDb: any = {
      servers: [{ id: "srv-1", name: "App Server" }],
      maintenanceWindows: []
    };

    let saveCalled = false;
    const getDb = () => mockDb;
    const saveDb = (data: any) => {
      saveCalled = true;
      Object.assign(mockDb, data);
    };

    const controller = new MaintenanceController(getDb, saveDb);

    const req: any = {
      body: {
        title: "UPS Battery Replacement",
        description: "Scheduled battery replacement",
        serverIds: ["srv-1"],
        startTime: new Date(Date.now() - 1000).toISOString(),
        endTime: new Date(Date.now() + 3600000).toISOString()
      },
      user: { name: "Operator" }
    };

    let statusCode = 0;
    let jsonResult: any = null;
    const res: any = {
      status: (code: number) => {
        statusCode = code;
        return res;
      },
      json: (data: any) => {
        jsonResult = data;
        return res;
      }
    };

    controller.createWindow(req, res);

    expect(statusCode).toBe(201);
    expect(jsonResult.success).toBe(true);
    expect(jsonResult.window.title).toBe("UPS Battery Replacement");
    expect(saveCalled).toBe(true);
    expect(mockDb.maintenanceWindows.length).toBe(1);
    expect(mockDb.maintenanceWindows[0].title).toBe("UPS Battery Replacement");

    // Test GET windows
    let getResult: any = null;
    const getRes: any = {
      json: (data: any) => {
        getResult = data;
        return getRes;
      }
    };
    controller.getWindows({} as any, getRes);
    expect(getResult.success).toBe(true);
    expect(getResult.windows.length).toBe(1);
    expect(getResult.windows[0].id).toBe(jsonResult.window.id);
  });
});
