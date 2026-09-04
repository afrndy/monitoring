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
  systemSettings: any;
  [key: string]: any;
}

export class DatabaseService {
  private static instance: DatabaseService;
  private dbPath: string;
  private sqliteDb: any = null;
  private isSqlite: boolean = false;
  private memoryCache: DatabaseSchema | null = null;
  private isWriting: boolean = false;

  constructor(customPath?: string) {
    this.dbPath = customPath || path.join(process.cwd(), "db.json");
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
      const sqlitePath = process.env.SQLITE_PATH || path.join(process.cwd(), "serverguard.sqlite");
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
      console.log("[DB] Initialized SQLite WAL storage successfully.");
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
      if (!row && fs.existsSync(this.dbPath)) {
        console.log("[DB] Migrating existing db.json to SQLite database...");
        const rawJson = fs.readFileSync(this.dbPath, "utf8");
        const parsed = JSON.parse(rawJson);
        this.sqliteDb.prepare("INSERT INTO kv_store (key, value) VALUES ('app_data', ?)").run(JSON.stringify(parsed));
        console.log("[DB] Migration to SQLite completed successfully!");
      }
    } catch (e) {
      console.error("[DB Migration Error]", e);
    }
  }

  private ensureJsonExists(): void {
    if (!fs.existsSync(this.dbPath)) {
      const initial: DatabaseSchema = {
        servers: [],
        users: [],
        cronJobs: [],
        exclusions: [],
        auditLogs: [],
        downtimeHistory: [],
        customGroups: [],
        osList: [],
        systemSettings: {}
      };
      fs.writeFileSync(this.dbPath, JSON.stringify(initial, null, 2), "utf8");
    }
  }

  public getData(): DatabaseSchema {
    if (this.isSqlite && this.sqliteDb) {
      try {
        const row = this.sqliteDb.prepare("SELECT value FROM kv_store WHERE key = 'app_data'").get();
        if (row && row.value) {
          return JSON.parse(row.value);
        }
      } catch (e) {
        console.error("[DB Read Error SQLite]", e);
      }
    }

    try {
      if (fs.existsSync(this.dbPath)) {
        const content = fs.readFileSync(this.dbPath, "utf8");
        return JSON.parse(content);
      }
    } catch (e) {
      console.error("[DB Read Error JSON]", e);
    }

    return {
      servers: [],
      users: [],
      cronJobs: [],
      exclusions: [],
      auditLogs: [],
      downtimeHistory: [],
      customGroups: [],
      osList: [],
      systemSettings: {}
    };
  }

  public saveData(data: DatabaseSchema): boolean {
    if (this.isWriting) {
      // Small buffer delay if writing concurrently
    }
    this.isWriting = true;

    try {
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

      // Also keep db.json synchronized as backup snapshot
      const tempPath = `${this.dbPath}.tmp`;
      fs.writeFileSync(tempPath, jsonStr, "utf8");
      fs.renameSync(tempPath, this.dbPath);

      this.isWriting = false;
      return true;
    } catch (err) {
      console.error("[DB Save Error]", err);
      this.isWriting = false;
      return false;
    }
  }
}
