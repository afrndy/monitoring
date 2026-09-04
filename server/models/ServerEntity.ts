export interface SSHCredential {
  username?: string;
  port?: number;
  password?: string;
  testedOk?: boolean;
  updatedAt?: string;
}

export class ServerEntity {
  constructor(
    public id: string,
    public name: string,
    public ip: string,
    public group: string = "SERVERS",
    public monitoringType: string = "ping",
    public status: 'online' | 'offline' | 'warning' = 'online',
    public latency: number = 0,
    public sla: number = 100,
    public cpu: number = 0,
    public ram: number = 0,
    public disk: number = 0,
    public sshCredentials?: SSHCredential,
    public sshConnected: boolean = false,
    public activeServices: string[] = [],
    public detectedServices: any[] = []
  ) {}

  public isSshConfigured(): boolean {
    return Boolean(this.sshCredentials?.testedOk || this.sshConnected);
  }

  public updateTelemetry(status: 'online' | 'offline' | 'warning', latency: number) {
    this.status = status;
    this.latency = latency;
  }
}
