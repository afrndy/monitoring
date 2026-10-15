import { Server, ServerLog, CronJob, SLAData, ExclusionRequest, AuditLog, AppUser, ServerStatus, CustomGroup, OperatingSystem, ServerLocation, DowntimeHistory, BandwidthTestResult, InterfaceStat, HttpMonitorTarget } from "../types";

// Intercept all fetch requests to automatically inject Authorization token and X-User-Name
const originalFetch = window.fetch;
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  let savedUser: string | null = null;
  let savedToken: string | null = null;
  try {
    savedUser = sessionStorage.getItem("serverguard_user");
    savedToken = sessionStorage.getItem("serverguard_token");
  } catch (e) {}

  let username = "";
  let extractedToken = savedToken;

  if (savedUser) {
    try {
      const user = JSON.parse(savedUser);
      if (user && user.name) {
        username = user.name;
      }
      if (!extractedToken && user && user.token) {
        extractedToken = user.token;
      }
    } catch (e) {}
  }

  init = init || {};
  const headers = { ...(init.headers as Record<string, string>) };

  if (extractedToken) {
    headers["Authorization"] = `Bearer ${extractedToken}`;
    headers["x-session-token"] = extractedToken;
  }
  if (username) {
    headers["X-User-Name"] = username;
  }
  init.headers = headers;

  const response = await originalFetch(input, init);
  if (response.status === 401) {
    const urlStr = typeof input === "string" ? input : (input instanceof Request ? input.url : input.toString());
    if (!urlStr.includes("/api/auth/login")) {
      try {
        sessionStorage.removeItem("serverguard_user");
        sessionStorage.removeItem("serverguard_token");
        sessionStorage.removeItem("serverguard_last_active");
        localStorage.removeItem("serverguard_user");
        localStorage.removeItem("serverguard_token");
      } catch (e) {}
      window.dispatchEvent(new CustomEvent("serverguard:unauthorized", {
        detail: { message: "Sesi Anda telah berakhir. Silakan login kembali." }
      }));
    }
  }

  return response;
};

export async function parseSafeJson<T = any>(res: Response, fallback: T): Promise<T> {
  try {
    const text = await res.text();
    if (!text || text.trim() === "") return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export async function getServers(): Promise<Server[]> {
  try {
    const res = await fetch("/api/servers");
    if (!res.ok) return [];
    return await parseSafeJson<Server[]>(res, []);
  } catch (err) {
    console.warn("Failed to fetch servers, returning empty array", err);
    return [];
  }
}

export async function addServer(serverData: {
  name: string;
  ip: string;
  group: string;
  monitoringType: string;
  details?: any;
  crons?: { name: string; schedule: string }[];
  operatingSystem?: string;
  location?: string;
  hasSsl?: boolean;
  sslExpiryDate?: string;
  isInactive?: boolean;
}): Promise<Server> {
  const res = await fetch("/api/servers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(serverData),
  });
  if (!res.ok) {
    let errMsg = "Failed to add server";
    try {
      const err = await res.json();
      errMsg = err.error || err.message || errMsg;
    } catch (_) {
      try {
        const text = await res.text();
        if (text) errMsg = text;
      } catch (_) {}
    }
    throw new Error(errMsg);
  }
  return res.json();
}

export async function deleteServer(id: string): Promise<{ success: boolean; deletedId: string }> {
  const res = await fetch(`/api/servers/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete server");
  return res.json();
}

export async function updateServer(id: string, serverData: {
  name?: string;
  ip?: string;
  group?: string;
  monitoringType?: string;
  details?: any;
  operatingSystem?: string;
  location?: string;
  hasSsl?: boolean;
  sslExpiryDate?: string;
  isInactive?: boolean;
  [key: string]: any;
}): Promise<Server> {
  const res = await fetch(`/api/servers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(serverData),
  });
  if (!res.ok) {
    let errMsg = "Failed to update server";
    try {
      const err = await res.json();
      errMsg = err.error || err.message || errMsg;
    } catch (_) {
      try {
        const text = await res.text();
        if (text) errMsg = text;
      } catch (_) {}
    }
    throw new Error(errMsg);
  }
  return res.json();
}

export async function updateServerStatus(id: string, status: ServerStatus): Promise<Server> {
  const res = await fetch(`/api/servers/${id}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to update server status");
  }
  return res.json();
}

export async function getLogs(): Promise<ServerLog[]> {
  try {
    const res = await fetch("/api/logs");
    if (!res.ok) return [];
    return await parseSafeJson<ServerLog[]>(res, []);
  } catch {
    return [];
  }
}

export async function addLog(serverId: string, level: string, message: string): Promise<ServerLog> {
  const res = await fetch("/api/logs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId, level, message }),
  });
  if (!res.ok) throw new Error("Failed to create manual log");
  return parseSafeJson(res, {} as ServerLog);
}

export async function getCrons(): Promise<CronJob[]> {
  try {
    const res = await fetch("/api/crons");
    if (!res.ok) return [];
    return await parseSafeJson<CronJob[]>(res, []);
  } catch {
    return [];
  }
}

export async function addCron(cronData: { serverId: string; name: string; schedule: string }): Promise<CronJob> {
  const res = await fetch("/api/crons", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cronData),
  });
  if (!res.ok) throw new Error("Failed to create cron job");
  return parseSafeJson(res, {} as CronJob);
}

export async function triggerCron(id: string): Promise<{ message: string; id: string }> {
  const res = await fetch(`/api/crons/${id}/trigger`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to trigger cron job");
  return parseSafeJson(res, { message: "Triggered", id });
}

export async function getServices(): Promise<any[]> {
  try {
    const res = await fetch("/api/services/systemctl");
    if (!res.ok) return [];
    const data = await parseSafeJson<any>(res, { services: [] });
    return data.services || [];
  } catch {
    return [];
  }
}

export async function getSLAReport(): Promise<SLAData[]> {
  try {
    const res = await fetch("/api/reports/sla");
    if (!res.ok) return [];
    return await parseSafeJson<SLAData[]>(res, []);
  } catch {
    return [];
  }
}

export async function updateServerComment(id: string, comment: string): Promise<{ success: boolean; server: Server }> {
  const res = await fetch(`/api/servers/${id}/comment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment }),
  });
  if (!res.ok) throw new Error("Failed to update server comment");
  return res.json();
}

export async function getExclusions(): Promise<ExclusionRequest[]> {
  try {
    const res = await fetch("/api/exclusions");
    if (!res.ok) return [];
    return await parseSafeJson<ExclusionRequest[]>(res, []);
  } catch {
    return [];
  }
}

export async function submitExclusion(data: {
  groupName?: string;
  serverId?: string;
  excludedMinutes?: number;
  requestedSla?: number;
  reason: string;
  requestedBy: string;
}): Promise<ExclusionRequest> {
  const res = await fetch("/api/exclusions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await parseSafeJson(res, { error: "Failed to submit exclusion request" });
    throw new Error(err.error || "Failed to submit exclusion request");
  }
  return parseSafeJson(res, {} as ExclusionRequest);
}

export async function decideExclusion(
  id: string,
  data: { action: "approve" | "reject"; decidedBy: string }
): Promise<ExclusionRequest> {
  const res = await fetch(`/api/exclusions/${id}/decide`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await parseSafeJson(res, { error: "Failed to process exclusion decision" });
    throw new Error(err.error || "Failed to process exclusion decision");
  }
  return parseSafeJson(res, {} as ExclusionRequest);
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  try {
    const res = await fetch("/api/audit-logs");
    if (!res.ok) return [];
    return await parseSafeJson<AuditLog[]>(res, []);
  } catch {
    return [];
  }
}

export async function getUsers(): Promise<AppUser[]> {
  try {
    const res = await fetch("/api/users");
    if (!res.ok) return [];
    return await parseSafeJson<AppUser[]>(res, []);
  } catch {
    return [];
  }
}

export async function addUser(userData: {
  name: string;
  username: string;
  email: string;
  role: 'super_admin' | 'admin' | 'user' | 'guest';
  jabatan: 'staf' | 'kasub';
  password?: string;
  twoFactorEnforced?: boolean;
}): Promise<AppUser> {
  const res = await fetch("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });
  if (!res.ok) {
    const err = await parseSafeJson(res, { error: "Failed to add user" });
    throw new Error(err.error || "Failed to add user");
  }
  return parseSafeJson(res, {} as AppUser);
}

export async function updateAppUser(id: string, userData: {
  name: string;
  username: string;
  email: string;
  role: 'super_admin' | 'admin' | 'user' | 'guest';
  jabatan: 'staf' | 'kasub';
  password?: string;
  twoFactorEnforced?: boolean;
}): Promise<AppUser> {
  const res = await fetch(`/api/users/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });
  if (!res.ok) {
    const err = await parseSafeJson(res, { error: "Failed to update user" });
    throw new Error(err.error || "Failed to update user");
  }
  return parseSafeJson(res, {} as AppUser);
}

export async function deleteAppUser(id: string): Promise<{ success: boolean; deletedId: string }> {
  const res = await fetch(`/api/users/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete user");
  return parseSafeJson(res, { success: true, deletedId: id });
}

export async function loginUser(
  username: string,
  password?: string,
  twoFactorToken?: string
): Promise<{ user?: AppUser; token?: string; success: boolean; require2fa?: boolean; require2faSetup?: boolean; message?: string; defaultLandingTab?: string; language?: string }> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, twoFactorToken }),
  });
  const data = await parseSafeJson(res, {} as any);
  if (!res.ok) {
    throw new Error(data.error || data.message || `Gagal masuk ke sistem (HTTP ${res.status}).`);
  }
  return data;
}

export async function getGroups(): Promise<CustomGroup[]> {
  try {
    const res = await fetch("/api/groups");
    if (!res.ok) return [];
    return await parseSafeJson<CustomGroup[]>(res, []);
  } catch {
    return [];
  }
}

export async function addGroup(groupData: {
  name: string;
  location?: string;
  description?: string;
}): Promise<CustomGroup> {
  const res = await fetch("/api/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(groupData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to add group");
  }
  return res.json();
}

export async function updateGroup(id: string, groupData: {
  name: string;
  location?: string;
  description?: string;
}): Promise<CustomGroup> {
  const res = await fetch(`/api/groups/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(groupData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to update group");
  }
  return res.json();
}

export async function deleteGroup(id: string): Promise<{ success: boolean; deletedId: string }> {
  const res = await fetch(`/api/groups/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete group");
  return res.json();
}

export async function loginTerminal(serverId: string, username: string, password: string, port?: number | string): Promise<{ success: boolean; error?: string }> {
  const res = await fetch("/api/terminal/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId, username, password, port }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

export async function runTerminalCommand(serverId: string, username: string, password: string, command: string): Promise<{ stdout: string; stderr: string; error?: string }> {
  const res = await fetch("/api/terminal/command", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId, username, password, command }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

export async function getOSList(): Promise<OperatingSystem[]> {
  try {
    const res = await fetch("/api/os");
    if (!res.ok) return [];
    return await parseSafeJson<OperatingSystem[]>(res, []);
  } catch {
    return [];
  }
}

export async function addOS(osData: { name: string; description?: string }): Promise<OperatingSystem> {
  const res = await fetch("/api/os", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(osData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to add Operating System");
  }
  return res.json();
}

export async function updateOS(id: string, osData: { name: string; description?: string }): Promise<OperatingSystem> {
  const res = await fetch(`/api/os/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(osData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to update Operating System");
  }
  return res.json();
}

export async function deleteOS(id: string): Promise<{ success: boolean; deletedId: string }> {
  const res = await fetch(`/api/os/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete Operating System");
  return res.json();
}

export async function getLocations(): Promise<ServerLocation[]> {
  try {
    const res = await fetch("/api/locations");
    if (!res.ok) return [];
    return await parseSafeJson<ServerLocation[]>(res, []);
  } catch {
    return [];
  }
}

export async function addLocation(locData: { name: string; description?: string }): Promise<ServerLocation> {
  const res = await fetch("/api/locations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(locData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to add Location");
  }
  return res.json();
}

export async function updateLocation(id: string, locData: { name: string; description?: string }): Promise<ServerLocation> {
  const res = await fetch(`/api/locations/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(locData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to update Location");
  }
  return res.json();
}

export async function deleteLocation(id: string): Promise<{ success: boolean; deletedId: string }> {
  const res = await fetch(`/api/locations/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete Location");
  return res.json();
}

export async function readRemoteFile(serverId: string, username: string, password: string, filePath: string): Promise<{ content: string }> {
  const res = await fetch("/api/terminal/read-file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId, username, password, filePath }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to read remote file");
  }
  return res.json();
}

export async function writeRemoteFile(serverId: string, username: string, password: string, filePath: string, content: string): Promise<{ success: boolean }> {
  const res = await fetch("/api/terminal/write-file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId, username, password, filePath, content }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to write remote file");
  }
  return res.json();
}

export async function listRemoteDir(serverId: string, username: string, password: string, dirPath: string): Promise<{ currentPath: string; items: Array<{ name: string; isDirectory: boolean; size: number; permissions?: string; date?: string; path: string }> }> {
  const res = await fetch("/api/terminal/list-dir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverId, username, password, dirPath }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to list remote directory");
  }
  return res.json();
}

export async function testConnectionAPI(ip: string, type: string, details: any): Promise<{ success: boolean; message: string }> {
  const res = await fetch("/api/servers/test-connection", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ip, type, details }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Connection test request failed");
  }
  return res.json();
}

export async function getDowntimeHistory(serverId?: string): Promise<DowntimeHistory[]> {
  try {
    const url = serverId ? `/api/downtime-history?serverId=${encodeURIComponent(serverId)}` : "/api/downtime-history";
    const res = await fetch(url);
    if (!res.ok) return [];
    return await parseSafeJson<DowntimeHistory[]>(res, []);
  } catch {
    return [];
  }
}

export async function updateDowntimeIncidentReason(id: string, incidentReason: string): Promise<{ success: boolean; history: DowntimeHistory }> {
  const res = await fetch(`/api/downtime-history/${id}/reason`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ incidentReason }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to update incident reason");
  }
  return res.json();
}

export async function deleteDowntimeHistory(id: string): Promise<{ success: boolean }> {
  const res = await fetch(`/api/downtime-history/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete downtime history record");
  return res.json();
}

export async function getBandwidthInterfaces(): Promise<{ success: boolean; interfaces: InterfaceStat[]; timestamp: string }> {
  const res = await fetch("/api/bandwidth/interfaces");
  if (!res.ok) throw new Error("Failed to fetch interface stats");
  return res.json();
}

export async function getBandwidthHistory(): Promise<BandwidthTestResult[]> {
  const res = await fetch("/api/bandwidth/history");
  if (!res.ok) throw new Error("Failed to fetch bandwidth history");
  return res.json();
}

export async function runInternetSpeedtest(): Promise<{ success: boolean; result: BandwidthTestResult }> {
  const res = await fetch("/api/bandwidth/speedtest/internet", {
    method: "POST"
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to run internet speedtest");
  }
  return res.json();
}

export async function runLocalSpeedtest(
  sourceIp: string,
  sourceName: string,
  targetIp: string,
  targetName?: string,
  serverId?: string
): Promise<{ success: boolean; result: BandwidthTestResult }> {
  const res = await fetch("/api/bandwidth/speedtest/local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sourceIp, sourceName, targetIp, targetName, serverId })
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to run local speedtest");
  }
  return res.json();
}

export async function changePassword(data: {
  userId: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<{ message: string; user: AppUser }> {
  const res = await fetch("/api/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Gagal mengubah password.");
  }
  return res.json();
}

export async function updateExclusion(
  id: string,
  data: { excludedMinutes?: number; reason?: string; status?: 'pending' | 'approved' | 'rejected'; approvedBy?: string }
): Promise<ExclusionRequest> {
  const res = await fetch(`/api/exclusions/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Gagal mengupdate eksklusi.");
  }
  return res.json();
}

export async function deleteExclusion(id: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`/api/exclusions/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Gagal menghapus eksklusi.");
  }
  return res.json();
}

// Maintenance Windows APIs
export async function getMaintenanceWindows(): Promise<any[]> {
  const res = await fetch("/api/maintenance/windows");
  if (!res.ok) throw new Error("Failed to fetch maintenance windows");
  const data = await res.json();
  return data.windows || [];
}

export async function createMaintenanceWindow(windowData: {
  title: string;
  description?: string;
  serverIds: string[];
  startTime: string;
  endTime: string;
}): Promise<any> {
  const res = await fetch("/api/maintenance/windows", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(windowData)
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to create maintenance window");
  }
  return res.json();
}

export async function updateMaintenanceWindow(id: string, windowData: any): Promise<any> {
  const res = await fetch(`/api/maintenance/windows/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(windowData)
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to update maintenance window");
  }
  return res.json();
}

export async function deleteMaintenanceWindow(id: string): Promise<any> {
  const res = await fetch(`/api/maintenance/windows/${id}`, {
    method: "DELETE"
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to delete maintenance window");
  }
  return res.json();
}

// Heuristic Anomaly APIs
export async function getAnomalies(): Promise<any[]> {
  const res = await fetch("/api/anomalies");
  if (!res.ok) throw new Error("Failed to fetch anomalies");
  const data = await res.json();
  return data.anomalies || [];
}

export async function getServerAnomalies(serverId: string): Promise<any[]> {
  const res = await fetch(`/api/anomalies/${serverId}`);
  if (!res.ok) throw new Error("Failed to fetch server anomalies");
  const data = await res.json();
  return data.anomalies || [];
}

// Multi-Channel Test Notifications
export async function testDiscordNotification(webhookUrl: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const res = await fetch("/api/settings/test-discord", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ webhookUrl })
  });
  return res.json();
}

export async function testSlackNotification(webhookUrl: string, channel?: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const res = await fetch("/api/settings/test-slack", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ webhookUrl, channel })
  });
  return res.json();
}

export async function testWhatsAppNotification(gatewayUrl: string, apiKey: string, targetNumber: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const res = await fetch("/api/settings/test-whatsapp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gatewayUrl, apiKey, targetNumber })
  });
  return res.json();
}

// 2FA TOTP APIs
export async function generate2faSecret(userId: string): Promise<{ success: boolean; secret: string; otpauthUrl?: string; otpAuthUrl?: string; error?: string }> {
  const res = await fetch("/api/auth/2fa/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal generate 2FA secret");
  return data;
}

export async function verifyAndEnable2fa(userId: string, token: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const res = await fetch("/api/auth/2fa/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, token }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal verifikasi 2FA code");
  return data;
}

export async function disable2fa(userId: string, password?: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const res = await fetch("/api/auth/2fa/disable", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal menonaktifkan 2FA");
  return data;
}

export async function resetUser2fa(targetUserId: string, operatorUsername?: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const res = await fetch("/api/security/reset-2fa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ targetUserId, operatorUsername }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal mereset 2FA pengguna");
  return data;
}

export async function getSecurityPolicy(): Promise<{ success: boolean; policy: { enforce2faSuperAdmin: boolean; enforce2faAllUsers: boolean } }> {
  const res = await fetch("/api/security/policy");
  if (!res.ok) throw new Error("Gagal memuat kebijakan keamanan");
  return res.json();
}

export async function updateSecurityPolicy(policy: { enforce2faSuperAdmin: boolean; enforce2faAllUsers: boolean }): Promise<{ success: boolean; policy: any; message?: string }> {
  const res = await fetch("/api/security/policy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(policy),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal menyimpan kebijakan keamanan");
  return data;
}

// Security Shield & Brute-Force Jailed IPs APIs
export async function getSecurityAudit(): Promise<{ 
  success: boolean; 
  auditLogs: any[]; 
  bannedIps: any[]; 
  stats?: { totalAttempts: number; successCount: number; failedCount: number; blockedCount: number };
  recentAttempts?: any[];
}> {
  const res = await fetch("/api/security/login-audit");
  if (!res.ok) throw new Error("Gagal memuat audit log keamanan");
  return res.json();
}

export async function unbanIp(ip: string): Promise<{ success: boolean; message?: string }> {
  const res = await fetch("/api/security/unban-ip", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ip }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal membuka blokir IP");
  return data;
}

export async function banIp(ip: string, reason?: string, durationMinutes?: number): Promise<{ success: boolean; message?: string }> {
  const res = await fetch("/api/security/ban-ip", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ip, reason, durationMinutes }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal memblokir IP");
  return data;
}

// Scheduled / On-Demand Report Digest API
export async function sendReportDigest(periodType: "weekly" | "monthly" | "on_demand" = "on_demand", emailTo?: string): Promise<{ success: boolean; message?: string; telegramResult?: any; emailResult?: any }> {
  const res = await fetch("/api/reports/send-digest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ periodType, emailTo }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal mengirimkan report digest");
  return data;
}

// Synthetic HTTP / REST API & Microservices Health Checker APIs
export async function getSyntheticMonitors(): Promise<HttpMonitorTarget[]> {
  try {
    const res = await fetch("/api/synthetic/monitors");
    if (!res.ok) return [];
    const json = await parseSafeJson<any>(res, { monitors: [] });
    if (Array.isArray(json)) return json;
    if (json && Array.isArray(json.monitors)) return json.monitors;
    return [];
  } catch {
    return [];
  }
}

export async function addSyntheticMonitor(data: Partial<HttpMonitorTarget>): Promise<HttpMonitorTarget> {
  const res = await fetch("/api/synthetic/monitors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Gagal menambahkan synthetic monitor");
  return json;
}

export async function updateSyntheticMonitor(id: string, data: Partial<HttpMonitorTarget>): Promise<HttpMonitorTarget> {
  const res = await fetch(`/api/synthetic/monitors/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Gagal memperbarui synthetic monitor");
  return json;
}

export async function deleteSyntheticMonitor(id: string): Promise<void> {
  const res = await fetch(`/api/synthetic/monitors/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const json = await res.json();
    throw new Error(json.error || "Gagal menghapus synthetic monitor");
  }
}

export async function testSyntheticProbe(params: {
  url: string;
  method?: "GET" | "POST" | "HEAD" | "PUT";
  headers?: Record<string, string>;
  body?: string;
  expectedStatusCode?: number;
  keywordAssertion?: string;
  timeoutMs?: number;
}): Promise<{
  success: boolean;
  statusCode: number;
  responseTimeMs: number;
  dnsTimeMs: number;
  tlsTimeMs: number;
  ttfbMs: number;
  responseBodySnippet?: string;
  errorMessage?: string;
}> {
  const res = await fetch("/api/synthetic/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Gagal melakukan live probe test");
  return json;
}





