import { describe, it, expect } from "vitest";
import { NotificationService } from "../server/services/NotificationService";

describe("NotificationService", () => {
  it("should initialize with default multi-channel settings", () => {
    const service = new NotificationService();
    const settings = service.getSettings();

    expect(settings.telegram).toBeDefined();
    expect(settings.discord).toBeDefined();
    expect(settings.slack).toBeDefined();
    expect(settings.whatsapp).toBeDefined();
    expect(settings.webhook).toBeDefined();
    expect(settings.email).toBeDefined();
  });

  it("should update and retain channel configuration correctly", () => {
    const service = new NotificationService();
    service.updateSettings({
      telegram: { enabled: true, botToken: "123:ABC", chatId: "-100111" },
      discord: { enabled: true, webhookUrl: "https://discord.com/api/webhooks/test" },
      slack: { enabled: true, webhookUrl: "https://hooks.slack.com/services/test", channel: "#alerts" },
      whatsapp: { enabled: true, gatewayUrl: "https://api.fonnte.com/send", apiKey: "token123", targetNumber: "6281234567890" },
      webhook: { enabled: false, url: "" },
      email: { enabled: false, host: "", port: 587, secure: false, user: "", pass: "", from: "", to: "" }
    });

    const settings = service.getSettings();
    expect(settings.telegram.enabled).toBe(true);
    expect(settings.discord.webhookUrl).toBe("https://discord.com/api/webhooks/test");
    expect(settings.slack?.channel).toBe("#alerts");
    expect(settings.whatsapp?.targetNumber).toBe("6281234567890");
  });

  it("should gracefully reject missing webhook URLs without crashing", async () => {
    const service = new NotificationService();
    const result = await service.sendDiscordAlert({
      serverName: "Test Node",
      serverIp: "127.0.0.1",
      status: "UP",
      message: "Test",
      timestamp: new Date().toISOString()
    }, { enabled: true, webhookUrl: "" });

    expect(result.success).toBe(false);
    expect(result.error).toContain("webhookUrl belum diisi");
  });
});
