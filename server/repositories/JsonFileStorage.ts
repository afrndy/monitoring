import fs from "fs";
import path from "path";

export class JsonFileStorage {
  private dbPath: string;

  constructor(dbPath?: string) {
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      try { fs.mkdirSync(dataDir, { recursive: true }); } catch (_) {}
    }
    this.dbPath = dbPath || process.env.DB_PATH || path.join(dataDir, "runtime_db.json");
    if (!fs.existsSync(this.dbPath)) {
      const seed = path.join(process.cwd(), "db.seed.json");
      const fallback = path.join(process.cwd(), "db.json");
      const seedToUse = fs.existsSync(seed) ? seed : (fs.existsSync(fallback) ? fallback : null);
      if (seedToUse) {
        try { fs.copyFileSync(seedToUse, this.dbPath); } catch (_) {}
      }
    }
  }

  public readData(): any {
    try {
      if (!fs.existsSync(this.dbPath)) {
        return { servers: [], groups: [], logs: [], services: [], crons: [] };
      }
      const content = fs.readFileSync(this.dbPath, "utf-8");
      return JSON.parse(content);
    } catch (err) {
      console.error("Error reading db.json:", err);
      return { servers: [], groups: [], logs: [], services: [], crons: [] };
    }
  }

  public saveData(data: any): void {
    try {
      const backupDir = path.join(process.cwd(), "backups");
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      // Auto-prune old backups: Keep max 20 latest backup files
      const existingBackups = fs.readdirSync(backupDir)
        .map(file => path.join(backupDir, file))
        .filter(filePath => fs.statSync(filePath).isFile())
        .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);

      if (existingBackups.length >= 20) {
        existingBackups.slice(19).forEach(oldFile => {
          try { fs.unlinkSync(oldFile); } catch (e) {}
        });
      }

      const content = JSON.stringify(data, null, 2);
      fs.writeFileSync(this.dbPath, content, "utf-8");
    } catch (err) {
      console.error("Error saving db.json:", err);
    }
  }
}
