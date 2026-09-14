import { Server, DowntimeHistory } from "../../src/types";
import { NotificationService } from "./NotificationService";

export class ReportDigestService {
  private static instance: ReportDigestService;
  private notificationService: NotificationService;

  constructor(notificationService?: NotificationService) {
    this.notificationService = notificationService || new NotificationService();
  }

  public static getInstance(notificationService?: NotificationService): ReportDigestService {
    if (!ReportDigestService.instance) {
      ReportDigestService.instance = new ReportDigestService(notificationService);
    }
    return ReportDigestService.instance;
  }

  /**
   * Generates and dispatches an automated SLA & health digest to Telegram & Email
   */
  public async generateAndSendDigest(
    servers: Server[],
    downtimes: DowntimeHistory[],
    periodType: "weekly" | "monthly" | "on_demand" = "on_demand",
    customEmailTo?: string
  ): Promise<{ success: boolean; telegramResult?: any; emailResult?: any }> {
    const activeServers = servers.filter((s) => !s.isInactive);
    const totalServers = activeServers.length;

    const avgSla = totalServers > 0
      ? (activeServers.reduce((acc, s) => acc + (s.sla || 100), 0) / totalServers).toFixed(2)
      : "100.00";

    const avgLatency = totalServers > 0
      ? (activeServers.reduce((acc, s) => acc + (s.latency || 0), 0) / totalServers).toFixed(1)
      : "0";

    const onlineCount = activeServers.filter((s) => s.status === "online").length;
    const degradedCount = activeServers.filter((s) => s.status === "warning").length;
    const offlineCount = activeServers.filter((s) => s.status === "offline" || (s.status as any) === "down").length;

    const periodLabel = periodType === "weekly" ? "Mingguan (Weekly Digest)" : periodType === "monthly" ? "Bulanan (Monthly SLA Digest)" : "Ringkasan Ketersediaan (On-Demand)";

    // 1. Dispatch to Telegram
    const tgText = `📊 *Laporan Ketersediaan SLA ServerGuard*\n` +
      `📅 *Periode:* ${periodLabel}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `📈 *Rata-rata Ketersediaan SLA:* *${avgSla}%*\n` +
      `⏱ *Rata-rata Latensi Node:* *${avgLatency} ms*\n` +
      `🖥 *Total Server Aktif:* ${totalServers}\n` +
      `🟢 *Normal / Up:* ${onlineCount}\n` +
      `⚠️ *Warning / Degraded:* ${degradedCount}\n` +
      `🔴 *Downtime / Offline:* ${offlineCount}\n` +
      `⚡ *Total Insiden Tercatat:* ${downtimes.length}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `_Laporan ini dibuat otomatis oleh ServerGuard Enterprise Monitoring._`;

    let telegramResult: any = { success: false };
    try {
      telegramResult = await this.notificationService.sendTelegramAlert({
        serverName: "SLA Digest Report",
        serverIp: "Cluster Global",
        status: Number(avgSla) >= 99 ? "UP" : "WARNING",
        latency: parseFloat(avgLatency),
        message: tgText,
        timestamp: new Date().toISOString()
      });
    } catch (_) {}

    // 2. Dispatch to Email if configured
    let emailResult: any = { success: false };
    const emailConfig = this.notificationService.getSettings().email;
    if (emailConfig?.enabled || customEmailTo) {
      const emailContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
          <div style="background-color: #4f46e5; color: white; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 22px;">📊 Laporan Ketersediaan SLA ServerGuard</h1>
            <p style="margin: 6px 0 0 0; opacity: 0.9; font-size: 14px;">${periodLabel}</p>
          </div>
          <div style="padding: 24px;">
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
              <tr>
                <td style="padding: 12px; background-color: #f8fafc; border-radius: 8px; width: 50%; text-align: center;">
                  <div style="font-size: 12px; color: #64748b;">Rata-rata SLA</div>
                  <div style="font-size: 24px; font-weight: bold; color: #10b981; margin-top: 4px;">${avgSla}%</div>
                </td>
                <td style="padding: 12px; background-color: #f8fafc; border-radius: 8px; width: 50%; text-align: center;">
                  <div style="font-size: 12px; color: #64748b;">Rata-rata Latensi</div>
                  <div style="font-size: 24px; font-weight: bold; color: #6366f1; margin-top: 4px;">${avgLatency} ms</div>
                </td>
              </tr>
            </table>

            <h3 style="font-size: 16px; color: #1e293b; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">Ringkasan Node Server</h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 24px;">
              <tr><td style="padding: 8px 0; color: #64748b;">Total Server:</td><td style="font-weight: bold; text-align: right;">${totalServers}</td></tr>
              <tr><td style="padding: 8px 0; color: #10b981;">Online / Normal:</td><td style="font-weight: bold; color: #10b981; text-align: right;">${onlineCount}</td></tr>
              <tr><td style="padding: 8px 0; color: #f59e0b;">Warning / Degraded:</td><td style="font-weight: bold; color: #f59e0b; text-align: right;">${degradedCount}</td></tr>
              <tr><td style="padding: 8px 0; color: #ef4444;">Offline / Down:</td><td style="font-weight: bold; color: #ef4444; text-align: right;">${offlineCount}</td></tr>
            </table>

            <div style="text-align: center; margin-top: 24px;">
              <a href="#" style="background-color: #4f46e5; color: white; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">Buka Dashboard Monitoring</a>
            </div>
          </div>
          <div style="padding: 16px 24px; background-color: #f8fafc; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
            ServerGuard Enterprise Infrastructure Monitoring &bull; Laporan Otomatis
          </div>
        </div>
      `;

      try {
        emailResult = await this.notificationService.sendEmailAlert({
          serverName: "SLA Global Digest",
          serverIp: "Cluster",
          status: "UP",
          message: emailContent,
          timestamp: new Date().toISOString()
        });
      } catch (_) {}
    }

    return { success: true, telegramResult, emailResult };
  }
}
