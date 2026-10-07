import React, { useState, useEffect } from "react";
import { Server, ServerStatus } from "../../types";

export const LiveDowntimeTimer = React.memo(function LiveDowntimeTimer({ 
  startTime, 
  fallbackTime,
  badgeMode = false 
}: { 
  startTime?: string; 
  fallbackTime?: string;
  badgeMode?: boolean;
}) {
  const [elapsedText, setElapsedText] = useState<string>("00m 00s");

  useEffect(() => {
    const targetIso = startTime || fallbackTime;
    const startMs = targetIso ? new Date(targetIso).getTime() : NaN;
    
    // If no valid timestamp, default to beginning right now so it immediately starts counting 00m 01s, 00m 02s...
    const effectiveStartMs = !isNaN(startMs) && startMs > 0 ? startMs : Date.now();

    const update = () => {
      const nowMs = Date.now();
      const diffSec = Math.max(0, Math.floor((nowMs - effectiveStartMs) / 1000));

      const hours = Math.floor(diffSec / 3600);
      const mins = Math.floor((diffSec % 3600) / 60);
      const secs = diffSec % 60;

      if (hours > 0) {
        setElapsedText(`${hours}j ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`);
      } else {
        setElapsedText(`${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`);
      }
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startTime, fallbackTime]);

  if (badgeMode) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 animate-pulse">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
        {elapsedText}
      </span>
    );
  }

  return <>{elapsedText}</>;
});

// Helper function to check if a server node is marked as inactive
export const isServerInactive = (s: Server): boolean => {
  if (!s) return false;
  const sAny = s as any;
  const statusStr = String(s.status || "").toLowerCase().trim();
  const isInactiveProp = Boolean(s.isInactive) || String(s.isInactive) === "true" || String(s.isInactive) === "1";
  const isActiveProp = (sAny.is_active !== undefined && (sAny.is_active === false || String(sAny.is_active) === "false" || String(sAny.is_active) === "0")) ||
                       (sAny.isActive !== undefined && (sAny.isActive === false || String(sAny.isActive) === "false" || String(sAny.isActive) === "0"));
  const isEnabledProp = (sAny.enabled !== undefined && (sAny.enabled === false || String(sAny.enabled) === "false" || String(sAny.enabled) === "0"));

  return (
    isInactiveProp ||
    isActiveProp ||
    isEnabledProp ||
    statusStr === "inactive" ||
    statusStr === "disabled" ||
    statusStr === "nonaktif" ||
    statusStr === "off" ||
    statusStr === "mati"
  );
};

// Helper to distinguish UPS hardware devices from standard server nodes
export const isUpsServer = (s: Server): boolean => {
  if (!s) return false;
  return (
    s.monitoringType === "ups" ||
    (s.name || "").toLowerCase().includes("ups") ||
    (s.group || "").toLowerCase().includes("ups") ||
    (s.group || "").toLowerCase().includes("power") ||
    (s.operatingSystem || "").toLowerCase().includes("ups")
  );
};

// Helper to distinguish NTI environmental hardware devices from standard server nodes
export const isNtiServer = (s: Server): boolean => {
  if (!s) return false;
  return (
    s.ip === "192.168.6.4" ||
    s.monitoringType === "nti" ||
    (s.name || "").toLowerCase().includes("nti") ||
    (s.group || "").toLowerCase().includes("nti") ||
    (s.operatingSystem || "").toLowerCase().includes("nti")
  );
};

// Helper function to check if a server node is strictly DOWN / OFFLINE
export const isServerDown = (s: Server): boolean => {
  if (isServerInactive(s)) return false;

  // 1. Direct offline / down status
  if (s.status === "offline" || (s.status as string) === "down") return true;

  return false;
};

// Helper function to check if a server node has a WARNING / PERINGATAN condition (excluding DOWN)
export const isServerWarning = (s: Server): boolean => {
  if (isServerInactive(s)) return false;
  if (isServerDown(s)) return false;

  // 1. Direct status warning
  if (s.status === "warning") return true;

  // 2. High resource usage thresholds (Disk > 75%, CPU > 80%, RAM > 85%, Latency > 500ms)
  if (s.disk && s.disk > 75) return true;
  if (s.cpu && s.cpu > 80) return true;
  if (s.ram && s.ram > 85) return true;
  if (s.latency && s.latency > 500) return true;

  // 3. SSL certificate expired
  if (s.sslIsExpired || (s.sslDaysRemaining !== undefined && s.sslDaysRemaining <= 0)) return true;

  // 4. High temperature on sensor (over 32°C)
  if (s.temperature && s.temperature > 32) return true;

  // 5. Detected services contains down, warning, error, or offline status while host is online
  if (s.detectedServices && s.detectedServices.length > 0) {
    const hasPortIssue = s.detectedServices.some(svc => {
      const st = (svc.status || "").toLowerCase();
      return st === "down" || st === "offline" || st === "failed" || st === "warning" || st === "error";
    });
    if (hasPortIssue) return true;
  }

  // 6. Active services text list contains down, warning, error, bermasalah, kendala, timeout, or gagal
  if (s.activeServices && s.activeServices.length > 0) {
    const hasWarningText = s.activeServices.some(svcStr => {
      const lower = svcStr.toLowerCase();
      return lower.includes("down") || lower.includes("offline") || lower.includes("warning") || lower.includes("error") || lower.includes("bermasalah") || lower.includes("kendala") || lower.includes("timeout") || lower.includes("gagal");
    });
    if (hasWarningText) return true;
  }

  return false;
};

// Helper function to check if a server has any specific port or service down (while the host itself is online / reachable)
export const hasServerPortDown = (s: Server): boolean => {
  if (!s || isServerInactive(s) || isServerDown(s)) return false;

  // 1. Check detectedServices for down / offline / failed ports
  if (s.detectedServices && s.detectedServices.length > 0) {
    const hasDownPort = s.detectedServices.some(svc => {
      const st = (svc.status || "").toLowerCase();
      return st === "down" || st === "offline" || st === "failed";
    });
    if (hasDownPort) return true;
  }

  // 2. Check activeServices string list for down / offline / closed ports
  if (s.activeServices && s.activeServices.length > 0) {
    const hasDownService = s.activeServices.some(svcStr => {
      const lower = svcStr.toLowerCase();
      return lower.includes("down") || lower.includes("offline") || lower.includes("closed") || lower.includes("mati") || lower.includes("putus");
    });
    if (hasDownService) return true;
  }

  return false;
};

export interface ServiceBadgeItem {
  port: number;
  name: string;
  category?: string;
  latency?: number;
  status: "active" | "down" | "warning";
  displayName: string;
  isDown: boolean;
}

export const getServerServiceBadges = (srv: Server): ServiceBadgeItem[] => {
  if (!srv) return [];
  const isHostOffline = srv.status === "offline" || (srv.status as string) === "down";

  if (srv.detectedServices && srv.detectedServices.length > 0) {
    return srv.detectedServices.map(svc => {
      const st = (svc.status || "").toLowerCase();
      const isDown = isHostOffline || st === "down" || st === "offline" || st === "failed";
      let displayName = svc.name || (svc.port > 0 ? `Port ${svc.port}` : "ICMP Ping");
      if (svc.port === 0 || svc.name?.toLowerCase().includes("icmp") || svc.name?.toLowerCase().includes("ping")) {
        const lat = Math.max(1, Math.round(svc.latency || srv.latency || 1));
        displayName = `ICMP Ping (${lat} ms)`;
      } else if (!displayName.includes(`Port ${svc.port}`) && !displayName.includes(`(Port ${svc.port})`)) {
        displayName = `${displayName} (Port ${svc.port})`;
      }
      return {
        port: svc.port,
        name: svc.name,
        category: svc.category,
        latency: svc.latency,
        status: isDown ? "down" : (st === "warning" ? "warning" : "active"),
        displayName: formatServiceText(displayName),
        isDown
      };
    });
  }

  if (srv.activeServices && srv.activeServices.length > 0) {
    return srv.activeServices.map(svcStr => {
      const portMatch = svcStr.match(/Port\s*(\d+)/i);
      const port = portMatch ? parseInt(portMatch[1], 10) : 0;
      const lower = svcStr.toLowerCase();
      const isDown = isHostOffline || lower.includes("down") || lower.includes("offline") || lower.includes("mati") || lower.includes("putus");
      return {
        port,
        name: svcStr,
        status: isDown ? "down" : "active",
        displayName: formatServiceText(svcStr),
        isDown
      };
    });
  }

  return [];
};

// Helper function to check if a server node or any of its monitored services has an issue or is down
export const checkServerOrServiceIssue = (s: Server): boolean => {
  return isServerDown(s) || isServerWarning(s);
};

// Multi-token search matcher across all server attributes & protocols
export const matchServerSearch = (s: Server, query: string): boolean => {
  if (!s || isUpsServer(s) || isNtiServer(s)) return false;
  if (!query || !query.trim()) return true;

  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  
  const protocolText = s.monitoringType === "snmp" ? "snmp traps snmpv2 snmpv3" :
                       (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent") ? "zabbix agent zabbix" :
                       "icmp ping ping echo";
                       
  const statusText = s.isInactive ? "inactive nonaktif" :
                     checkServerOrServiceIssue(s) ? "bermasalah down warning issue problem error" :
                     "online normal ok active";

  const servicesText = (s.activeServices || []).join(" ");

  const searchableText = [
    s.name || "",
    s.ip || "",
    s.group || "",
    s.operatingSystem || "",
    s.monitoringType || "",
    protocolText,
    statusText,
    servicesText,
    s.details?.notes || "",
  ].join(" ").toLowerCase();

  return tokens.every(token => searchableText.includes(token));
};

// Helper function to calculate server status priority score (1: Down/Offline, 2: Warning/Issue, 3: Normal/Online)
export const getServerStatusPriorityScore = (s: Server): number => {
  const isDown = s.status === "offline" || (s.status as string) === "down" || (s.status as string) === "error";
  const isExpired = s.sslIsExpired || (s.sslDaysRemaining !== undefined && s.sslDaysRemaining <= 0);
  const isWarning = s.status === "warning" || isExpired || checkServerOrServiceIssue(s);

  if (isDown) return 1;
  if (isWarning) return 2;
  return 3;
};

// Helper function to clean ping service latency strings to whole integers without decimals
export const formatServiceText = (svcStr: string): string => {
  if (!svcStr) return "";
  return svcStr.replace(/(ICMP Ping|Ping)\s*\((?:[\d\.,]+)\s*ms\)/gi, (match, prefix) => {
    const numMatch = match.match(/[\d\.]+/);
    if (!numMatch) return `${prefix} (1 ms)`;
    const val = parseFloat(numMatch[0]);
    const rounded = Math.max(1, Math.round(val));
    return `${prefix} (${rounded} ms)`;
  });
};

export interface ServerWarningInfo {
  isWarning: boolean;
  summary: string;
  reasons: string[];
}

export const getServerWarningDetails = (s: Server, isId: boolean = false): ServerWarningInfo => {
  if (!s || isServerInactive(s) || isServerDown(s)) {
    return { isWarning: false, summary: "", reasons: [] };
  }

  const reasons: string[] = [];
  const sAny = s as any;

  // 1. Storage / Disk
  if (s.disk && s.disk > 75) {
    reasons.push(isId 
      ? `Kapasitas Disk mencapai ${s.disk}% (Batas > 75%)` 
      : `Disk Space usage reached ${s.disk}% (Threshold > 75%)`
    );
  }

  // 2. CPU
  if (s.cpu && s.cpu > 80) {
    reasons.push(isId 
      ? `Beban CPU tinggi: ${s.cpu}% (Batas > 80%)` 
      : `High CPU load: ${s.cpu}% (Threshold > 80%)`
    );
  }

  // 3. RAM
  if (s.ram && s.ram > 85) {
    reasons.push(isId 
      ? `Penggunaan RAM: ${s.ram}% (Batas > 85%)` 
      : `High RAM usage: ${s.ram}% (Threshold > 85%)`
    );
  }

  // 4. Latency / Network Delay
  if (s.latency && s.latency > 500) {
    reasons.push(isId 
      ? `Latensi tinggi: ${Math.round(s.latency)} ms (Batas > 500ms)` 
      : `High Latency: ${Math.round(s.latency)} ms (Threshold > 500ms)`
    );
  }

  // 5. SSL
  if (s.sslIsExpired || (s.sslDaysRemaining !== undefined && s.sslDaysRemaining <= 0)) {
    reasons.push(isId ? `Sertifikat SSL telah kadaluarsa` : `SSL certificate has expired`);
  } else if (s.sslDaysRemaining !== undefined && s.sslDaysRemaining <= 14) {
    reasons.push(isId 
      ? `Sertifikat SSL akan habis (${s.sslDaysRemaining} hari tersisa)` 
      : `SSL certificate expiring soon (${s.sslDaysRemaining} days remaining)`
    );
  }

  // 6. Sensor Temperature
  if (s.temperature && s.temperature > 32) {
    reasons.push(isId 
      ? `Suhu sensor tinggi: ${s.temperature}°C (Batas > 32°C)` 
      : `High sensor temperature: ${s.temperature}°C (Threshold > 32°C)`
    );
  }

  // 7. Detected Services issues
  if (s.detectedServices && s.detectedServices.length > 0) {
    s.detectedServices.forEach(svc => {
      const st = (svc.status || "").toLowerCase();
      if (st === "down" || st === "offline" || st === "failed") {
        reasons.push(isId 
          ? `Layanan Port ${svc.port} (${svc.name}): Port Down / Tidak Aktif` 
          : `Service Port ${svc.port} (${svc.name}): Port Down / Closed`
        );
      } else if (st === "warning" || st === "error") {
        reasons.push(isId 
          ? `Layanan Port ${svc.port} (${svc.name}): Status ${svc.status}` 
          : `Service Port ${svc.port} (${svc.name}): Status ${svc.status}`
        );
      }
    });
  }

  // 8. Active Services string alert
  if (s.activeServices && s.activeServices.length > 0) {
    s.activeServices.forEach(svcStr => {
      const lower = svcStr.toLowerCase();
      if (lower.includes("down") || lower.includes("offline")) {
        reasons.push(isId ? `Layanan Tidak Aktif: ${svcStr}` : `Inactive Service: ${svcStr}`);
      } else if (lower.includes("warning") || lower.includes("error") || lower.includes("bermasalah") || lower.includes("kendala") || lower.includes("timeout") || lower.includes("gagal")) {
        reasons.push(isId ? `Peringatan Layanan: ${svcStr}` : `Service Alert: ${svcStr}`);
      }
    });
  }

  // 9. Trigger alerts / Incident Comment / Notes / Direct warning status
  if (s.incidentComment) {
    reasons.push(s.incidentComment);
  }
  if (sAny.problemDescription || sAny.alertMessage || sAny.warningMessage || sAny.errorMessage) {
    reasons.push(sAny.problemDescription || sAny.alertMessage || sAny.warningMessage || sAny.errorMessage);
  }
  if (s.details?.notes) {
    reasons.push(s.details.notes);
  }

  // 10. Ping packet loss or ping history inspection
  if (s.ping_history && Array.isArray(s.ping_history) && s.ping_history.length > 0) {
    const failedPings = s.ping_history.filter(p => p === false).length;
    if (failedPings > 0) {
      const dropPct = Math.round((failedPings / s.ping_history.length) * 100);
      reasons.push(isId 
        ? `Terdeteksi Packet Loss / Gagal Ping: ${dropPct}% (${failedPings}/${s.ping_history.length} paket)` 
        : `Packet Loss / Ping drop detected: ${dropPct}% (${failedPings}/${s.ping_history.length} packets)`
      );
    }
  }

  const isWarn = isServerWarning(s) || reasons.length > 0;
  if (!isWarn) {
    return { isWarning: false, summary: "", reasons: [] };
  }

  if (reasons.length === 0) {
    if (s.latency && s.latency > 50) {
      reasons.push(isId 
        ? `Latensi jaringan mengalami perlambatan (${Math.round(s.latency)} ms)` 
        : `Network latency delay detected (${Math.round(s.latency)} ms)`
      );
    } else if (s.monitoringType === "ping" || (s.monitoringType as any) === "icmp_ping") {
      reasons.push(isId 
        ? "Respon ICMP Ping tidak stabil / terdapat fluktuasi koneksi" 
        : "ICMP Ping response unstable / connection fluctuation detected"
      );
    } else if (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent") {
      reasons.push(isId 
        ? "Zabbix Agent memicu indikator trigger peringatan pada node" 
        : "Zabbix Agent trigger alert condition active on node"
      );
    } else if (s.monitoringType === "snmp") {
      reasons.push(isId 
        ? "SNMP Trap melaporkan status peringatan pada antarmuka/perangkat" 
        : "SNMP Trap reported warning state on device interface"
      );
    } else {
      reasons.push(isId 
        ? "Status node ditandai Peringatan (Warning) oleh mesin monitoring" 
        : "Node flagged with Warning status by monitoring engine"
      );
    }
  }

  // Summary for inline subtext (short & punchy)
  let summary = "";
  const downSvc = s.detectedServices?.find(svc => {
    const st = (svc.status || "").toLowerCase();
    return st === "down" || st === "offline" || st === "failed";
  });

  if (s.disk && s.disk > 75) summary = `Disk ${s.disk}%`;
  else if (s.cpu && s.cpu > 80) summary = `CPU ${s.cpu}%`;
  else if (s.ram && s.ram > 85) summary = `RAM ${s.ram}%`;
  else if (downSvc) summary = `Port ${downSvc.port || downSvc.name} Down`;
  else if (s.sslIsExpired || (s.sslDaysRemaining !== undefined && s.sslDaysRemaining <= 0)) summary = `SSL Expired`;
  else if (s.latency && s.latency > 500) summary = `Ping ${Math.round(s.latency)}ms`;
  else if (s.temperature && s.temperature > 32) summary = isId ? `Suhu ${s.temperature}°C` : `Temp ${s.temperature}°C`;
  else {
    const first = reasons[0];
    if (first.length <= 18) {
      summary = first;
    } else {
      summary = first.slice(0, 16) + "...";
    }
  }

  return { isWarning: true, summary, reasons };
};


