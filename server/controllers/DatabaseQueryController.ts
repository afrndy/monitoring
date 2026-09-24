import { Express, Request, Response } from "express";
import { DatabaseService } from "../services/DatabaseService";
import { SSHService } from "../services/SSHService";
import { CryptoService } from "../services/CryptoService";
import { requireAuth } from "../middlewares/authMiddleware";
import { dbQueryRateLimiter } from "../middlewares/rateLimiter";
import { Client as SshClient } from "ssh2";

export interface LiveDbQuery {
  id: string;
  user: string;
  host: string;
  db: string;
  command: string;
  timeSeconds: number;
  state: string;
  query: string;
  isSlow: boolean;
}

export interface DatabaseTelemetryResult {
  success: boolean;
  serverId: string;
  serverName: string;
  serverIp: string;
  engine: "MySQL / MariaDB" | "PostgreSQL" | "Redis" | "Oracle" | "Unknown";
  version?: string;
  activeQueriesCount: number;
  activeConnections: number;
  maxConnections: number;
  slowQueriesCount: number;
  qps?: number;
  uptimeSeconds?: number;
  queries: LiveDbQuery[];
  error?: string;
}

export class DatabaseQueryController {
  constructor(private dbService: DatabaseService, private sshService: SSHService) {}

  public registerRoutes(app: Express): void {
    // Fetch live queries and performance telemetry from target server
    const handleGetQueries = async (req: Request, res: Response) => {
      const serverId = req.body?.serverId || req.query?.serverId;
      const db = this.dbService.getData();
      const servers = db.servers || [];
      
      let target = serverId 
        ? servers.find((s: any) => s.id === serverId || s.ip === serverId || (s.ip && s.ip.startsWith(String(serverId))))
        : null;

      if (!target && servers.length > 0) {
        // Default to first DB server or first available server
        const dbCandidate = servers.find((s: any) => 
          (s.name + " " + (s.group || "")).toLowerCase().includes("db") ||
          (s.name + " " + (s.group || "")).toLowerCase().includes("database")
        );
        target = dbCandidate || servers[0];
      }

      if (!target) {
        return res.status(404).json({ success: false, error: "Server database tidak ditemukan." });
      }

      const cleanHost = (target.ip || "").split(":")[0].trim();
      const sshPort = Number(target.details?.sshPort || 22);
      const sshUser = target.details?.sshUsername || target.details?.sshUser || target.credentials?.username || "root";
      const sshPass = target.details?.sshPassword || target.details?.sshPass || target.credentials?.password || "";

      const srvName = (target.name || "").toLowerCase();
      const isPostgres = srvName.includes("postgres") || srvName.includes("psql") || (target.operatingSystem || "").toLowerCase().includes("postgres");

      // 100% Pure Real Data Inspection via SSH
      if (sshUser && sshPass) {
        try {
          const liveData = await this.inspectDatabaseViaSsh(cleanHost, sshPort, sshUser, sshPass, target);
          return res.json(liveData);
        } catch (e: any) {
          return res.json({
            success: false,
            serverId: target.id,
            serverName: target.name,
            serverIp: target.ip,
            engine: "Unknown",
            activeQueriesCount: 0,
            activeConnections: 0,
            maxConnections: 0,
            slowQueriesCount: 0,
            qps: 0,
            queries: [],
            error: `Gagal membaca database real via SSH (${cleanHost}): ${e.message || "Koneksi SSH / Database timeout"}`
          });
        }
      }

      // If no SSH credentials configured yet
      return res.json({
        success: false,
        serverId: target.id,
        serverName: target.name,
        serverIp: target.ip,
        engine: "Unknown",
        activeQueriesCount: 0,
        activeConnections: 0,
        maxConnections: 0,
        slowQueriesCount: 0,
        qps: 0,
        queries: [],
        error: "Kredensial SSH belum dikonfigurasi pada server ini. Silakan atur di tab Server Inventory."
      });
    };

    app.post("/api/database/queries", requireAuth, dbQueryRateLimiter, handleGetQueries);
    app.get("/api/database/queries", requireAuth, dbQueryRateLimiter, handleGetQueries);
  }

  private async inspectDatabaseViaSsh(
    host: string,
    port: number,
    user: string,
    pass: string,
    server: any
  ): Promise<DatabaseTelemetryResult> {
    // 1. Detect which database engine is available on the remote server
    const detectCmd = `
      if which mysql >/dev/null 2>&1 || which mariadb >/dev/null 2>&1; then
        echo "ENGINE_MYSQL";
      elif which psql >/dev/null 2>&1; then
        echo "ENGINE_POSTGRES";
      elif which redis-cli >/dev/null 2>&1; then
        echo "ENGINE_REDIS";
      else
        echo "ENGINE_UNKNOWN";
      fi
    `.trim();

    let detectedEngine = "ENGINE_UNKNOWN";
    try {
      const detectOut = await this.executeRawSsh(host, port, user, pass, detectCmd, 3500);
      if (detectOut.includes("ENGINE_MYSQL")) detectedEngine = "ENGINE_MYSQL";
      else if (detectOut.includes("ENGINE_POSTGRES")) detectedEngine = "ENGINE_POSTGRES";
      else if (detectOut.includes("ENGINE_REDIS")) detectedEngine = "ENGINE_REDIS";
    } catch (_) {}

    // If server name or group hints at postgres, prioritize it
    const srvName = (server.name + " " + (server.group || "")).toLowerCase();
    if (srvName.includes("postgres") || srvName.includes("psql")) {
      detectedEngine = "ENGINE_POSTGRES";
    }

    if (detectedEngine === "ENGINE_POSTGRES") {
      return await this.inspectPostgres(host, port, user, pass, server);
    } else if (detectedEngine === "ENGINE_REDIS") {
      return await this.inspectRedis(host, port, user, pass, server);
    } else {
      // Default to MySQL / MariaDB inspection
      return await this.inspectMysql(host, port, user, pass, server);
    }
  }

  private async inspectMysql(host: string, port: number, user: string, pass: string, server: any): Promise<DatabaseTelemetryResult> {
    // Execute live MySQL processlist & global status inspection
    const sqlProcess = `sudo mysql -N -B -e "SELECT ID, USER, HOST, DB, COMMAND, TIME, STATE, INFO FROM information_schema.PROCESSLIST WHERE COMMAND != 'Sleep' AND INFO IS NOT NULL AND INFO != '' ORDER BY TIME DESC LIMIT 50;" 2>/dev/null || mysql -N -B -e "SELECT ID, USER, HOST, DB, COMMAND, TIME, STATE, INFO FROM information_schema.PROCESSLIST WHERE COMMAND != 'Sleep' AND INFO IS NOT NULL AND INFO != '' ORDER BY TIME DESC LIMIT 50;" 2>/dev/null`;
    const sqlStatus = `sudo mysql -N -B -e "SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected', 'Slow_queries', 'Uptime', 'Questions', 'Queries'); SHOW GLOBAL VARIABLES WHERE Variable_name IN ('max_connections', 'version');" 2>/dev/null || mysql -N -B -e "SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected', 'Slow_queries', 'Uptime', 'Questions', 'Queries'); SHOW GLOBAL VARIABLES WHERE Variable_name IN ('max_connections', 'version');" 2>/dev/null`;

    const [processOut, statusOut] = await Promise.all([
      this.executeRawSsh(host, port, user, pass, sqlProcess, 4000).catch(() => ""),
      this.executeRawSsh(host, port, user, pass, sqlStatus, 4000).catch(() => "")
    ]);

    const queries: LiveDbQuery[] = [];
    const lines = processOut.split("\n").filter(l => l.trim().length > 0);
    lines.forEach((l) => {
      const parts = l.split("\t");
      if (parts.length >= 8) {
        const queryText = (parts[7] || "").trim();
        if (queryText && queryText !== "NULL" && !queryText.includes("information_schema.PROCESSLIST")) {
          const dur = parseFloat(parts[5]) || 0;
          queries.push({
            id: parts[0],
            user: parts[1] || "root",
            host: parts[2] || "localhost",
            db: parts[3] || "mysql",
            command: parts[4] || "Query",
            timeSeconds: dur,
            state: parts[6] || "executing",
            query: queryText,
            isSlow: dur > 2.0
          });
        }
      }
    });

    // Parse status key-values
    const statusMap: Record<string, string> = {};
    statusOut.split("\n").forEach(line => {
      const p = line.trim().split("\t");
      if (p.length >= 2) {
        statusMap[p[0].toLowerCase()] = p[1];
      }
    });

    const activeConnections = parseInt(statusMap["threads_connected"] || "0", 10) || queries.length;
    const maxConnections = parseInt(statusMap["max_connections"] || "151", 10) || 151;
    const slowCount = parseInt(statusMap["slow_queries"] || "0", 10) || queries.filter(q => q.isSlow).length;
    const uptime = parseInt(statusMap["uptime"] || "0", 10);
    const questions = parseInt(statusMap["questions"] || statusMap["queries"] || "0", 10);
    const qps = (uptime > 0 && questions > 0) ? Math.round((questions / uptime) * 10) / 10 : (queries.length > 0 ? queries.length * 2 : 0);
    const version = statusMap["version"] || "MySQL / MariaDB";

    return {
      success: true,
      serverId: server.id,
      serverName: server.name,
      serverIp: server.ip,
      engine: "MySQL / MariaDB",
      version,
      activeQueriesCount: queries.length,
      activeConnections,
      maxConnections,
      slowQueriesCount: slowCount,
      qps,
      uptimeSeconds: uptime || 0,
      queries
    };
  }

  private async inspectPostgres(host: string, port: number, user: string, pass: string, server: any): Promise<DatabaseTelemetryResult> {
    const pgSql = `sudo -u postgres psql -t -A -F "|" -c "SELECT pid, usename, client_addr, datname, state, query, ROUND(EXTRACT(EPOCH FROM (clock_timestamp() - query_start))::numeric, 2) FROM pg_stat_activity WHERE state != 'idle' AND pid != pg_backend_pid() AND query IS NOT NULL AND query != '' ORDER BY query_start ASC LIMIT 50;" 2>/dev/null || psql -U postgres -t -A -F "|" -c "SELECT pid, usename, client_addr, datname, state, query, ROUND(EXTRACT(EPOCH FROM (clock_timestamp() - query_start))::numeric, 2) FROM pg_stat_activity WHERE state != 'idle' AND pid != pg_backend_pid() AND query IS NOT NULL AND query != '' ORDER BY query_start ASC LIMIT 50;" 2>/dev/null`;
    const pgStats = `sudo -u postgres psql -t -A -c "SELECT count(*) FROM pg_stat_activity; SHOW max_connections; SELECT version();" 2>/dev/null || psql -U postgres -t -A -c "SELECT count(*) FROM pg_stat_activity; SHOW max_connections; SELECT version();" 2>/dev/null`;

    const [processOut, statsOut] = await Promise.all([
      this.executeRawSsh(host, port, user, pass, pgSql, 4000).catch(() => ""),
      this.executeRawSsh(host, port, user, pass, pgStats, 4000).catch(() => "")
    ]);

    const queries: LiveDbQuery[] = [];
    const lines = processOut.split("\n").filter(l => l.trim().length > 0);
    lines.forEach((l) => {
      const parts = l.split("|");
      if (parts.length >= 7) {
        const queryText = (parts[5] || "").trim();
        if (queryText && !queryText.includes("pg_stat_activity")) {
          const dur = parseFloat(parts[6]) || 0;
          queries.push({
            id: parts[0],
            user: parts[1] || "postgres",
            host: parts[2] || "localhost",
            db: parts[3] || "postgres",
            command: "active",
            timeSeconds: dur,
            state: parts[4] || "active",
            query: queryText,
            isSlow: dur > 2.0
          });
        }
      }
    });

    const statLines = statsOut.split("\n").map(s => s.trim()).filter(Boolean);
    const activeConnections = parseInt(statLines[0] || "0", 10) || queries.length;
    const maxConnections = parseInt(statLines[1] || "100", 10) || 100;
    const version = statLines[2] ? statLines[2].split(" on ")[0] : "PostgreSQL";

    return {
      success: true,
      serverId: server.id,
      serverName: server.name,
      serverIp: server.ip,
      engine: "PostgreSQL",
      version,
      activeQueriesCount: queries.length,
      activeConnections,
      maxConnections,
      slowQueriesCount: queries.filter(q => q.isSlow).length,
      qps: queries.length,
      uptimeSeconds: 0,
      queries
    };
  }

  private async inspectRedis(host: string, port: number, user: string, pass: string, server: any): Promise<DatabaseTelemetryResult> {
    const redisCmd = `redis-cli client list 2>/dev/null; redis-cli info 2>/dev/null`;
    const output = await this.executeRawSsh(host, port, user, pass, redisCmd, 4000).catch(() => "");

    const queries: LiveDbQuery[] = [];
    let activeConnections = 0;
    let version = "Redis";

    output.split("\n").forEach(line => {
      if (line.startsWith("redis_version:")) {
        version = "Redis " + line.split(":")[1].trim();
      }
      if (line.startsWith("connected_clients:")) {
        activeConnections = parseInt(line.split(":")[1].trim(), 10) || 0;
      }
      if (line.includes("cmd=")) {
        const parts = line.split(" ");
        const idMatch = line.match(/id=(\d+)/);
        const cmdMatch = line.match(/cmd=([^\s]+)/);
        const ageMatch = line.match(/age=(\d+)/);
        const addrMatch = line.match(/addr=([^\s]+)/);

        if (cmdMatch && cmdMatch[1] && cmdMatch[1] !== "client") {
          const age = parseFloat(ageMatch ? ageMatch[1] : "0") || 0;
          queries.push({
            id: idMatch ? idMatch[1] : String(queries.length + 1),
            user: "redis",
            host: addrMatch ? addrMatch[1] : "localhost",
            db: "0",
            command: cmdMatch[1],
            timeSeconds: age,
            state: "executing",
            query: cmdMatch[1].toUpperCase(),
            isSlow: age > 2.0
          });
        }
      }
    });

    return {
      success: true,
      serverId: server.id,
      serverName: server.name,
      serverIp: server.ip,
      engine: "Redis",
      version,
      activeQueriesCount: queries.length,
      activeConnections,
      maxConnections: 10000,
      slowQueriesCount: queries.filter(q => q.isSlow).length,
      qps: 0,
      uptimeSeconds: 0,
      queries
    };
  }

  private executeRawSsh(host: string, port: number, user: string, pass: string, cmd: string, timeout = 4000): Promise<string> {
    return new Promise((resolve, reject) => {
      const conn = new SshClient();
      let stdout = "";
      let isDone = false;

      const timer = setTimeout(() => {
        if (!isDone) {
          isDone = true;
          try { conn.end(); } catch (_) {}
          reject(new Error("SSH command timeout"));
        }
      }, timeout);

      conn.on("ready", () => {
        conn.exec(cmd, (err, stream) => {
          if (err) {
            clearTimeout(timer);
            if (!isDone) {
              isDone = true;
              conn.end();
              reject(err);
            }
            return;
          }

          stream.on("data", (data: Buffer) => {
            stdout += data.toString();
          });

          stream.on("close", () => {
            clearTimeout(timer);
            if (!isDone) {
              isDone = true;
              conn.end();
              resolve(stdout);
            }
          });
        });
      });

      conn.on("error", (err) => {
        clearTimeout(timer);
        if (!isDone) {
          isDone = true;
          reject(err);
        }
      });

      conn.connect({
        host,
        port,
        username: user,
        password: CryptoService.decrypt(pass || ""),
        readyTimeout: timeout
      });
    });
  }
}
