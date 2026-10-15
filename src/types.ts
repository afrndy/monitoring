export type MonitoringType = 'ping' | 'zabbix' | 'snmp' | 'zabbix_agent' | 'nti' | 'ups';
export type ServerStatus = 'online' | 'offline' | 'warning';

export interface Server {
  id: string;
  name: string;
  ip: string;
  group: string;
  monitoringType: MonitoringType;
  status: ServerStatus;
  latency: number;
  cpu: number;
  ram: number;
  disk: number;
  sla: number;
  lastChecked: string;
  downSince?: string;
  createdAt?: string;
  incidentComment?: string;
  isInactive?: boolean;
  isUnderMaintenance?: boolean;
  maintenanceTitle?: string;
  is_ssh_active?: boolean;
  is_rdp_active?: boolean;
  isLiveTelemetry?: boolean;
  uptime?: string;
  loadAverage?: string;
  ramTotalMb?: number;
  ramUsedMb?: number;
  diskTotalGb?: number;
  diskUsedGb?: number;
  metricsHistory?: {
    timestamp: string;
    cpu: number;
    ram: number;
    disk: number;
  }[];
  credentials?: {
    username?: string;
    password?: string;
    domain?: string;
  };
  operatingSystem?: string;
  location?: string;
  networkTxMbps?: number;
  networkRxMbps?: number;
  temperature?: number;
  humidity?: number;
  powerVoltage?: number;
  doorContact?: 'CLOSED' | 'OPEN';
  ping_history?: boolean[];
  tempRack1?: number;
  humRack1?: number;
  tempRack2?: number;
  humRack2?: number;
  tempRack3?: number;
  humRack3?: number;
  tempRack4?: number;
  humRack4?: number;
  waterLeak?: string;
  fireAlarm?: string;
  pac1Alarm?: string;
  pac2Alarm?: string;
  upsData?: {
    upsStatus?: string;
    runtimeRemaining?: string;
    batterySoc?: number;
    inputVoltage?: number;
    inputFrequency?: number;
    outputVoltage?: number;
    outputFrequency?: number;
    outputWattsPercent?: number;
    outputVaPercent?: number;
    outputCurrent?: number;
    batteryVoltage?: number;
    batteryTemp?: number;
    selfTestResult?: string;
    selfTestDate?: string;
    nextReplacementDate?: string;
  };
  hasSsl?: boolean;
  sslExpiryDate?: string;
  sslDaysRemaining?: number;
  upsBattery?: number;
  upsLoad?: number;
  batteryCapacity?: number;
  sslIsExpired?: boolean;
  activeServices?: string[];
  detectedServices?: {
    port: number;
    name: string;
    category: string;
    latency: number;
    status: 'active' | 'inactive' | 'down' | 'warning';
  }[];
  details?: {
    zabbixPort?: number;
    zabbixVersion?: string;
    snmpCommunity?: string;
    snmpVersion?: string;
    pingPackets?: number;
    sshPort?: number;
    sshUser?: string;
    sshPass?: string;
    sshUsername?: string;
    sshPassword?: string;
    hasSsl?: boolean;
    sslPort?: number;
    sslExpiryDate?: string;
    rdpPort?: number;
    notes?: string;
    temp?: number;
    humidity?: number;
    battery?: number;
    load?: number;
    [key: string]: any;
  };
}

export interface ServerLog {
  id: string;
  serverId: string;
  serverName: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  hostname?: string;
  service?: string;
  logSource?: string;
  ipAddress?: string;
  server_name?: string;
  ip_address?: string;
  protocol?: string;
  displayTimestamp?: string;
  rawLevel?: string;
}

export interface DowntimeHistory {
  id: string;
  serverId: string;
  serverName: string;
  ip: string;
  group: string;
  monitoringType: MonitoringType;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  status: 'ongoing' | 'resolved';
  incidentReason?: string;
  isMaintenance?: boolean;
  resolvedBy?: string;
  createdAt: string;
}

export interface CronJob {
  id: string;
  serverId: string;
  serverName: string;
  name: string;
  schedule: string;
  lastRun: string;
  status: 'success' | 'failed' | 'running';
  duration: number;
  output: string;
}


export interface SLAData {
  groupName: string;
  servers: {
    name: string;
    ip: string;
    monitoringType: MonitoringType;
    status: ServerStatus;
    sla: number;
    latency: number;
    cpu: number;
    ram: number;
    incidentComment?: string;
  }[];
  averageSla: number;
}

export interface ExclusionRequest {
  id: string;
  serverId?: string;
  serverName?: string;
  groupName?: string;
  grossSla?: number;
  requestedSla?: number;
  excludedMinutes?: number;
  status: 'pending' | 'approved' | 'rejected';
  reason: string;
  requestedBy: string;
  approvedBy?: string;
  createdAt: string;
  decidedAt?: string;
  ipAddress?: string;
}

export interface SystemNotification {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  category: 'server' | 'sla' | 'sync' | 'system' | 'user';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export interface AuditLog {
  id: string;
  user: string;
  action: string;
  details: string;
  timestamp: string;
  ipAddress: string;
}

export interface AppUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'super_admin' | 'admin' | 'user' | 'guest';
  jabatan: 'staf' | 'kasub';
  password?: string;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  twoFactorEnforced?: boolean;
  status?: 'active' | 'inactive';
  lastActive?: string;
  createdAt: string;
}

export interface SecurityPolicy {
  enforce2faSuperAdmin: boolean;
  enforce2faAllUsers: boolean;
  maxFailedAttempts?: number;
  banDurationMinutes?: number;
}

export interface LoginAuditRecord {
  id: string;
  ip: string;
  username: string;
  status: 'success' | 'failed' | 'blocked';
  reason?: string;
  userAgent?: string;
  timestamp: string;
}

export interface BannedIpRecord {
  ip: string;
  bannedAt: string;
  expiresAt: string;
  reason: string;
  failedCount: number;
}

export interface CustomGroup {
  id: string;
  name: string;
  location?: string;
  description?: string;
  createdAt: string;
}

export interface OperatingSystem {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface ServerLocation {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface BandwidthTestResult {
  id: string;
  type: 'internet' | 'local';
  timestamp: string;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs?: number;
  clientIp?: string;
  clientName?: string;
  targetIp?: string;
  targetName?: string;
  isp?: string;
  status: 'completed' | 'failed';
}

export interface HttpMonitorTarget {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'HEAD' | 'PUT';
  headers?: Record<string, string>;
  body?: string;
  expectedStatusCode: number;
  keywordAssertion?: string;
  intervalSeconds: number;
  timeoutMs: number;
  status: 'up' | 'down' | 'degraded' | 'paused';
  lastChecked?: string;
  responseTimeMs?: number;
  lastResponseTimeMs?: number;
  dnsTimeMs?: number;
  lastDnsTimeMs?: number;
  tlsTimeMs?: number;
  lastTlsTimeMs?: number;
  ttfbMs?: number;
  lastTtfbMs?: number;
  httpStatusCode?: number;
  lastStatusCode?: number;
  uptimePercent?: number;
  errorMessage?: string;
  lastError?: string;
  isPaused?: boolean;
  alertOnFailure?: boolean;
  notifyTelegram?: boolean;
  notifyDiscord?: boolean;
  notifySlack?: boolean;
  notifyEmail?: boolean;
  createdAt: string;
  history?: Array<{
    timestamp: string;
    responseTimeMs: number;
    statusCode: number;
    success: boolean;
    status?: string;
  }>;
}

export interface InterfaceStat {
  name: string;
  rxBytes: number;
  txBytes: number;
  rxSpeedKbps: number;
  txSpeedKbps: number;
}

export interface MaintenanceWindow {
  id: string;
  title: string;
  description?: string;
  serverIds: string[];
  startTime: string; // ISO string
  endTime: string;   // ISO string
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  createdBy?: string;
  createdAt: string;
}

export interface AnomalyReport {
  serverId: string;
  serverName: string;
  type: 'memory_leak' | 'cpu_spike' | 'disk_growth' | 'flapping';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  recommendation: string;
  detectedAt: string;
  metrics?: {
    currentVal?: number;
    baselineVal?: number;
    projectedDaysToFull?: number;
    confidenceScore?: number;
  };
}

export interface DiscordNotificationConfig {
  enabled: boolean;
  webhookUrl: string;
}

export interface SlackNotificationConfig {
  enabled: boolean;
  webhookUrl: string;
  channel?: string;
}

export interface WhatsAppNotificationConfig {
  enabled: boolean;
  gatewayUrl: string; // e.g., https://api.fonnte.com/send or Waha endpoint
  apiKey: string;
  targetNumber: string; // e.g., 6281234567890
}

export interface SystemSettings {
  general: {
    systemName: string;
    systemTagline?: string;
    organizationName: string;
    departmentName: string;
    defaultLandingTab: string;
    timezone: string;
    enableSoundAlert: boolean;
    enableNotificationSound?: boolean;
    notificationSoundType?: 
      | "siren" 
      | "siren_ambulance_wail"
      | "siren_rapid_yelp"
      | "siren_air_raid"
      | "siren_hi_lo"
      | "siren_fire_alarm"
      | "digital_beep" 
      | "radar_ping" 
      | "arcade_alarm" 
      | "soft_chime"
      | "klaxon"
      | "sci_fi_warp"
      | "cyber_glitch"
      | "zen_chime"
      | "nuclear_alarm";
    alertSoundType?: 
      | "siren" 
      | "siren_ambulance_wail"
      | "siren_rapid_yelp"
      | "siren_air_raid"
      | "siren_hi_lo"
      | "siren_fire_alarm"
      | "digital_beep" 
      | "radar_ping" 
      | "arcade_alarm" 
      | "soft_chime"
      | "klaxon"
      | "sci_fi_warp"
      | "cyber_glitch"
      | "zen_chime"
      | "nuclear_alarm";
    language: "en" | "id";
    accentColor: string;
    logoUrl?: string;
  };
  monitoring: {
    pollingIntervalSeconds: number;
    defaultPingPackets: number;
    warningLatencyMs: number;
    criticalLatencyMs: number;
    pingTimeoutSeconds: number;
  };
  notifications: {
    telegram: {
      enabled: boolean;
      botToken: string;
      chatId: string;
      notifyOnDown: boolean;
      notifyOnRecovery: boolean;
    };
    discord?: DiscordNotificationConfig;
    slack?: SlackNotificationConfig;
    whatsapp?: WhatsAppNotificationConfig;
    webhook: {
      enabled: boolean;
      webhookUrl: string;
    };
  };
  telemetry: {
    ntiTempWarningMax: number;
    ntiTempCriticalMax: number;
    ntiHumidityWarningMax: number;
    upsBatteryMinWarning: number;
  };
  security: {
    sessionTimeoutMinutes: number;
    agentApiKey: string;
    enforceStrongPassword: boolean;
  };
  maintenance: {
    autoPruneLogsDays: number;
    autoPruneBackupsMax: number;
  };
}

