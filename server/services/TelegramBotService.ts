import https from "https";
import { exec } from "child_process";
import { promisify } from "util";
const execPromise = promisify(exec);
import { Server, MaintenanceWindow } from "../../src/types";

export class TelegramBotService {
  private static instance: TelegramBotService;
  private isPolling = false;
  private lastUpdateId = 0;
  private pollTimer: NodeJS.Timeout | null = null;
  private muteUntil = 0; // Timestamp ms
  private getDb: () => any;
  private saveDb: (data: any) => void;

  constructor(getDb: () => any, saveDb: (data: any) => void) {
    this.getDb = getDb;
    this.saveDb = saveDb;
  }

  public static getInstance(getDb?: () => any, saveDb?: (data: any) => void): TelegramBotService {
    if (!TelegramBotService.instance && getDb && saveDb) {
      TelegramBotService.instance = new TelegramBotService(getDb, saveDb);
    }
    return TelegramBotService.instance;
  }

  /**
   * Check if alerting is currently muted via Telegram /mute command
   */
  public isMuted(): boolean {
    return Date.now() < this.muteUntil;
  }

  public getMuteRemainingMinutes(): number {
    if (!this.isMuted()) return 0;
    return Math.ceil((this.muteUntil - Date.now()) / 60000);
  }

  /**
   * Start two-way polling loop
   */
  public startPolling(): void {
    if (this.isPolling) return;
    this.isPolling = true;
    this.pollLoop();
  }

  public stopPolling(): void {
    this.isPolling = false;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private async pollLoop(): Promise<void> {
    if (!this.isPolling) return;
    try {
      const db = this.getDb();
      const botToken = db?.settings?.notifications?.telegram?.botToken;
      const enabled = db?.settings?.notifications?.telegram?.enabled;

      if (botToken && enabled) {
        await this.fetchAndProcessUpdates(botToken);
      }
    } catch (_) {
      // Ignore network/polling hiccups
    }

    if (this.isPolling) {
      this.pollTimer = setTimeout(() => this.pollLoop(), 3000);
    }
  }

  /**
   * Fetch updates from Telegram Bot API with offset
   */
  private fetchAndProcessUpdates(botToken: string): Promise<void> {
    return new Promise((resolve) => {
      const offset = this.lastUpdateId ? `?offset=${this.lastUpdateId + 1}&timeout=5` : `?timeout=5`;
      const req = https.request(
        `https://api.telegram.org/bot${botToken}/getUpdates${offset}`,
        { method: "GET", timeout: 8000 },
        (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", async () => {
            try {
              if (res.statusCode === 200) {
                const data = JSON.parse(body);
                if (data.ok && Array.isArray(data.result)) {
                  for (const update of data.result) {
                    this.lastUpdateId = Math.max(this.lastUpdateId, update.update_id);
                    await this.handleUpdate(update, botToken);
                  }
                }
              }
            } catch (_) {}
            resolve();
          });
        }
      );

      req.on("error", () => resolve());
      req.on("timeout", () => { req.destroy(); resolve(); });
      req.end();
    });
  }

  /**
   * Process incoming command message from authorized user
   */
  private async handleUpdate(update: any, botToken: string): Promise<void> {
    const message = update.message || update.edited_message;
    if (!message || !message.text) return;

    const chatId = String(message.chat.id);
    const text = message.text.trim();
    const sender = message.from?.username || message.from?.first_name || "Admin";

    const db = this.getDb();
    const authorizedChatId = String(db?.settings?.notifications?.telegram?.chatId || "");

    // Security check: only respond if configured chatId matches or if authorizedChatId is empty
    if (authorizedChatId && chatId !== authorizedChatId) {
      return;
    }

    const parts = text.split(/\s+/);
    const command = parts[0].toLowerCase().split("@")[0]; // remove @botname if in group

    switch (command) {
      case "/start":
      case "/help":
        await this.sendReply(
          botToken,
          chatId,
          `🤖 *ServerGuard Interactive ChatOps*\n\n` +
          `Halo *${sender}*, berikut daftar perintah yang dapat digunakan:\n\n` +
          `• \`/status\` - Ringkasan kondisi seluruh server & node\n` +
          `• \`/ssl\` - Status masa berlaku seluruh sertifikat SSL\n` +
          `• \`/ping <host>\` - Uji ping real-time dari monitoring server\n` +
          `• \`/mute <menit>\` - Mute alarm notifikasi darurat sementara\n` +
          `• \`/unmute\` - Mengaktifkan kembali seluruh alarm\n` +
          `• \`/servers\` - Daftar IP & status masing-masing server\n` +
          `• \`/help\` - Tampilkan bantuan ini`
        );
        break;

      case "/status":
        await this.handleStatusCmd(botToken, chatId);
        break;

      case "/ssl":
        await this.handleSslCmd(botToken, chatId);
        break;

      case "/servers":
        await this.handleServersCmd(botToken, chatId);
        break;

      case "/ping":
        if (!parts[1]) {
          await this.sendReply(botToken, chatId, "⚠️ Format salah. Gunakan: `/ping <host/ip>`\nContoh: `/ping 192.168.6.91`");
        } else {
          await this.handlePingCmd(botToken, chatId, parts[1]);
        }
        break;

      case "/mute":
        const minutes = parseInt(parts[1], 10) || 30;
        this.muteUntil = Date.now() + minutes * 60 * 1000;
        await this.sendReply(
          botToken,
          chatId,
          `🔇 *Alarm Dimute*\nNotifikasi alarm darurat di-pause selama *${minutes} menit* (hingga ${new Date(this.muteUntil).toLocaleTimeString("id-ID")}).`
        );
        break;

      case "/unmute":
        this.muteUntil = 0;
        await this.sendReply(botToken, chatId, `🔔 *Alarm Diaktifkan Kembali*\nSeluruh notifikasi insiden server aktif normal.`);
        break;
    }
  }

  private async handleStatusCmd(botToken: string, chatId: string): Promise<void> {
    const db = this.getDb();
    const servers: Server[] = (db.servers || []).filter((s: Server) => !s.isInactive);

    const online = servers.filter((s) => s.status === "online");
    const offline = servers.filter((s) => s.status === "offline" || (s.status as any) === "down");
    const warning = servers.filter((s) => s.status === "warning");

    const avgLatency = servers.length > 0
      ? Math.round(servers.reduce((acc, s) => acc + (s.latency || 0), 0) / servers.length)
      : 0;

    let text = `📊 *ServerGuard System Status*\n━━━━━━━━━━━━━━━━━━\n` +
      `🖥 *Total Node:* ${servers.length}\n` +
      `🟢 *Normal / Up:* ${online.length}\n` +
      `⚠️ *Warning:* ${warning.length}\n` +
      `🔴 *Offline / Down:* ${offline.length}\n` +
      `⏱ *Rata-rata Latensi:* ${avgLatency} ms\n` +
      (this.isMuted() ? `🔇 *Status Alarm:* Muted (${this.getMuteRemainingMinutes()}m tersisa)\n` : `🔔 *Status Alarm:* Aktif\n`) +
      `━━━━━━━━━━━━━━━━━━\n`;

    if (offline.length > 0) {
      text += `\n🚨 *Node Bermasalah:*\n`;
      offline.forEach((s) => {
        text += `• \`${s.name}\` (${s.ip}) - *DOWN*\n`;
      });
    }

    await this.sendReply(botToken, chatId, text);
  }

  private async handleSslCmd(botToken: string, chatId: string): Promise<void> {
    const db = this.getDb();
    const servers: Server[] = (db.servers || []).filter((s: Server) => !s.isInactive && (s.hasSsl || s.sslExpiryDate));

    if (servers.length === 0) {
      await this.sendReply(botToken, chatId, "🔒 Tidak ada server HTTPS/SSL yang terdaftar.");
      return;
    }

    let text = `🔒 *Status Sertifikat SSL / TLS*\n━━━━━━━━━━━━━━━━━━\n`;
    servers.forEach((s) => {
      const days = s.sslDaysRemaining !== undefined ? s.sslDaysRemaining : 999;
      const emoji = days <= 0 ? "🚨" : days <= 7 ? "⚠️" : days <= 30 ? "🟡" : "🟢";
      text += `${emoji} *\`${s.name}\`* (${s.ip})\n` +
        `   ⏳ Sisa: ${days <= 0 ? "*KADALUARSA!*" : `*${days} hari*`} (Exp: \`${s.sslExpiryDate ? new Date(s.sslExpiryDate).toLocaleDateString("id-ID") : "N/A"}\`)\n`;
    });

    await this.sendReply(botToken, chatId, text);
  }

  private async handleServersCmd(botToken: string, chatId: string): Promise<void> {
    const db = this.getDb();
    const servers: Server[] = (db.servers || []).filter((s: Server) => !s.isInactive);

    let text = `🖥 *Daftar Server Terdaftar (${servers.length})*\n━━━━━━━━━━━━━━━━━━\n`;
    servers.slice(0, 20).forEach((s) => {
      const emoji = s.status === "online" ? "🟢" : s.status === "warning" ? "⚠️" : "🔴";
      text += `${emoji} \`${s.name}\` &bull; \`${s.ip}\` (${s.latency || 0}ms)\n`;
    });

    if (servers.length > 20) {
      text += `_...dan ${servers.length - 20} server lainnya._\n`;
    }

    await this.sendReply(botToken, chatId, text);
  }

  private async handlePingCmd(botToken: string, chatId: string, host: string): Promise<void> {
    const cleanHost = host.replace(/[^a-zA-Z0-9.-]/g, "");
    await this.sendReply(botToken, chatId, `⏱ Menjalankan ping ke \`${cleanHost}\`...`);

    const isWin = process.platform === "win32";
    const pingCmd = isWin ? `ping -n 3 -w 1000 ${cleanHost}` : `ping -c 3 -W 2 ${cleanHost}`;

    try {
      const { stdout } = await execPromise(pingCmd);
      await this.sendReply(
        botToken,
        chatId,
        `📡 *Hasil Ping: \`${cleanHost}\`*\n\`\`\`\n${stdout.substring(0, 1000)}\n\`\`\``
      );
    } catch (err: any) {
      await this.sendReply(
        botToken,
        chatId,
        `❌ *Ping Gagal ke \`${cleanHost}\`*\nHost tidak dapat dijangkau atau request timed out.`
      );
    }
  }

  private sendReply(botToken: string, chatId: string, text: string): Promise<void> {
    return new Promise((resolve) => {
      const postData = JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "Markdown"
      });

      const req = https.request(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(postData)
          },
          timeout: 8000
        },
        (res) => {
          res.resume();
          resolve();
        }
      );

      req.on("error", () => resolve());
      req.on("timeout", () => { req.destroy(); resolve(); });
      req.write(postData);
      req.end();
    });
  }
}
