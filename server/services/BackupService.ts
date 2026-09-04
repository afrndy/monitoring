import fs from "fs";
import path from "path";

export interface BackupMetadata {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export class BackupService {
  private backupDir: string;
  private maxRetentionDays: number;

  constructor(backupDir = path.join(process.cwd(), "backups"), maxRetentionDays = 14) {
    this.backupDir = backupDir;
    this.maxRetentionDays = maxRetentionDays;
    this.ensureBackupDir();
  }

  private ensureBackupDir(): void {
    if (!fs.existsSync(this.backupDir)) {
      try {
        fs.mkdirSync(this.backupDir, { recursive: true });
      } catch (err) {
        console.error("[BACKUP SERVICE] Failed to create backup directory", err);
      }
    }
  }

  /**
   * Creates a timestamped JSON snapshot of the database
   */
  public createBackup(dbData: any): BackupMetadata | null {
    this.ensureBackupDir();
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `db-snapshot-${timestamp}.json`;
    const targetPath = path.join(this.backupDir, filename);

    try {
      const jsonContent = JSON.stringify(dbData, null, 2);
      fs.writeFileSync(targetPath, jsonContent, "utf-8");
      const stat = fs.statSync(targetPath);

      // Trigger automatic retention cleanup after creating a backup
      this.cleanOldBackups();

      return {
        filename,
        sizeBytes: stat.size,
        createdAt: new Date().toISOString()
      };
    } catch (err) {
      console.error("[BACKUP SERVICE] Error creating database backup", err);
      return null;
    }
  }

  /**
   * Lists all existing backup files sorted by creation date descending
   */
  public listBackups(): BackupMetadata[] {
    this.ensureBackupDir();
    try {
      const files = fs.readdirSync(this.backupDir);
      const backups: BackupMetadata[] = [];

      for (const f of files) {
        if (f.endsWith(".json") || f.endsWith(".bak")) {
          const filePath = path.join(this.backupDir, f);
          try {
            const stat = fs.statSync(filePath);
            backups.push({
              filename: f,
              sizeBytes: stat.size,
              createdAt: stat.mtime.toISOString()
            });
          } catch (_) {}
        }
      }

      return backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (err) {
      console.error("[BACKUP SERVICE] Error listing backups", err);
      return [];
    }
  }

  /**
   * Cleans backup files older than retention policy (default 14 days)
   */
  public cleanOldBackups(retentionDays = this.maxRetentionDays): number {
    this.ensureBackupDir();
    const now = Date.now();
    const maxAgeMs = retentionDays * 24 * 60 * 60 * 1000;
    let deletedCount = 0;

    try {
      const files = fs.readdirSync(this.backupDir);
      for (const f of files) {
        if (f.startsWith("db-snapshot-") || f.startsWith("db.json.")) {
          const filePath = path.join(this.backupDir, f);
          try {
            const stat = fs.statSync(filePath);
            if (now - stat.mtimeMs > maxAgeMs) {
              fs.unlinkSync(filePath);
              deletedCount++;
            }
          } catch (_) {}
        }
      }
    } catch (err) {
      console.error("[BACKUP SERVICE] Error cleaning old backups", err);
    }

    return deletedCount;
  }
}
