import http from "http";
import https from "https";
import nodemailer from "nodemailer";

export interface TelegramConfig {
  enabled: boolean;
  botToken: string;
  chatId: string;
}

export interface DiscordConfig {
  enabled: boolean;
  webhookUrl: string;
}

export interface WebhookConfig {
  enabled: boolean;
  url: string;
  secretKey?: string;
}

export interface EmailConfig {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
}

export interface NotificationSettings {
  telegram: TelegramConfig;
  discord: DiscordConfig;
  webhook: WebhookConfig;
  email: EmailConfig;
}

export interface AlertPayload {
  serverName: string;
  serverIp: string;
  status: "UP" | "DOWN" | "WARNING";
  latency?: number;
  message: string;
  timestamp: string;
}

export class NotificationService {
  private static instance: NotificationService;
  private settings: NotificationSettings = {
    telegram: { enabled: false, botToken: "", chatId: "" },
    discord: { enabled: false, webhookUrl: "" },
    webhook: { enabled: false, url: "" },
    email: { enabled: false, host: "", port: 587, secure: false, user: "", pass: "", from: "", to: "" }
  };

  constructor(initialSettings?: NotificationSettings) {
    if (initialSettings) {
      this.settings = initialSettings;
    }
  }

  public updateSettings(settings: NotificationSettings): void {
    this.settings = { ...this.settings, ...settings };
  }

  public getSettings(): NotificationSettings {
    return this.settings;
  }

  /**
   * Send alert to all active channels
   */
  public async dispatchAlert(alert: AlertPayload): Promise<{ [key: string]: { success: boolean; error?: string } }> {
    const results: { [key: string]: { success: boolean; error?: string } } = {};

    if (this.settings.telegram?.enabled) {
      results.telegram = await this.sendTelegramAlert(alert);
    }
    if (this.settings.discord?.enabled) {
      results.discord = await this.sendDiscordAlert(alert);
    }
    if (this.settings.webhook?.enabled) {
      results.webhook = await this.sendGenericWebhook(alert);
    }
    if (this.settings.email?.enabled) {
      results.email = await this.sendEmailAlert(alert);
    }

    return results;
  }

  /**
   * Send alert via Telegram Bot API
   */
  public async sendTelegramAlert(alert: AlertPayload, overrideConfig?: TelegramConfig): Promise<{ success: boolean; error?: string }> {
    const config = overrideConfig || this.settings.telegram;
    if (!config.botToken || !config.chatId) {
      return { success: false, error: "Telegram botToken atau chatId belum diisi" };
    }

    const emoji = alert.status === "UP" ? "🟢" : alert.status === "DOWN" ? "🔴" : "⚠️";
    const text = `${emoji} *ServerGuard Alert: ${alert.status}*\n\n` +
      `🖥 *Server:* \`${alert.serverName}\`\n` +
      `🌐 *IP:* \`${alert.serverIp}\`\n` +
      `⏱ *Latency:* ${alert.latency !== undefined ? `${alert.latency} ms` : "N/A"}\n` +
      `📝 *Pesan:* ${alert.message}\n` +
      `🕒 *Waktu:* ${alert.timestamp}`;

    const postData = JSON.stringify({
      chat_id: config.chatId,
      text: text,
      parse_mode: "Markdown"
    });

    return new Promise((resolve) => {
      const req = https.request(
        `https://api.telegram.org/bot${config.botToken}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(postData)
          },
          timeout: 8000
        },
        (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ success: true });
            } else {
              resolve({ success: false, error: `Telegram API error (${res.statusCode}): ${body}` });
            }
          });
        }
      );

      req.on("error", (err) => resolve({ success: false, error: err.message }));
      req.on("timeout", () => {
        req.destroy();
        resolve({ success: false, error: "Request timeout to Telegram API" });
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Send alert via Discord Webhook
   */
  public async sendDiscordAlert(alert: AlertPayload, overrideConfig?: DiscordConfig): Promise<{ success: boolean; error?: string }> {
    const config = overrideConfig || this.settings.discord;
    if (!config.webhookUrl) {
      return { success: false, error: "Discord webhookUrl belum diisi" };
    }

    const color = alert.status === "UP" ? 0x22c55e : alert.status === "DOWN" ? 0xef4444 : 0xf59e0b;
    const postData = JSON.stringify({
      username: "ServerGuard Monitor",
      avatar_url: "https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/shield-check.png",
      embeds: [
        {
          title: `Server Status Alert: ${alert.status}`,
          color: color,
          fields: [
            { name: "Server Name", value: alert.serverName, inline: true },
            { name: "IP Address", value: alert.serverIp, inline: true },
            { name: "Latency", value: alert.latency !== undefined ? `${alert.latency} ms` : "N/A", inline: true },
            { name: "Message", value: alert.message, inline: false },
            { name: "Timestamp", value: alert.timestamp, inline: false }
          ],
          footer: { text: "ServerGuard Enterprise Infrastructure Monitoring" }
        }
      ]
    });

    return new Promise((resolve) => {
      const url = new URL(config.webhookUrl);
      const isHttps = url.protocol === "https:";
      const client = isHttps ? https : http;

      const req = client.request(
        config.webhookUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(postData)
          },
          timeout: 8000
        },
        (res) => {
          let body = "";
          res.on("data", (c) => (body += c));
          res.on("end", () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ success: true });
            } else {
              resolve({ success: false, error: `Discord Webhook error (${res.statusCode}): ${body}` });
            }
          });
        }
      );

      req.on("error", (err) => resolve({ success: false, error: err.message }));
      req.on("timeout", () => {
        req.destroy();
        resolve({ success: false, error: "Timeout sending to Discord Webhook" });
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Send alert to Generic Webhook (HTTP POST)
   */
  public async sendGenericWebhook(alert: AlertPayload, overrideConfig?: WebhookConfig): Promise<{ success: boolean; error?: string }> {
    const config = overrideConfig || this.settings.webhook;
    if (!config.url) {
      return { success: false, error: "Webhook URL belum diisi" };
    }

    const postData = JSON.stringify({
      event: "server_alert",
      ...alert
    });

    return new Promise((resolve) => {
      const url = new URL(config.url);
      const isHttps = url.protocol === "https:";
      const client = isHttps ? https : http;

      const headers: Record<string, string | number> = {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(postData)
      };
      if (config.secretKey) {
        headers["X-ServerGuard-Secret"] = config.secretKey;
      }

      const req = client.request(
        config.url,
        {
          method: "POST",
          headers: headers,
          timeout: 8000
        },
        (res) => {
          res.resume();
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ success: true });
          } else {
            resolve({ success: false, error: `Webhook returned status ${res.statusCode}` });
          }
        }
      );

      req.on("error", (err) => resolve({ success: false, error: err.message }));
      req.on("timeout", () => {
        req.destroy();
        resolve({ success: false, error: "Timeout sending to webhook" });
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Send alert via Email (SMTP)
   */
  public async sendEmailAlert(alert: AlertPayload, overrideConfig?: EmailConfig): Promise<{ success: boolean; error?: string }> {
    const config = overrideConfig || this.settings.email;
    if (!config.host || !config.user || !config.to) {
      return { success: false, error: "Konfigurasi SMTP Email belum lengkap" };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
          user: config.user,
          pass: config.pass
        }
      });

      const color = alert.status === "UP" ? "#22c55e" : alert.status === "DOWN" ? "#ef4444" : "#f59e0b";
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
          <div style="background-color: ${color}; color: white; padding: 16px 24px;">
            <h2 style="margin: 0; font-size: 20px;">🚨 ServerGuard Alert: ${alert.status}</h2>
          </div>
          <div style="padding: 24px; background-color: #ffffff; color: #1e293b;">
            <p style="font-size: 16px; margin-top: 0;">Terdeteksi perubahan status pada server:</p>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr><td style="padding: 8px 0; color: #64748b; font-weight: bold;">Server:</td><td style="padding: 8px 0; font-weight: bold;">${alert.serverName}</td></tr>
              <tr><td style="padding: 8px 0; color: #64748b;">IP Address:</td><td style="padding: 8px 0;">${alert.serverIp}</td></tr>
              <tr><td style="padding: 8px 0; color: #64748b;">Status:</td><td style="padding: 8px 0; color: ${color}; font-weight: bold;">${alert.status}</td></tr>
              <tr><td style="padding: 8px 0; color: #64748b;">Latency:</td><td style="padding: 8px 0;">${alert.latency !== undefined ? `${alert.latency} ms` : "N/A"}</td></tr>
              <tr><td style="padding: 8px 0; color: #64748b;">Pesan:</td><td style="padding: 8px 0;">${alert.message}</td></tr>
              <tr><td style="padding: 8px 0; color: #64748b;">Waktu:</td><td style="padding: 8px 0;">${alert.timestamp}</td></tr>
            </table>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">Email otomatis ini dikirim oleh sistem ServerGuard Enterprise Infrastructure Monitoring.</p>
          </div>
        </div>
      `;

      await transporter.sendMail({
        from: config.from || `"ServerGuard Alert" <${config.user}>`,
        to: config.to,
        subject: `[${alert.status}] Alert Server: ${alert.serverName} (${alert.serverIp})`,
        html: htmlContent
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Gagal mengirim email alert" };
    }
  }

  /**
   * Send early warning alert when an SSL/TLS certificate is approaching expiration.
   */
  public async sendSslExpiryAlert(
    serverName: string,
    serverHost: string,
    daysRemaining: number,
    expiryDate: string,
    issuer?: string
  ): Promise<{ success: boolean; error?: string }> {
    const config = this.settings.telegram;
    if (!config.botToken || !config.chatId) {
      return { success: false, error: "Telegram botToken atau chatId belum dikonfigurasi" };
    }

    const isExpired = daysRemaining <= 0;
    const isCrit = daysRemaining <= 7;
    const emoji = isExpired ? "🚨" : isCrit ? "⚠️" : "ℹ️";
    const statusLabel = isExpired ? "EXPIRED" : isCrit ? "CRITICAL EXPIRY" : "EXPIRY WARNING";

    const text = `${emoji} *ServerGuard SSL Alert: ${statusLabel}*\n\n` +
      `🌐 *Host / Domain:* \`${serverHost}\`\n` +
      `🖥 *Server:* \`${serverName}\`\n` +
      `⏳ *Sisa Waktu:* ${isExpired ? "*SUDAH KADALUARSA!*" : `*${daysRemaining} hari lagi*`}\n` +
      `📅 *Tanggal Expired:* \`${new Date(expiryDate).toLocaleDateString("id-ID", { dateStyle: "full" })}\`\n` +
      (issuer ? `🏢 *Issuer:* \`${issuer}\`\n` : "") +
      `🕒 *Waktu Pengecekan:* ${new Date().toISOString()}`;

    const postData = JSON.stringify({
      chat_id: config.chatId,
      text: text,
      parse_mode: "Markdown"
    });

    return new Promise((resolve) => {
      const req = https.request(
        `https://api.telegram.org/bot${config.botToken}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(postData)
          },
          timeout: 8000
        },
        (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ success: true });
            } else {
              resolve({ success: false, error: `Telegram API error (${res.statusCode}): ${body}` });
            }
          });
        }
      );
      req.on("error", (err) => resolve({ success: false, error: err.message }));
      req.on("timeout", () => {
        req.destroy();
        resolve({ success: false, error: "Request timeout to Telegram API" });
      });
      req.write(postData);
      req.end();
    });
  }
}
