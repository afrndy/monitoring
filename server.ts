import express from "express";
import path from "path";
import fs from "fs";
import { exec, spawn } from "child_process";
import { promisify } from "util";
const execPromise = promisify(exec);
import net from "net";
import dgram from "dgram";
import os from "os";
import http from "http";
import tls from "tls";
import crypto from "crypto";
import { createRequire } from "module";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import { Server, ServerLog, CronJob, SyncTask, SyncHistoryLog, ExclusionRequest, AuditLog, AppUser, CustomGroup, OperatingSystem, DowntimeHistory } from "./src/types";

const customRequire = typeof require !== "undefined" ? require : createRequire(import.meta?.url || path.resolve("server.ts"));
const GuacamoleLite = customRequire("guacamole-lite");
const Crypt = customRequire("guacamole-lite/lib/Crypt.js");
const GUAC_KEY = "12345678901234567890123456789012";
const guacCrypt = new Crypt("AES-256-CBC", GUAC_KEY);

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "db.json");

// API Configuration for Agent Installation
const API_ID = process.env.API_ID || "serverguard-agent";
const API_KEY = process.env.API_KEY || "your-secure-api-key-change-in-production";
const MONITORING_SERVER_IP = process.env.MONITORING_SERVER_IP || "192.168.6.91";

// Middleware
app.use(express.json());

const getAuditUser = (req: express.Request): string => {
  return (req.headers['x-user-name'] as string) || "System Admin";
};

// Helper untuk membunuh seluruh process group secara tuntas (Mencegah Zombie)
function killProcessGroup(proc: any) {
  if (!proc || !proc.pid) return;
  try {
    process.kill(-proc.pid, "SIGKILL");
  } catch (_) {
    try {
      proc.kill("SIGKILL");
    } catch (__) {}
  }
}

// Initial database seed if file doesn't exist
const DEFAULT_SERVERS: Server[] = [
  {
    id: "srv-1",
    name: "Monitoring Web App",
    ip: "127.0.0.1:3000",
    group: "Application",
    monitoringType: "ping",
    status: "online",
    latency: 5,
    cpu: 2,
    ram: 20,
    disk: 15,
    sla: 99.99,
    lastChecked: new Date().toISOString(),
    details: { pingPackets: 4 }
  },
  {
    id: "srv-2",
    name: "PostgreSQL Database",
    ip: "127.0.0.1:5432",
    group: "Database",
    monitoringType: "ping",
    status: "online",
    latency: 1,
    cpu: 1,
    ram: 10,
    disk: 35,
    sla: 99.99,
    lastChecked: new Date().toISOString(),
    details: { pingPackets: 4 }
  },
  {
    id: "srv-3",
    name: "Redis Cache",
    ip: "127.0.0.1:6379",
    group: "Database",
    monitoringType: "ping",
    status: "online",
    latency: 1,
    cpu: 1,
    ram: 5,
    disk: 5,
    sla: 99.99,
    lastChecked: new Date().toISOString(),
    details: { pingPackets: 4 }
  },
  {
    id: "srv-4",
    name: "Palmr Service",
    ip: "127.0.0.1:5487",
    group: "Middleware",
    monitoringType: "ping",
    status: "online",
    latency: 2,
    cpu: 1,
    ram: 12,
    disk: 10,
    sla: 99.99,
    lastChecked: new Date().toISOString(),
    details: { pingPackets: 4 }
  },
  {
    id: "srv-5",
    name: "RClone Storage / SFTP Target",
    ip: "127.0.0.1:5572",
    group: "Backup",
    monitoringType: "ping",
    status: "online",
    latency: 3,
    cpu: 1,
    ram: 8,
    disk: 40,
    sla: 99.99,
    lastChecked: new Date().toISOString(),
    details: { pingPackets: 4 }
  }
];

const DEFAULT_CRONS: CronJob[] = [];
const DEFAULT_SYNCS: SyncTask[] = [];

interface DBState {
  servers: Server[];
  crons: CronJob[];
  syncs: SyncTask[];
  logs: ServerLog[];
  syncHistories: SyncHistoryLog[];
  exclusionRequests: ExclusionRequest[];
  auditLogs: AuditLog[];
  users: AppUser[];
  groups: CustomGroup[];
  operatingSystems?: OperatingSystem[];
  downtimeHistories?: DowntimeHistory[];
  bandwidthHistory?: any[];
}

let memoryDB: DBState | null = null;

function getDB(): DBState {
  if (memoryDB) return memoryDB;
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      memoryDB = JSON.parse(content);
      return memoryDB!;
    }
  } catch (err) {
    console.error("Error reading database file, using default data", err);
  }

  const initialDB: DBState = {
    servers: DEFAULT_SERVERS,
    crons: DEFAULT_CRONS,
    syncs: DEFAULT_SYNCS,
    logs: [],
    syncHistories: [],
    exclusionRequests: [],
    auditLogs: [],
    users: [
      {
        id: "usr-1",
        name: "afriliandy",
        username: "afri.liandy",
        email: "afri.liandy@lpdb.id",
        role: "admin",
        jabatan: "staf",
        password: "Lpdb@2026",
        createdAt: new Date().toISOString()
      }
    ],
    groups: [
      { id: "grp-1", name: "Database Cluster", description: "Cluster database PostgreSQL / MySQL", createdAt: new Date().toISOString() },
      { id: "grp-2", name: "Development", description: "Development sandbox server cluster", createdAt: new Date().toISOString() }
    ],
    downtimeHistories: []
  };
  memoryDB = initialDB;
  saveDB(initialDB, true);
  return initialDB;
}

let saveDebounceTimer: NodeJS.Timeout | null = null;

function saveDBImmediate(data: DBState) {
  memoryDB = data;
  try {
    // create a timestamped backup of the existing db.json before overwriting
    try {
      if (fs.existsSync(DB_FILE)) {
        fs.mkdirSync(path.join(process.cwd(), "backups"), { recursive: true });
        const ts = new Date().toISOString().replace(/:/g, "-");
        const backupPath = path.join(process.cwd(), "backups", `db.json.${ts}.bak`);
        fs.copyFileSync(DB_FILE, backupPath);
      }
    } catch (bkErr) {
      console.warn("Failed to create db.json backup before write", bkErr);
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing database file", err);
  }
}

function saveDB(data: DBState, forceImmediate = false) {
  memoryDB = data;
  if (forceImmediate) {
    if (saveDebounceTimer) {
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = null;
    }
    saveDBImmediate(data);
    return;
  }
  if (!saveDebounceTimer) {
    saveDebounceTimer = setTimeout(() => {
      saveDebounceTimer = null;
      if (memoryDB) saveDBImmediate(memoryDB);
    }, 2000);
  }
}

let db = getDB();

// -----------------------------------------------------
// Port and Ping Check Utilities
// -----------------------------------------------------
function checkPort(port: number, host: string = "127.0.0.1"): Promise<number> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on("connect", () => {
      const latency = Date.now() - start;
      socket.destroy();
      resolve(latency);
    });
    socket.on("error", () => {
      socket.destroy();
      resolve(-1);
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve(-1);
    });
    socket.connect(port, host);
  });
}

function pingHostDetails(host: string): Promise<{ isOnline: boolean; latency: number }> {
  return new Promise((resolve) => {
    const cleanHost = host.split(":")[0];
    exec(`ping -c 1 -W 1 ${cleanHost}`, (error, stdout) => {
      if (error || !stdout || stdout.includes("100% packet loss") || stdout.includes("100% loss") || stdout.includes("Unreachable")) {
        return resolve({ isOnline: false, latency: 0 });
      }
      const matchAvg = stdout.match(/time=([\d.]+)\s*ms/i) || stdout.match(/rtt [^=]+=\s*[\d.]+\/([\d.]+)\//i);
      if (matchAvg && matchAvg[1]) {
        const parsedMs = parseFloat(matchAvg[1]);
        if (!isNaN(parsedMs) && parsedMs > 0) {
          return resolve({ isOnline: true, latency: Math.max(0.1, Math.round(parsedMs * 10) / 10) });
        }
      }
      resolve({ isOnline: true, latency: 2 });
    });
  });
}

// -----------------------------------------------------
// SSH Continuous Stream Manager (Fixed Zombie & CPU Loop)
// -----------------------------------------------------
interface ActiveSshStream {
  serverId: string;
  ip: string;
  proc: any;
  reconnectTimer?: NodeJS.Timeout;
  stopped: boolean;
}

class SshLogStreamManager {
  private activeStreams: Map<string, ActiveSshStream> = new Map();
  private reconnectAttempts: Map<string, number> = new Map();

  private detectLogLevel(line: string): "INFO" | "WARN" | "ERROR" | "CRITICAL" {
    const upper = line.toUpperCase();
    if (upper.includes("CRITICAL") || upper.includes("CRIT") || upper.includes("FATAL")) return "CRITICAL";
    if (upper.includes("ERROR") || upper.includes("FAIL") || upper.includes("FAILED")) return "ERROR";
    if (upper.includes("WARN") || upper.includes("WARNING")) return "WARN";
    return "INFO";
  }

  private parseLogLine(srv: Server, cleanIp: string, rawLine: string) {
    const trimmed = rawLine.trim();
    if (!trimmed) return null;
    let rawIso: string | undefined;
    let messageText = trimmed;
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[+-]\d{2}:?\d{2}|Z)?)\s+(\S+)\s+(.*)$/);
    if (isoMatch) {
      rawIso = isoMatch[1];
      messageText = `${isoMatch[2]} ${isoMatch[3]}`;
    }
    return {
      timestamp: new Date().toLocaleTimeString("id-ID"),
      server_name: `${srv.name} ${cleanIp}`,
      ip_address: cleanIp,
      protocol: "SSH JOURNAL REMOTE",
      level: this.detectLogLevel(trimmed),
      message: messageText,
      raw_iso: rawIso || new Date().toISOString(),
      server_id: srv.id
    };
  }

  public startServerStream(srv: Server) {
    const cleanIp = (srv.ip || "").split(":")[0].trim();
    if (!cleanIp || this.activeStreams.has(srv.id)) return;
    if ((this.reconnectAttempts.get(srv.id) || 0) > 3) return;

    const isLocalhost = cleanIp === "127.0.0.1" || cleanIp === "localhost";
    const hasRealPass = Boolean(srv.details?.sshPass || srv.details?.sshPassword || srv.credentials?.password);
    if (!isLocalhost && !hasRealPass) return;

    const sshPort = srv.details?.sshPort || 22;
    const sshUser = (srv.details?.sshUser || srv.details?.sshUsername || srv.credentials?.username || "monitoring").replace(/[^a-zA-Z0-9_-]/g, "");
    const sshPass = (srv.details?.sshPass || srv.details?.sshPassword || srv.credentials?.password || "").replace(/['"\\]/g, "");
    const remoteCmd = `sudo journalctl -f -n 25 --no-pager --output=short-iso`;

    let spawnCmd = "stdbuf";
    let spawnArgs = isLocalhost
      ? ["-oL", "-eL", "sudo", "journalctl", "-f", "-n", "25", "--no-pager", "--output=short-iso"]
      : ["-oL", "-eL", "sshpass", "-p", sshPass, "ssh", "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=5", "-p", String(sshPort), `${sshUser}@${cleanIp}`, remoteCmd];

    let proc: any = null;
    try {
      // PENTING: detached: true untuk isolasi process group
      proc = spawn(spawnCmd, spawnArgs, {
        detached: true,
        env: { ...process.env, TERM: "dumb" }
      });
    } catch (err: any) {
      this.scheduleReconnect(srv);
      return;
    }

    this.activeStreams.set(srv.id, { serverId: srv.id, ip: cleanIp, proc, stopped: false });

    let lineBuffer = "";
    proc.stdout?.on("data", (chunk: Buffer) => {
      lineBuffer += chunk.toString("utf-8");
      const lines = lineBuffer.split("\n");
      lineBuffer = lines.pop() || "";
      for (const line of lines) {
        const parsed = this.parseLogLine(srv, cleanIp, line);
        if (parsed) broadcastLogStream(parsed);
      }
    });

    proc.on("close", () => {
      const rec = this.activeStreams.get(srv.id);
      if (rec && !rec.stopped) this.scheduleReconnect(srv);
    });

    proc.on("error", () => {
      const rec = this.activeStreams.get(srv.id);
      if (rec && !rec.stopped) this.scheduleReconnect(srv);
    });
  }

  private scheduleReconnect(srv: Server) {
    const existing = this.activeStreams.get(srv.id);
    if (existing) {
      if (existing.reconnectTimer) clearTimeout(existing.reconnectTimer);
      if (existing.proc) killProcessGroup(existing.proc);
    }

    const attempts = (this.reconnectAttempts.get(srv.id) || 0) + 1;
    this.reconnectAttempts.set(srv.id, attempts);
    if (attempts > 3) {
      this.activeStreams.delete(srv.id);
      return;
    }

    const timer = setTimeout(() => {
      const currentDB = getDB();
      const currentSrv = currentDB.servers.find(s => s.id === srv.id);
      if (currentSrv && !currentSrv.isInactive && currentSrv.status !== "offline") {
        this.activeStreams.delete(srv.id);
        this.startServerStream(currentSrv);
      }
    }, 45000); // Backoff 45 detik agar CPU tidak spike

    this.activeStreams.set(srv.id, {
      serverId: srv.id,
      ip: srv.ip,
      proc: null,
      reconnectTimer: timer,
      stopped: false
    });
  }

  public stopServerStream(serverId: string) {
    const rec = this.activeStreams.get(serverId);
    if (rec) {
      rec.stopped = true;
      if (rec.reconnectTimer) clearTimeout(rec.reconnectTimer);
      if (rec.proc) killProcessGroup(rec.proc);
      this.activeStreams.delete(serverId);
      this.reconnectAttempts.delete(serverId);
    }
  }

  public syncConnectedServers() {
    try {
      const dbData = getDB();
      const connectedServers = dbData.servers.filter(s =>
        !s.isInactive && s.status !== "offline" && s.ip &&
        (s.ip.startsWith("127.") || s.ip === "localhost" || (s.is_ssh_active && Boolean(s.details?.sshPass || s.credentials?.password)))
      ).slice(0, 10);

      const connectedIds = new Set(connectedServers.map(s => s.id));
      for (const [srvId] of this.activeStreams.entries()) {
        if (!connectedIds.has(srvId)) this.stopServerStream(srvId);
      }
      for (const srv of connectedServers) {
        this.startServerStream(srv);
      }
    } catch (_) {}
  }
}

const sshLogStreamManager = new SshLogStreamManager();

// Log Pruning & SSE Stream Helper
function pruneLogsPerServer(logs: ServerLog[], maxPerServer: number = 300): ServerLog[] {
  if (!logs || !Array.isArray(logs)) return [];
  const logsByServer = new Map<string, ServerLog[]>();
  for (const log of logs) {
    const key = log.serverId || log.ipAddress || "general";
    if (!logsByServer.has(key)) logsByServer.set(key, []);
    logsByServer.get(key)!.push(log);
  }
  const result: ServerLog[] = [];
  for (const [, list] of logsByServer) {
    list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    result.push(...list.slice(0, maxPerServer));
  }
  return result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

const sseLogClients = new Set<express.Response>();

const broadcastLogStream = (logObj: any) => {
  const sseData = `data: ${JSON.stringify(logObj)}\n\n`;
  for (const client of sseLogClients) {
    try { client.write(sseData); } catch (_) { sseLogClients.delete(client); }
  }
};

// -----------------------------------------------------
// In-Flight Guarded updateSystemMetrics
// -----------------------------------------------------
let isUpdatingMetrics = false;

async function updateSystemMetrics() {
  if (isUpdatingMetrics) return;
  isUpdatingMetrics = true;

  try {
    const currentDB = getDB();
    for (const srv of currentDB.servers) {
      if (srv.isInactive) continue;
      const cleanHost = srv.ip.split(":")[0];
      const ping = await pingHostDetails(cleanHost);
      srv.status = ping.isOnline ? "online" : "offline";
      srv.latency = ping.latency;
      srv.lastChecked = new Date().toISOString();
      if (!srv.ping_history) srv.ping_history = [];
      srv.ping_history = [...srv.ping_history, ping.isOnline].slice(-15);
    }
    saveDB(currentDB);
  } catch (err) {
    console.error("[METRICS ERROR]", err);
  } finally {
    isUpdatingMetrics = false;
  }
}

// Menjalankan pengecekan secara aman
updateSystemMetrics();
setInterval(updateSystemMetrics, 15000);

sshLogStreamManager.syncConnectedServers();
setInterval(() => {
  sshLogStreamManager.syncConnectedServers();
}, 60000);

// -----------------------------------------------------
// Server API Routes
// -----------------------------------------------------
app.get("/api/servers", (req, res) => res.json(getDB().servers));
app.get("/servers", (req, res) => res.json(getDB().servers));
// Backwards-compatible routes (some frontends call endpoints without /api prefix)
app.get("/api/logs", (req, res) => res.json(getDB().logs));
app.get("/logs", (req, res) => res.json(getDB().logs));
app.get("/api/logs/stream", (req, res) => {
  // delegate to same SSE handler as /api/logs/stream defined below
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.write(": connected\n\n");
  sseLogClients.add(res);
  req.on("close", () => sseLogClients.delete(res));
});
app.get("/api/users", (req, res) => res.json(getDB().users));
app.get("/users", (req, res) => res.json(getDB().users));
app.get("/api/groups", (req, res) => res.json(getDB().groups));
app.get("/groups", (req, res) => res.json(getDB().groups));
app.get("/api/os", (req, res) => res.json(getDB().operatingSystems || []));
app.get("/os", (req, res) => res.json(getDB().operatingSystems || []));
// Crons API
app.get("/api/crons", (req, res) => res.json(getDB().crons || []));
app.get("/crons", (req, res) => res.json(getDB().crons || []));
app.post("/api/crons", (req, res) => {
  try {
    const db = getDB(); db.crons = db.crons || []; const id = `cron-${Date.now()}`; const c = { id, serverId: req.body?.serverId || '', serverName: req.body?.serverName || '', name: req.body?.name || 'cron', schedule: req.body?.schedule || '* * * * *', lastRun: new Date().toISOString(), status: 'idle', duration: 0, output: '' }; db.crons.push(c); saveDB(db,true); return res.status(201).json(c);
  } catch (err) { return res.status(500).json({ error: 'Failed to create cron' }); }
});
app.post("/api/crons/:id/trigger", (req, res) => { try { const db = getDB(); const id = req.params.id; const cron = (db.crons||[]).find(x=>x.id===id); if (!cron) return res.status(404).json({error:'Not found'}); cron.lastRun = new Date().toISOString(); cron.status = 'running'; cron.output = 'Triggered (simulated)'; saveDB(db,true); return res.json({ message: 'Triggered', id }); } catch (err) { return res.status(500).json({ error: 'Failed to trigger' }); } });

// Servers CRUD
app.post("/api/servers", (req, res) => {
  try {
    const db = getDB();
    const body = req.body || {};
    const id = `srv-${Date.now()}`;
    const newSrv = {
      id,
      name: body.name || `Server ${id}`,
      ip: body.ip || "0.0.0.0",
      group: body.group || "Ungrouped",
      monitoringType: body.monitoringType || "ping",
      status: body.status || "online",
      latency: body.latency || 0,
      cpu: body.cpu || 0,
      ram: body.ram || 0,
      disk: body.disk || 0,
      sla: body.sla || 100,
      lastChecked: new Date().toISOString(),
      details: body.details || {},
    };
    db.servers = db.servers || [];
    db.servers.push(newSrv);
    saveDB(db, true);
    return res.status(201).json(newSrv);
  } catch (err) {
    return res.status(500).json({ error: "Failed to create server" });
  }
});
app.put("/api/servers/:id", (req, res) => {
  try {
    const db = getDB();
    const id = req.params.id;
    const idx = (db.servers || []).findIndex(s => s.id === id);
    if (idx === -1) return res.status(404).json({ error: "Not found" });
    db.servers[idx] = { ...db.servers[idx], ...(req.body || {}) };
    saveDB(db, true);
    return res.json(db.servers[idx]);
  } catch (err) { return res.status(500).json({ error: "Failed to update server" }); }
});
app.delete("/api/servers/:id", (req, res) => {
  try {
    const db = getDB();
    const id = req.params.id;
    db.servers = (db.servers || []).filter(s => s.id !== id);
    saveDB(db, true);
    return res.json({ success: true, deletedId: id });
  } catch (err) { return res.status(500).json({ error: "Failed to delete server" }); }
});
app.post("/api/servers/:id/status", (req, res) => {
  try {
    const db = getDB();
    const id = req.params.id;
    const srv = (db.servers || []).find(s => s.id === id);
    if (!srv) return res.status(404).json({ error: "Not found" });
    srv.status = req.body?.status || srv.status;
    saveDB(db, true);
    return res.json(srv);
  } catch (err) { return res.status(500).json({ error: "Failed to update status" }); }
});
app.post("/api/servers/:id/comment", (req, res) => {
  try {
    const db = getDB();
    const id = req.params.id;
    const srv = (db.servers || []).find(s => s.id === id);
    if (!srv) return res.status(404).json({ error: "Not found" });
    srv.incidentComment = req.body?.comment || srv.incidentComment;
    saveDB(db, true);
    return res.json({ success: true, server: srv });
  } catch (err) { return res.status(500).json({ error: "Failed to update comment" }); }
});

// Logs
app.post("/api/logs", (req, res) => {
  try {
    const db = getDB();
    db.logs = db.logs || [];
    const id = `log-${Date.now()}`;
    const entry = { id, timestamp: new Date().toISOString(), ...(req.body || {}) };
    db.logs.unshift(entry);
    saveDB(db, true);
    return res.status(201).json(entry);
  } catch (err) { return res.status(500).json({ error: "Failed to create log" }); }
});

// Users CRUD
app.post("/api/users", (req, res) => {
  try {
    const db = getDB();
    const id = `usr-${Date.now()}`;
    const user = { id, createdAt: new Date().toISOString(), ...(req.body || {}) };
    db.users = db.users || [];
    db.users.push(user);
    saveDB(db, true);
    return res.status(201).json(user);
  } catch (err) { return res.status(500).json({ error: "Failed to create user" }); }
});
app.put("/api/users/:id", (req, res) => {
  try {
    const db = getDB();
    const id = req.params.id;
    const idx = (db.users || []).findIndex(u => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "Not found" });
    db.users[idx] = { ...db.users[idx], ...(req.body || {}) };
    saveDB(db, true);
    return res.json(db.users[idx]);
  } catch (err) { return res.status(500).json({ error: "Failed to update user" }); }
});
app.delete("/api/users/:id", (req, res) => {
  try { const db = getDB(); const id = req.params.id; db.users = (db.users||[]).filter(u => u.id !== id); saveDB(db, true); return res.json({ success: true, deletedId: id }); } catch (err) { return res.status(500).json({ error: "Failed to delete user" }); }
});

// Groups CRUD
app.post("/api/groups", (req, res) => { try { const db = getDB(); const id = `grp-${Date.now()}`; const g = { id, createdAt: new Date().toISOString(), ...(req.body||{}) }; db.groups = db.groups||[]; db.groups.push(g); saveDB(db, true); return res.status(201).json(g); } catch (err) { return res.status(500).json({ error: 'Failed to create group' }); } });
app.put("/api/groups/:id", (req, res) => { try { const db = getDB(); const id = req.params.id; const idx = (db.groups||[]).findIndex(x=>x.id===id); if (idx===-1) return res.status(404).json({error:'Not found'}); db.groups[idx] = { ...db.groups[idx], ...(req.body||{}) }; saveDB(db,true); return res.json(db.groups[idx]); } catch (err) { return res.status(500).json({ error: 'Failed to update group' }); } });
app.delete("/api/groups/:id", (req, res) => { try { const db = getDB(); const id = req.params.id; db.groups = (db.groups||[]).filter(x=>x.id!==id); saveDB(db,true); return res.json({success:true, deletedId:id}); } catch (err) { return res.status(500).json({ error: 'Failed to delete group' }); } });

// Syncs + logs and exclusions
app.get('/api/syncs', (req,res)=> res.json(getDB().syncs || []));
app.post('/api/syncs', (req,res)=>{ try { const db = getDB(); db.syncs = db.syncs || []; const id = `sync-${Date.now()}`; const s = { id, name: req.body?.name || 'sync', sourceServerId: req.body?.sourceServerId||'', sourceServerName:'', targetServerId: req.body?.targetServerId||'', targetServerName:'', syncType: req.body?.syncType||'full', selectedTables: req.body?.selectedTables||[], status:'idle', lastSyncTime: new Date().toISOString(), totalSyncedRows:0, active:true, sourceDataCount:{}, targetDataCount:{} }; db.syncs.push(s); saveDB(db,true); return res.status(201).json(s); } catch (err) { return res.status(500).json({ error: 'Failed to create sync' }); } });
app.post('/api/syncs/:id/toggle', (req,res)=>{ try { const db=getDB(); const id=req.params.id; const s=(db.syncs||[]).find(x=>x.id===id); if(!s) return res.status(404).json({error:'Not found'}); s.active = !s.active; saveDB(db,true); return res.json(s); } catch(err){ return res.status(500).json({error:'Failed to toggle'}); } });
app.post('/api/syncs/:id/simulate', (req,res)=>{ try { const db=getDB(); const id=req.params.id; const s=(db.syncs||[]).find(x=>x.id===id); if(!s) return res.status(404).json({error:'Not found'}); const logId = `synclog-${Date.now()}`; const log = { id: logId, syncTaskId: id, syncTaskName: s.name, timestamp: new Date().toISOString(), operation: req.body?.operation || 'info', tableName: req.body?.table || '', affectedRows: req.body?.affectedRows || 0, message:'Simulated', status:'success' }; db.syncHistories = db.syncHistories || []; db.syncHistories.push(log); saveDB(db,true); return res.json({ success:true, sync:s, log }); } catch(err){ return res.status(500).json({ error:'Failed to simulate' }); } });
app.post('/api/syncs/:id/force-sync', (req,res)=>{ try { const db=getDB(); const id=req.params.id; const s=(db.syncs||[]).find(x=>x.id===id); if(!s) return res.status(404).json({error:'Not found'}); s.lastSyncTime = new Date().toISOString(); saveDB(db,true); return res.json({ message:'Forced', id }); } catch(err){ return res.status(500).json({error:'Failed to force'}); } });
app.get('/api/sync-logs', (req,res)=> res.json(getDB().syncHistories || []));
app.post('/api/sync-logs/clear', (req,res)=>{ try { const db=getDB(); db.syncHistories = []; saveDB(db,true); return res.json({ success:true }); } catch(err){ return res.status(500).json({ error:'Failed to clear' }); } });

app.get('/api/exclusions', (req,res)=> res.json(getDB().exclusionRequests || []));
app.post('/api/exclusions', (req,res)=>{ try { const db = getDB(); db.exclusionRequests = db.exclusionRequests||[]; const id=`ex-${Date.now()}`; const e = { id, status:'pending', createdAt: new Date().toISOString(), ...req.body }; db.exclusionRequests.push(e); saveDB(db,true); return res.status(201).json(e); } catch(err){ return res.status(500).json({ error:'Failed to submit' }); } });
app.post('/api/exclusions/:id/decide', (req,res)=>{ try { const db = getDB(); const id = req.params.id; const ex = (db.exclusionRequests||[]).find(x=>x.id===id); if(!ex) return res.status(404).json({error:'Not found'}); ex.status = req.body?.action==='approve' ? 'approved' : 'rejected'; ex.decidedAt = new Date().toISOString(); ex.approvedBy = req.body?.decidedBy || ex.approvedBy; saveDB(db,true); return res.json(ex); } catch(err){ return res.status(500).json({ error:'Failed to process' }); } });

app.get('/api/audit-logs', (req,res)=> res.json(getDB().auditLogs || []));
app.post('/api/auth/login', (req,res)=>{ try { const db = getDB(); const username = req.body?.username; const user = (db.users||[]).find(u=>u.username===username) || (db.users? db.users[0] : null); if(!user) return res.status(401).json({ error: 'Invalid credentials' }); return res.json(user); } catch(err){ return res.status(500).json({ error:'Auth failed' }); } });

// SLA Reports (grouped)
app.get("/api/reports/sla", (req, res) => {
  try {
    const db = getDB();
    const groups = new Map();
    for (const s of db.servers || []) {
      const grp = s.group || "Ungrouped";
      if (!groups.has(grp)) groups.set(grp, []);
      groups.get(grp).push({
        name: s.name,
        ip: s.ip,
        monitoringType: s.monitoringType,
        status: s.status,
        sla: s.sla || 0,
        latency: s.latency || 0,
        cpu: s.cpu || 0,
        ram: s.ram || 0,
        incidentComment: s.incidentComment || undefined,
      });
    }
    const result = [];
    for (const [groupName, servers] of groups.entries()) {
      const avg = servers.length ? Math.round((servers.reduce((a, b) => a + (b.sla || 0), 0) / servers.length) * 100) / 100 : 0;
      result.push({ groupName, servers, averageSla: avg });
    }
    return res.json(result);
  } catch (err) {
    console.error("/api/reports/sla error", err);
    return res.status(500).json({ error: "Failed to compute SLA reports" });
  }
});

app.get("/reports/sla", (req, res) => {
  // backwards-compatible alias
  return app._router.handle(req, res, () => {});
});

// SSE Stream
app.get("/api/logs/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.write(": connected\n\n");
  sseLogClients.add(res);
  req.on("close", () => sseLogClients.delete(res));
});

// -----------------------------------------------------
// Master Web Server & Terminal WebSocket Initialization
// -----------------------------------------------------
async function startViteServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Serve index.html only for non-API and non-WS routes. Return JSON 404 for API-like paths to avoid HTML when frontend expects JSON.
    app.get("*", (req, res) => {
      const p = req.path || "";
      if (p.startsWith("/api") || p.startsWith("/ws") || p.startsWith("/servers") || p.startsWith("/logs") || p.startsWith("/users") || p.startsWith("/groups") || p.startsWith("/os")) {
        return res.status(404).json({ error: "Not Found" });
      }
      return res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url || "", `http://${request.headers.host}`);
    if (url.pathname.startsWith("/ws/terminal")) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (ws: WebSocket) => {
    let sshProc: any = null;

    ws.on("message", (message: any) => {
      try {
        const dataStr = message.toString();
        if (dataStr.startsWith("{") && dataStr.endsWith("}")) {
          const payload = JSON.parse(dataStr);
          if (payload.type === "init") {
            const { serverId, cols = 120, rows = 30 } = payload;
            const targetSrv = getDB().servers.find(s => s.id === serverId);
            if (!targetSrv) {
              ws.send("\r\n\x1b[31m[Error] Server tidak ditemukan di database\x1b[0m\r\n");
              return;
            }
            const cleanHost = targetSrv.ip.split(":")[0];
            const port = targetSrv.details?.sshPort || 22;
            const user = targetSrv.details?.sshUser || "root";
            const pass = targetSrv.details?.sshPass || "";

            const spawnArgs = pass
              ? ["-o0", "-e0", "sshpass", "-p", pass, "ssh", "-tt", "-p", String(port), "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=5", `${user}@${cleanHost}`]
              : ["-o0", "-e0", "ssh", "-tt", "-p", String(port), "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=5", `${user}@${cleanHost}`];

            // PENTING: detached: true untuk membersihkan sub-proses sshpass dan ssh saat websocket close
            sshProc = spawn("stdbuf", spawnArgs, {
              detached: true,
              env: { ...process.env, TERM: "xterm-256color", COLUMNS: String(cols), LINES: String(rows) }
            });

            sshProc.stdout?.on("data", (d: Buffer) => ws.readyState === WebSocket.OPEN && ws.send(d.toString("utf-8")));
            sshProc.stderr?.on("data", (d: Buffer) => ws.readyState === WebSocket.OPEN && ws.send(d.toString("utf-8")));
            sshProc.on("close", () => ws.readyState === WebSocket.OPEN && ws.close());
            return;
          }
        }
        if (sshProc && sshProc.stdin && !sshProc.stdin.destroyed) {
          sshProc.stdin.write(message);
        }
      } catch (_) {}
    });

    ws.on("close", () => {
      if (sshProc) killProcessGroup(sshProc);
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Running on http://localhost:${PORT}`);
  });
}

startViteServer();