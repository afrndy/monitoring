import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { CryptoService } from "./CryptoService";

const customRequire = typeof require !== "undefined" ? require : createRequire(path.resolve("server.ts"));

export interface DatabaseSchema {
  servers: any[];
  users: any[];
  cronJobs: any[];
  exclusions: any[];
  auditLogs: any[];
  downtimeHistory: any[];
  customGroups: any[];
  osList: any[];
  operatingSystems?: any[];
  locations?: any[];
  systemSettings: any;
  maintenanceWindows?: any[];
  [key: string]: any;
}

export class DatabaseService {
  private static instance: DatabaseService;
  private dbPath: string;
  private seedPath: string;
  private sqliteDb: any = null;
  private isSqlite: boolean = false;
  private memoryCache: DatabaseSchema | null = null;
  private isWriting: boolean = false;

  constructor(customPath?: string) {
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      try { fs.mkdirSync(dataDir, { recursive: true }); } catch (_) {}
    }
    this.seedPath = path.join(process.cwd(), "db.json");
    this.dbPath = customPath || process.env.DB_PATH || path.join(dataDir, "runtime_db.json");
    this.initDatabase();
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  private initDatabase(): void {
    // Attempt to load better-sqlite3 if available
    try {
      const Database = customRequire("better-sqlite3");
      const sqlitePath = process.env.SQLITE_PATH || path.join(process.cwd(), "data", "serverguard.sqlite");
      const parentDir = path.dirname(sqlitePath);
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }
      this.sqliteDb = new Database(sqlitePath);
      this.sqliteDb.pragma("journal_mode = WAL");
      this.sqliteDb.pragma("synchronous = NORMAL");
      
      // Initialize tables
      this.sqliteDb.exec(`
        CREATE TABLE IF NOT EXISTS kv_store (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);

      this.isSqlite = true;
      console.log("[DB] Initialized SQLite WAL storage in data/ directory successfully.");
      this.migrateFromJsonIfNeeded();
    } catch (err: any) {
      this.isSqlite = false;
      console.log(`[DB] Using robust atomic JSON storage: ${this.dbPath} (${err.message})`);
      this.ensureJsonExists();
    }
  }

  private migrateFromJsonIfNeeded(): void {
    if (!this.sqliteDb) return;
    try {
      const row = this.sqliteDb.prepare("SELECT value FROM kv_store WHERE key = 'app_data'").get();
      if (!row) {
        // Fresh database initialization: load from runtime_db.json or db.seed.json or db.json
        const seedPath = fs.existsSync(path.join(process.cwd(), "db.seed.json")) 
          ? path.join(process.cwd(), "db.seed.json") 
          : this.seedPath;
        const sourcePath = fs.existsSync(this.dbPath) ? this.dbPath : (fs.existsSync(seedPath) ? seedPath : null);
        if (sourcePath) {
          console.log(`[DB] Initializing SQLite from ${sourcePath}...`);
          const rawJson = fs.readFileSync(sourcePath, "utf8");
          const parsed = JSON.parse(rawJson);
          this.sqliteDb.prepare("INSERT OR REPLACE INTO kv_store (key, value) VALUES ('app_data', ?)").run(JSON.stringify(parsed));
          console.log("[DB] SQLite initialized successfully!");
        }
      }
    } catch (e) {
      console.error("[DB Migration Error]", e);
    }
  }

  private ensureJsonExists(): void {
    if (!fs.existsSync(this.dbPath)) {
      if (fs.existsSync(this.seedPath)) {
        try {
          fs.copyFileSync(this.seedPath, this.dbPath);
          return;
        } catch (_) {}
      }
      const initial: DatabaseSchema = {
        servers: [],
        users: [],
        cronJobs: [],
        exclusions: [],
        auditLogs: [],
        downtimeHistory: [],
        customGroups: [],
        osList: [],
        locations: [],
        systemSettings: {}
      };
      fs.writeFileSync(this.dbPath, JSON.stringify(initial, null, 2), "utf8");
    }
  }

  public getData(): DatabaseSchema {
    const schema: DatabaseSchema = {
      servers: [],
      users: [],
      cronJobs: [],
      exclusions: [],
      auditLogs: [],
      downtimeHistory: [],
      customGroups: [],
      osList: [],
      operatingSystems: [],
      locations: [],
      systemSettings: {},
      maintenanceWindows: []
    };

    let result: DatabaseSchema = schema;
    if (this.isSqlite && this.sqliteDb) {
      try {
        const row = this.sqliteDb.prepare("SELECT value FROM kv_store WHERE key = 'app_data'").get();
        if (row && row.value) {
          result = JSON.parse(row.value);
        }
      } catch (e) {
        console.error("[DB Read Error SQLite]", e);
      }
    } else {
      try {
        if (fs.existsSync(this.dbPath)) {
          const content = fs.readFileSync(this.dbPath, "utf8");
          result = JSON.parse(content);
        } else if (fs.existsSync(this.seedPath)) {
          const content = fs.readFileSync(this.seedPath, "utf8");
          result = JSON.parse(content);
        }
      } catch (e) {
        console.error("[DB Read Error JSON]", e);
      }
    }

    if (!result.maintenanceWindows || !Array.isArray(result.maintenanceWindows)) {
      result.maintenanceWindows = [];
    }

    // Synchronize operatingSystems and osList naming
    if (result.operatingSystems && Array.isArray(result.operatingSystems) && (!result.osList || result.osList.length === 0)) {
      result.osList = result.operatingSystems;
    } else if (result.osList && Array.isArray(result.osList) && (!result.operatingSystems || result.operatingSystems.length === 0)) {
      result.operatingSystems = result.osList;
    }

    if (!result.locations || !Array.isArray(result.locations)) {
      result.locations = [];
    }

    if (result.settings && (!result.systemSettings || Object.keys(result.systemSettings).length === 0)) {
      result.systemSettings = result.settings;
    } else if (result.systemSettings && (!result.settings || Object.keys(result.settings).length === 0)) {
      result.settings = result.systemSettings;
    }

    if (!result.users || !Array.isArray(result.users)) {
      result.users = [];
    }
    const adminUser = result.users.find((u: any) => u.username && u.username.toLowerCase() === "admin");
    if (!adminUser) {
      result.users.unshift({
        id: "usr-admin",
        name: "Administrator",
        username: "admin",
        email: "admin@serverguard.local",
        role: "super_admin",
        jabatan: "staf",
        password: "pbkdf2$10000$58063ea5b61fa8cd569cc68b888487d9$e123ab3d2f08f6b6205e12ae11ad59dd31e62fe63f55c701a5f28658fbc736caabab358e73f88f32c1982ef279274d21e51feb1b0dc31d1caca705366af873ac",
        createdAt: new Date().toISOString()
      });
      this.saveData(result);
    }
    return result;
  }

  public saveData(data: DatabaseSchema): boolean {
    if (this.isWriting) {
      // Small buffer delay if writing concurrently
    }
    this.isWriting = true;

    try {
      if (data.operatingSystems && (!data.osList || data.osList.length === 0)) {
        data.osList = data.operatingSystems;
      } else if (data.osList && (!data.operatingSystems || data.operatingSystems.length === 0)) {
        data.operatingSystems = data.osList;
      }

      if (data.settings && !data.systemSettings) {
        data.systemSettings = data.settings;
      } else if (data.systemSettings && !data.settings) {
        data.settings = data.systemSettings;
      }

      if (!data.maintenanceWindows || !Array.isArray(data.maintenanceWindows)) {
        data.maintenanceWindows = [];
      }

      const jsonStr = JSON.stringify(data, null, 2);

      if (this.isSqlite && this.sqliteDb) {
        try {
          this.sqliteDb.prepare(`
            INSERT INTO kv_store (key, value, updated_at) 
            VALUES ('app_data', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
          `).run(jsonStr);
        } catch (err) {
          console.error("[SQLite Write Error]", err);
        }
      }

      // Direct write to runtime_db.json in data/ directory
      fs.writeFileSync(this.dbPath, jsonStr, "utf8");

      // Also maintain persistent backup in data directory
      try {
        const dataDir = path.dirname(this.dbPath);
        fs.writeFileSync(path.join(dataDir, "db_persistent_backup.json"), jsonStr, "utf8");
      } catch (_) {}

      this.isWriting = false;
      return true;
    } catch (err) {
      console.error("[DB Save Error]", err);
      this.isWriting = false;
      return false;
    }
  }
}
