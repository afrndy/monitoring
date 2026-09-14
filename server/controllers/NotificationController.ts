import { Express, Request, Response } from "express";
import { NotificationService } from "../services/NotificationService";
import { DatabaseService } from "../services/DatabaseService";

export class NotificationController {
  constructor(
    private notificationService: NotificationService,
    private dbService: DatabaseService
  ) {}

  public registerRoutes(app: Express): void {
    // Test Telegram notification
    app.post("/api/settings/test-telegram", async (req: Request, res: Response) => {
      const { botToken, chatId } = req.body || {};
      if (!botToken || !chatId) {
        return res.status(400).json({ success: false, error: "Bot Token and Chat ID are required" });
      }

      const result = await this.notificationService.sendTelegramAlert(
        {
          serverName: "Test Node 01 (Demo)",
          serverIp: "192.168.1.100",
          status: "UP",
          latency: 4.2,
          message: "Ini adalah notifikasi uji coba dari ServerGuard Monitoring System.",
          timestamp: new Date().toLocaleString("id-ID")
        },
        { enabled: true, botToken, chatId }
      );

      if (result.success) {
        return res.json({ success: true, message: "Telegram test message sent successfully!" });
      }
      return res.status(400).json({ success: false, error: result.error || "Failed to send Telegram test message" });
    });

    // Test Discord Webhook notification
    app.post("/api/settings/test-discord", async (req: Request, res: Response) => {
      const { webhookUrl } = req.body || {};
      if (!webhookUrl) {
        return res.status(400).json({ success: false, error: "Discord webhookUrl is required" });
      }

      const result = await this.notificationService.sendDiscordAlert(
        {
          serverName: "Test Node 01 (Demo)",
          serverIp: "192.168.1.100",
          status: "UP",
          latency: 4.2,
          message: "Ini adalah uji coba konektivitas Discord Webhook ServerGuard.",
          timestamp: new Date().toLocaleString("id-ID")
        },
        { enabled: true, webhookUrl }
      );

      if (result.success) {
        return res.json({ success: true, message: "Discord test alert sent successfully!" });
      }
      return res.status(400).json({ success: false, error: result.error || "Failed to send Discord test message" });
    });

    // Test Generic Webhook
    app.post("/api/settings/test-webhook", async (req: Request, res: Response) => {
      const { url, secretKey } = req.body || {};
      if (!url) {
        return res.status(400).json({ success: false, error: "Webhook URL is required" });
      }

      const result = await this.notificationService.sendGenericWebhook(
        {
          serverName: "Test Node 01 (Demo)",
          serverIp: "192.168.1.100",
          status: "UP",
          latency: 4.2,
          message: "Uji coba webhook generic ServerGuard.",
          timestamp: new Date().toISOString()
        },
        { enabled: true, url, secretKey }
      );

      if (result.success) {
        return res.json({ success: true, message: "Webhook test payload delivered successfully!" });
      }
      return res.status(400).json({ success: false, error: result.error || "Failed to deliver webhook payload" });
    });

    // Test Email Alert
    app.post("/api/settings/test-email", async (req: Request, res: Response) => {
      const { host, port, secure, user, pass, from, to } = req.body || {};
      if (!host || !user || !pass || !to) {
        return res.status(400).json({ success: false, error: "SMTP Host, User, Password, and Recipient Email are required" });
      }

      const result = await this.notificationService.sendEmailAlert(
        {
          serverName: "Test Node 01 (Demo)",
          serverIp: "192.168.1.100",
          status: "UP",
          latency: 4.2,
          message: "Ini adalah uji coba notifikasi email SMTP dari ServerGuard.",
          timestamp: new Date().toLocaleString("id-ID")
        },
        {
          enabled: true,
          host,
          port: Number(port) || 587,
          secure: Boolean(secure),
          user,
          pass,
          from: from || user,
          to
        }
      );

      if (result.success) {
        return res.json({ success: true, message: "Email alert sent successfully!" });
      }
      return res.status(400).json({ success: false, error: result.error || "Failed to send email alert" });
    });

    // Test Slack Webhook notification
    app.post("/api/settings/test-slack", async (req: Request, res: Response) => {
      const { webhookUrl, channel } = req.body || {};
      if (!webhookUrl) {
        return res.status(400).json({ success: false, error: "Slack webhookUrl is required" });
      }

      const result = await this.notificationService.sendSlackAlert(
        {
          serverName: "Test Node 01 (Demo)",
          serverIp: "192.168.1.100",
          status: "UP",
          latency: 4.2,
          message: "Ini adalah uji coba notifikasi Slack Webhook dari ServerGuard.",
          timestamp: new Date().toLocaleString("id-ID")
        },
        { enabled: true, webhookUrl, channel }
      );

      if (result.success) {
        return res.json({ success: true, message: "Slack test alert sent successfully!" });
      }
      return res.status(400).json({ success: false, error: result.error || "Failed to send Slack test message" });
    });

    // Test WhatsApp Gateway notification
    app.post("/api/settings/test-whatsapp", async (req: Request, res: Response) => {
      const { gatewayUrl, apiKey, targetNumber } = req.body || {};
      if (!gatewayUrl || !targetNumber) {
        return res.status(400).json({ success: false, error: "WhatsApp gatewayUrl and targetNumber are required" });
      }

      const result = await this.notificationService.sendWhatsAppAlert(
        {
          serverName: "Test Node 01 (Demo)",
          serverIp: "192.168.1.100",
          status: "UP",
          latency: 4.2,
          message: "Ini adalah pesan uji coba WhatsApp Gateway dari ServerGuard Enterprise Monitoring.",
          timestamp: new Date().toLocaleString("id-ID")
        },
        { enabled: true, gatewayUrl, apiKey: apiKey || "", targetNumber }
      );

      if (result.success) {
        return res.json({ success: true, message: "WhatsApp test notification sent successfully!" });
      }
      return res.status(400).json({ success: false, error: result.error || "Failed to send WhatsApp test message" });
    });
  }
}

