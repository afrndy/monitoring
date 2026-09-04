import { JsonFileStorage } from "./JsonFileStorage";
import { ServerEntity } from "../models/ServerEntity";
import { CryptoService } from "../services/CryptoService";

export class ServerRepository {
  constructor(private storage: JsonFileStorage) {}

  public getAllServers(): ServerEntity[] {
    const data = this.storage.readData();
    return (data.servers || []).map((s: any) => new ServerEntity(
      s.id, s.name, s.ip, s.group, s.monitoringType, s.status, s.latency, s.sla,
      s.cpu, s.ram, s.disk, s.sshCredentials, s.sshConnected, s.activeServices, s.detectedServices
    ));
  }

  public findById(id: string): ServerEntity | null {
    const servers = this.getAllServers();
    return servers.find(s => s.id === id) || null;
  }

  public saveSshCredentials(id: string, credentials: { username?: string; port?: number; password?: string }): boolean {
    const data = this.storage.readData();
    const server = (data.servers || []).find((s: any) => s.id === id);
    if (!server) return false;

    const rawPassword = credentials.password || "";
    server.sshCredentials = {
      username: credentials.username || "root",
      port: Number(credentials.port || 22),
      password: CryptoService.encrypt(rawPassword),
      testedOk: true,
      updatedAt: new Date().toISOString()
    };
    server.sshConnected = true;

    this.storage.saveData(data);
    return true;
  }
}

