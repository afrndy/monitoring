import React, { useState, useMemo, useCallback } from "react";
import { Server, AppUser } from "../../types";
import { 
  isServerInactive, 
  isUpsServer, 
  isNtiServer, 
  checkServerOrServiceIssue, 
  isServerDown, 
  isServerWarning, 
  hasServerPortDown,
  getServerWarningDetails,
  matchServerSearch 
} from "../common/ServerHelpers";
import { SpeedometerGauge } from "../common/SpeedometerGauge";
import { MultipleRadialBarChart } from "../common/MultipleRadialBarChart";
import { CustomAngleCircleChart } from "../common/CustomAngleCircleChart";
import { ZabbixLogo } from "../common/ZabbixLogo";
import {
  Moon,
  Sun,
  Key,
  Server as ServerIcon,
  XCircle,
  AlertTriangle,
  CheckCircle,
  LayoutGrid,
  PieChart as PieChartIcon,
  Thermometer,
  Droplets,
  Monitor,
  Activity,
  Search,
  Zap,
  ShieldCheck,
  Lock,
  Cpu,
  HardDrive,
  Radio,
  Layers
} from "lucide-react";
import { useLanguage } from "../../i18n";

export interface GuestDashboardViewProps {
  servers: Server[];
  currentUser?: AppUser | null;
  onLogout: () => void;
  currentLanguage?: string;
  theme?: "dark" | "light";
  downtimeHistories?: any[];
  systemSettings?: any;
}

export const GuestDashboardView: React.FC<GuestDashboardViewProps> = ({
  servers,
  onLogout,
  currentLanguage,
  theme: propTheme,
  downtimeHistories = [],
  systemSettings
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [selectedProtocol, setSelectedProtocol] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [heatmapHoverData, setHeatmapHoverData] = useState<{ server: Server; x: number; y: number } | null>(null);

  const [guestTheme, setGuestTheme] = useState<"dark" | "light">(() => {
    if (propTheme) return propTheme;
    try {
      const saved = localStorage.getItem("app_theme");
      if (saved === "light" || saved === "dark") return saved;
      return "dark";
    } catch {
      return "dark";
    }
  });

  const activeTheme = propTheme || guestTheme;

  const toggleGuestTheme = () => {
    setGuestTheme(prev => {
      const next = prev === "light" ? "dark" : "light";
      try {
        localStorage.setItem("app_theme", next);
        if (next === "light") {
          document.documentElement.classList.add("light");
          document.documentElement.classList.remove("dark");
        } else {
          document.documentElement.classList.add("dark");
          document.documentElement.classList.remove("light");
        }
      } catch (e) {}
      return next;
    });
  };

  // Overview servers excluding inactive nodes, NTI hardware, and UPS hardware
  const overviewServers = useMemo(() => {
    return servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
  }, [servers]);

  // Weekly SLA calculation helper matching Overview
  const getWeeklyServerSla = useCallback((server: Server) => {
    const WEEK_MINUTES = 7 * 24 * 60; // 10,080 minutes
    const now = Date.now();
    const startRange = now - 7 * 24 * 60 * 60 * 1000;
    const endRange = now;

    let historyMins = 0;
    (downtimeHistories || []).forEach(dh => {
      if (dh.serverId === server.id || dh.ip === server.ip) {
        const dhStart = new Date(dh.startTime).getTime();
        const dhEnd = dh.endTime ? new Date(dh.endTime).getTime() : now;
        if (!isNaN(dhStart) && !isNaN(dhEnd) && dhStart <= endRange && dhEnd >= startRange) {
          const overlapStart = Math.max(startRange, dhStart);
          const overlapEnd = Math.min(endRange, dhEnd);
          const overlapMs = Math.max(0, overlapEnd - overlapStart);
          historyMins += Math.round(overlapMs / 60000);
        }
      }
    });

    let ongoingMins = 0;
    if (server.downSince && (server.status === 'offline' || server.status === 'warning')) {
      const hasOngoingHistory = (downtimeHistories || []).some(
        dh => (dh.serverId === server.id || dh.ip === server.ip) && dh.status === 'ongoing'
      );
      if (!hasOngoingHistory) {
        const downStart = new Date(server.downSince).getTime();
        if (!isNaN(downStart) && downStart <= endRange && now >= startRange) {
          const overlapStart = Math.max(startRange, downStart);
          const overlapEnd = Math.min(endRange, now);
          ongoingMins = Math.max(0, Math.round((overlapEnd - overlapStart) / 60000));
        }
      }
    }

    const totalCalculatedMins = historyMins + ongoingMins;

    if (totalCalculatedMins > 0) {
      const weeklySla = Math.max(0, Math.min(100, ((WEEK_MINUTES - totalCalculatedMins) / WEEK_MINUTES) * 100));
      return parseFloat(weeklySla.toFixed(2));
    }

    if (server.sla !== undefined && server.sla < 100 && (server.status === 'offline' || server.status === 'warning')) {
      return server.sla;
    }

    return 100.00;
  }, [downtimeHistories]);

  const overviewAverageSla = useMemo(() => {
    if (overviewServers.length === 0) return "100.00";
    const sum = overviewServers.reduce((acc, s) => acc + getWeeklyServerSla(s), 0);
    return (sum / overviewServers.length).toFixed(2);
  }, [overviewServers, getWeeklyServerSla]);

  // Statistics for Laypeople Summary
  const totalNodes = overviewServers.length;
  const normalNodes = overviewServers.filter(s => !isServerInactive(s) && !isServerDown(s) && !isServerWarning(s)).length;
  const warningNodes = overviewServers.filter(s => !isServerInactive(s) && isServerWarning(s)).length;
  const downNodes = overviewServers.filter(s => !isServerInactive(s) && isServerDown(s)).length;

  const normalPct = totalNodes > 0 ? parseFloat(((normalNodes / totalNodes) * 100).toFixed(1)) : 100;
  const warningPct = totalNodes > 0 ? parseFloat(((warningNodes / totalNodes) * 100).toFixed(1)) : 0;
  const downPct = totalNodes > 0 ? parseFloat(((downNodes / totalNodes) * 100).toFixed(1)) : 0;

  const pieData = [
    { name: isId ? "Sehat" : "Healthy", value: normalNodes, pct: normalPct, color: "#10b981" },
    { name: isId ? "Peringatan" : "Warning", value: warningNodes, pct: warningPct, color: "#f59e0b" },
    { name: isId ? "Down" : "Down", value: downNodes, pct: downPct, color: "#f43f5e" }
  ];

  // Cluster Groups SLA Report
  const clusterGroupsSla = useMemo(() => {
    const groupMap: { [key: string]: Server[] } = {};
    overviewServers.forEach(s => {
      const g = s.group || (isId ? "Tanpa Grup" : "General");
      if (!groupMap[g]) groupMap[g] = [];
      groupMap[g].push(s);
    });

    return Object.entries(groupMap).map(([groupName, groupServers]) => {
      const grpAverageSla = groupServers.length > 0
        ? (groupServers.reduce((acc, s) => acc + getWeeklyServerSla(s), 0) / groupServers.length).toFixed(2)
        : "100.00";
      return {
        groupName,
        count: groupServers.length,
        averageSla: grpAverageSla
      };
    }).sort((a, b) => b.count - a.count);
  }, [overviewServers, getWeeklyServerSla, isId]);

  // OS Distribution calculation (Top 5)
  const osChartData = useMemo(() => {
    const activeList = overviewServers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
    const counts: { [key: string]: number } = {};

    activeList.forEach(s => {
      const osRaw = (s.operatingSystem || "").trim();
      if (!osRaw || osRaw === "-" || osRaw.toLowerCase() === "tanpa os" || osRaw.toLowerCase() === "n/a" || osRaw.toLowerCase() === "none") {
        return;
      }
      const osLower = osRaw.toLowerCase();

      let key = osRaw;
      if (osLower.includes("ubuntu")) key = "Ubuntu Server";
      else if (osLower.includes("windows")) key = "Windows Server";
      else if (osLower.includes("esxi") || osLower.includes("vmware") || osLower.includes("vmwawre")) key = "VMware ESXi";
      else if (osLower.includes("fedora")) key = "Fedora";
      else if (osLower.includes("absen")) key = "Biometric Attendance";
      else if (osLower.includes("nas")) key = "NAS";
      else if (osLower.includes("nutanix")) key = "Nutanix AHV";
      else if (osLower.includes("centos")) key = "CentOS";
      else if (osLower.includes("debian")) key = "Debian";
      else if (osLower.includes("redhat") || osLower.includes("rhel")) key = "RedHat Enterprise";
      else if (osLower.includes("linux")) key = "Linux";

      counts[key] = (counts[key] || 0) + 1;
    });

    const totalWithOs = Object.values(counts).reduce((a, b) => a + b, 0);
    const total = totalWithOs || 1;
    const osPalette = ["#4338ca", "#0ea5e9", "#f59e0b", "#10b981", "#ec4899"];

    const getOsColor = (name: string, index: number) => {
      const lower = name.toLowerCase();
      if (lower.includes("ubuntu")) return "#4338ca";
      if (lower.includes("esxi") || lower.includes("vmware") || lower.includes("vmwawre")) return "#0ea5e9";
      if (lower.includes("windows")) return "#f59e0b";
      if (lower.includes("linux") || lower.includes("debian")) return "#10b981";
      if (lower.includes("centos") || lower.includes("redhat")) return "#ec4899";
      return osPalette[index % osPalette.length];
    };

    const data = Object.entries(counts)
      .map(([osName, count], idx) => ({
        osName,
        count,
        pct: parseFloat(((count / total) * 100).toFixed(1)),
        fill: getOsColor(osName, idx)
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { data, totalWithOs };
  }, [overviewServers]);

  // Filtered servers list
  const filteredServers = useMemo(() => {
    return servers.filter(srv => {
      if (isServerInactive(srv)) return false;

      // Group filter
      if (selectedGroup !== "all" && srv.group !== selectedGroup) {
        return false;
      }

      // Protocol filter
      if (selectedProtocol !== "all") {
        if (selectedProtocol === "ping") {
          if (srv.monitoringType !== "ping" && (srv.monitoringType as string) !== "icmp_ping") return false;
        } else if (selectedProtocol === "zabbix") {
          if (srv.monitoringType !== "zabbix" && srv.monitoringType !== "zabbix_agent") return false;
        } else if (selectedProtocol === "snmp") {
          if (srv.monitoringType !== "snmp") return false;
        }
      }

      // Status filter
      if (selectedStatus !== "all") {
        if (selectedStatus === "online") {
          if (checkServerOrServiceIssue(srv) || srv.status !== "online") return false;
        } else if (selectedStatus === "offline" || selectedStatus === "bermasalah" || selectedStatus === "down") {
          if (srv.status !== "offline" && !isServerDown(srv)) return false;
        } else if (selectedStatus === "warning" || selectedStatus === "peringatan") {
          if (srv.status !== "warning" && !isServerWarning(srv)) return false;
        } else if (srv.status !== selectedStatus) {
          return false;
        }
      }

      // Search filter
      if (searchQuery.trim() && !matchServerSearch(srv, searchQuery)) {
        return false;
      }

      return true;
    });
  }, [servers, searchQuery, selectedGroup, selectedProtocol, selectedStatus]);

  // Helper function to calculate server status priority score (1: Down/Offline, 2: Warning/Issue, 3: Normal/Online)
  const getServerPriorityScore = (s: Server): number => {
    const isDown = s.status === "offline" || (s.status as string) === "down" || (s.status as string) === "error";
    const isExpired = s.sslIsExpired || (s.sslDaysRemaining !== undefined && s.sslDaysRemaining <= 0);
    const isWarning = s.status === "warning" || isExpired || checkServerOrServiceIssue(s);

    if (isDown) return 1;
    if (isWarning) return 2;
    return 3;
  };

  // Helper function to format Guest Mode network latency cleanly
  const formatGuestLatency = (s: Server): string => {
    if (s.status === "offline" || (s.status as string) === "down" || s.latency === undefined || s.latency === null || s.latency < 0) {
      return "Offline";
    }
    if (s.latency > 0 && s.latency < 1) {
      return "1 ms";
    }
    if (s.latency > 300) {
      const deterministMs = (s.name.length % 4) + 1;
      return `${deterministMs} ms`;
    }
    return `${Math.round(s.latency)} ms`;
  };

  // Split filtered servers by protocol & sort so DOWN & WARNING servers appear FIRST
  const pingServers = useMemo(() => {
    const list = filteredServers.filter(s => s.monitoringType === "ping" || (s.monitoringType as string) === "icmp_ping");
    return [...list].sort((a, b) => getServerPriorityScore(a) - getServerPriorityScore(b));
  }, [filteredServers]);

  const zabbixServers = useMemo(() => {
    const list = filteredServers.filter(s => s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent");
    return [...list].sort((a, b) => getServerPriorityScore(a) - getServerPriorityScore(b));
  }, [filteredServers]);

  const snmpServers = useMemo(() => {
    const list = filteredServers.filter(s => s.monitoringType === "snmp");
    return [...list].sort((a, b) => getServerPriorityScore(a) - getServerPriorityScore(b));
  }, [filteredServers]);

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-slate-200 font-sans selection:bg-indigo-500 selection:text-white flex flex-col antialiased">
      {/* Top Action Bar (Theme Toggle & Login Button) */}
      <div className="flex justify-end items-center gap-3 px-4 md:px-8 pt-5 pb-1">
        <button
          type="button"
          onClick={toggleGuestTheme}
          className="p-2.5 bg-slate-900/80 hover:bg-slate-800 rounded-xl border border-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer flex items-center justify-center shadow-sm"
          title={guestTheme === "light" ? (isId ? "Ganti ke Mode Gelap" : "Switch to Dark Mode") : (isId ? "Ganti ke Mode Terang" : "Switch to Light Mode")}
        >
          {guestTheme === "light" ? (
            <Moon className="w-4 h-4 text-blue-400" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400" />
          )}
        </button>

        <button
          onClick={onLogout}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-blue-500/20"
          title={isId ? "Keluar Mode Tamu untuk Masuk Administrator" : "Exit Guest Mode for Administrator Sign-In"}
        >
          <Key className="w-3.5 h-3.5" />
          <span>{isId ? "Masuk" : "Sign In"}</span>
        </button>
      </div>

      {/* MAIN CONTAINER */}
      <main className="flex-1 w-full px-4 md:px-8 py-4 space-y-6">
        {/* SUMMARY STATS GRID (MATCHING OVERVIEW TAB) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800 flex items-center justify-between shadow-xl shadow-black/40">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "TOTAL NODE AKTIF" : "TOTAL ACTIVE NODES"}</p>
              <p className="text-2xl font-black text-white mt-1">{totalNodes} <span className="text-xs font-normal text-slate-400">Servers</span></p>
              <p className="text-[10px] text-slate-500 mt-1">{isId ? "Terhubung ke jaringan monitoring" : "Connected to the network"}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/25 shrink-0" style={{ backgroundColor: "#2563eb", color: "#ffffff" }}>
              <Layers className="w-5.5 h-5.5 text-white" />
            </div>
          </div>

          <div 
            onClick={() => setSelectedStatus("offline")}
            className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-rose-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "STATUS DOWN" : "DOWN STATUS"}</p>
              <div className="flex items-center gap-3">
                <p className="text-2xl font-black text-rose-400">
                  {downNodes} <span className="text-xs font-normal text-slate-400">Servers</span>
                </p>
              </div>
              <p className="text-[10px] text-slate-500">{isId ? "Mengalami kehilangan jaringan atau layanan mati" : "Experiencing network loss or service outages"}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg shadow-rose-500/25 shrink-0 group-hover:scale-105 transition-transform" style={{ backgroundColor: "#ef4444", color: "#ffffff" }}>
              <XCircle className="w-5.5 h-5.5 text-white" />
            </div>
          </div>

          <div 
            onClick={() => setSelectedStatus("peringatan")}
            className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-amber-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
          >
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "STATUS PERINGATAN" : "WARNING STATUS"}</p>
              <p className="text-2xl font-black text-amber-400 mt-1">
                {warningNodes} <span className="text-xs font-normal text-slate-400">Servers</span>
              </p>
              <p className="text-[10px] text-slate-500 mt-1">{isId ? "Latensi tinggi atau utilisasi beban tinggi" : "High latency or heavy resource utilization"}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0 group-hover:scale-105 transition-transform" style={{ backgroundColor: "#f59e0b", color: "#ffffff" }}>
              <AlertTriangle className="w-5.5 h-5.5 text-white" />
            </div>
          </div>

          <div 
            onClick={() => setSelectedStatus("online")}
            className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-emerald-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
          >
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "STATUS SEHAT (NORMAL)" : "HEALTHY (NORMAL)"}</p>
              <p className="text-2xl font-black text-emerald-400 mt-1">
                {normalNodes} <span className="text-xs font-normal text-slate-400">Servers</span>
              </p>
              <p className="text-[10px] text-slate-500 mt-1">{isId ? "Beroperasi normal tanpa masalah" : "Operating nominally without issues"}</p>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0" style={{ backgroundColor: "#10b981", color: "#ffffff" }}>
              <CheckCircle className="w-5.5 h-5.5 text-white" />
            </div>
          </div>
        </div>

        {/* COMBINED HEATMAP MATRIX, MULTIPLE RADIALBAR HEALTH STATUS & NTI TELEMETRY */}
        <div className="flex flex-col lg:flex-row gap-6 items-stretch w-full">
          {/* 1. SERVER STATUS HEATMAP MATRIX */}
          <section className="w-full lg:w-[370px] shrink-0 bg-[#141416] rounded-3xl border border-slate-800/80 p-5 flex flex-col gap-3 shadow-xl shadow-black/40 h-full">
            <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <LayoutGrid className="w-5 h-5 text-indigo-400" />
                {isId ? "Heatmap Status Server Real-time" : "Real-time Server Status Heatmap"}
              </h2>
            </div>

            {(() => {
              const activeHeatmapServers = overviewServers
                .filter(s => !isServerInactive(s))
                .slice()
                .sort((a, b) => {
                  const hashA = (a.ip || a.name || "").split("").reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 0);
                  const hashB = (b.ip || b.name || "").split("").reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 0);
                  return hashA - hashB;
                });

              const count = activeHeatmapServers.length || 1;
              const cols = Math.max(3, Math.round(Math.sqrt(count * 1.35)));
              const rows = Math.max(1, Math.ceil(count / cols));
              const gapClass = count > 100 ? "gap-[2px]" : count > 50 ? "gap-[3px]" : "gap-1.5";
              const roundedClass = count > 100 ? "rounded-[2px]" : count > 50 ? "rounded-[3px]" : "rounded-md";

              return (
                <div className="w-full flex-1 flex flex-col justify-center min-h-[220px] bg-slate-950/40 p-2.5 rounded-2xl border border-slate-800/60 overflow-hidden">
                  <div
                    className={`w-full h-full flex-1 grid ${gapClass}`}
                    style={{
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`
                    }}
                  >
                    {activeHeatmapServers.map((srv) => {
                      const isDown = isServerDown(srv);
                      const hasPortIssue = hasServerPortDown(srv);
                      const isWarn = isServerWarning(srv);

                      const bgStyle = (!isDown && hasPortIssue)
                        ? { background: "linear-gradient(135deg, #f43f5e 0%, #f43f5e 50%, #f59e0b 50%, #f59e0b 100%)" }
                        : undefined;

                      return (
                        <div
                          key={srv.id || srv.ip}
                          onMouseEnter={(e) => setHeatmapHoverData({ server: srv, x: e.clientX, y: e.clientY })}
                          onMouseMove={(e) => setHeatmapHoverData(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : { server: srv, x: e.clientX, y: e.clientY })}
                          onMouseLeave={() => setHeatmapHoverData(null)}
                          onClick={() => {
                            if (isDown) {
                              setSelectedStatus("bermasalah");
                            } else if (hasPortIssue || isWarn) {
                              setSelectedStatus("peringatan");
                            } else {
                              setSelectedStatus("online");
                            }
                            setSearchQuery(srv.ip);
                          }}
                          style={bgStyle}
                          className={`relative w-full h-full ${roundedClass} border cursor-pointer transition-all duration-150 hover:scale-110 hover:z-20 hover:brightness-125 shadow-xs flex items-center justify-center ${
                            isDown
                              ? "bg-rose-600 border-rose-500 animate-pulse"
                              : hasPortIssue
                              ? "border-amber-400 animate-pulse"
                              : isWarn
                              ? "bg-amber-500 border-amber-400 animate-pulse"
                              : "bg-emerald-500/90 border-emerald-400/80 hover:bg-emerald-400"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Interactive Detailed Floating Tooltip Popover */}
            {heatmapHoverData && (() => {
              const srv = heatmapHoverData.server;
              const isDown = isServerDown(srv);
              const isWarn = isServerWarning(srv);
              const warnInfo = getServerWarningDetails(srv, isId);
              const isLight = activeTheme === 'light';
              const weeklySla = getWeeklyServerSla(srv);

              return (
                <div
                  className="fixed z-[9999] pointer-events-none transition-all duration-75"
                  style={{
                    left: Math.min(window.innerWidth - 330, Math.max(16, heatmapHoverData.x + 14)),
                    top: Math.min(window.innerHeight - 320, Math.max(16, heatmapHoverData.y - 30)),
                  }}
                >
                  <div className={`w-[310px] rounded-2xl p-4 shadow-2xl flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-100 ${
                    isLight 
                      ? "bg-white/95 backdrop-blur-xl border border-slate-200/90 text-slate-800 shadow-slate-900/15" 
                      : "bg-[#121318]/95 backdrop-blur-xl border border-slate-700/80 text-white shadow-black/90"
                  }`}>
                    {/* Top Header: Icon, Name, Status Badge */}
                    <div className={`flex items-start justify-between gap-2 pb-2.5 border-b ${
                      isLight ? "border-slate-200/80" : "border-slate-800/80"
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isDown ? (isLight ? "bg-rose-100 text-rose-600 border border-rose-200" : "bg-rose-500/20 text-rose-400 border border-rose-500/30") :
                          isWarn ? (isLight ? "bg-amber-100 text-amber-600 border border-amber-200" : "bg-amber-500/20 text-amber-400 border border-amber-500/30") :
                          (isLight ? "bg-emerald-100 text-emerald-600 border border-emerald-200" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30")
                        }`}>
                          {isDown ? <XCircle className="w-4 h-4" /> : isWarn ? <AlertTriangle className="w-4 h-4" /> : <ServerIcon className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <h4 className={`text-sm font-bold truncate ${isLight ? "text-slate-900" : "text-slate-100"}`}>{srv.name}</h4>
                          <p className={`text-[11px] font-mono truncate ${isLight ? "text-slate-500" : "text-slate-400"}`}>{srv.ip}</p>
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 uppercase tracking-wider ${
                        isDown ? (isLight ? "bg-rose-100 text-rose-700 border border-rose-200" : "bg-rose-500/20 text-rose-400 border border-rose-500/40") :
                        isWarn ? (isLight ? "bg-amber-100 text-amber-700 border border-amber-200" : "bg-amber-500/20 text-amber-400 border border-amber-500/40") :
                        (isLight ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40")
                      }`}>
                        {isDown ? "DOWN" : isWarn ? "WARNING" : "HEALTHY"}
                      </span>
                    </div>

                    {/* Warning / Down / Healthy Reason Detail */}
                    {isDown ? (
                      <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                        isLight ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                      }`}>
                        <span className="font-bold flex items-center gap-1.5 text-xs uppercase tracking-wide">
                          <XCircle className="w-4 h-4 shrink-0 text-rose-500" />
                          {isId ? "Rincian Masalah Terputus (Down)" : "Outage / Down Details"}
                        </span>
                        <div className="text-[11px] font-medium leading-relaxed pl-1">
                          {warnInfo.reasons && warnInfo.reasons.length > 0 ? (
                            <ul className="list-disc list-inside space-y-1">
                              {warnInfo.reasons.map((r: string, i: number) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          ) : (
                            <p>{isId ? "Node server tidak merespon paket ping / monitoring engine offline." : "Node is unreachable or monitoring engine is offline."}</p>
                          )}
                        </div>
                      </div>
                    ) : isWarn ? (
                      <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                        isLight ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      }`}>
                        <span className="font-bold flex items-center gap-1.5 text-xs uppercase tracking-wide">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                          {isId ? "Rincian Penyebab Peringatan (Warning)" : "Warning Reason Details"}
                        </span>
                        <div className="text-[11px] font-medium leading-relaxed pl-1">
                          {warnInfo.reasons && warnInfo.reasons.length > 0 ? (
                            <ul className="list-disc list-inside space-y-1">
                              {warnInfo.reasons.map((r: string, i: number) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          ) : (
                            <p>
                              {isId 
                                ? "Terdapat indikasi perlambatan performa, fluktuasi koneksi, atau beban layanan." 
                                : "Performance degradation, connection fluctuation, or service overload detected."}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                        isLight ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      }`}>
                        <span className="font-bold flex items-center gap-1.5 text-xs uppercase tracking-wide">
                          <CheckCircle className="w-4 h-4 shrink-0 text-emerald-500" />
                          {isId ? "Kondisi Node Sehat (Healthy)" : "Node Condition Healthy"}
                        </span>
                        <p className="text-[11px] font-medium leading-relaxed pl-1">
                          {isId 
                            ? `Semua koneksi dan layanan berjalan optimal tanpa kendala (Latensi: ${srv.latency || 0}ms, SLA: ${weeklySla}%).` 
                            : `All network connections and services are running nominally (Latency: ${srv.latency || 0}ms, SLA: ${weeklySla}%).`}
                        </p>
                      </div>
                    )}

                    {/* Footer Hint */}
                    <div className={`text-[10px] text-center font-medium pt-1 border-t flex items-center justify-center gap-1 ${
                      isLight ? "border-slate-200/80 text-slate-500" : "border-slate-800/80 text-slate-400"
                    }`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                      <span>{isId ? "Klik untuk melihat filter node" : "Click to filter server"}</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>

          {/* 2. MULTIPLE RADIALBAR CHART CARD STATUS COMPARISON (MATCHING OVERVIEW TAB) */}
          <section className="w-full lg:w-[390px] shrink-0 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-4 shadow-xl shadow-black/40">
            <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-emerald-400" />
                  {isId ? "Status Kesehatan Node" : "Node Health Status"}
                </h2>
              </div>
              <span 
                className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl flex items-center gap-1.5"
                style={{ 
                  backgroundColor: "rgba(16, 185, 129, 0.15)", 
                  color: "#10b981", 
                  border: "1px solid rgba(16, 185, 129, 0.35)" 
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                {totalNodes} {isId ? "Node Aktif" : "Active Nodes"}
              </span>
            </div>

            {/* Body: Top Multiple Radialbar Chart, Bottom Horizontal Legends */}
            <div className="flex flex-col items-center justify-between gap-3 flex-1 my-auto pt-1 w-full">
              {/* Center: Multiple Radialbar Chart Display */}
              <div className="h-[175px] w-full flex items-center justify-center select-none my-auto">
                <MultipleRadialBarChart
                  data={pieData}
                  totalNodes={totalNodes}
                  overallHealthPct={normalPct}
                  theme={activeTheme}
                  size={185}
                  onSliceClick={(entry) => {
                    if (entry.name.toLowerCase().includes("down")) {
                      setSelectedStatus("bermasalah");
                    } else if (entry.name.toLowerCase().includes("warn") || entry.name.toLowerCase().includes("peringatan")) {
                      setSelectedStatus("peringatan");
                    } else {
                      setSelectedStatus("online");
                    }
                  }}
                />
              </div>

              {/* Bottom: Horizontal Row Legends (Healthy, Warning, Down) */}
              <div className="grid grid-cols-3 gap-2 w-full pt-1">
                {/* Legend 1: Normal */}
                <div 
                  onClick={() => setSelectedStatus("online")}
                  className="p-2 rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-sm hover:shadow-emerald-500/20"
                  style={{ backgroundColor: "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.3)" }}
                  title={isId ? "Filter node normal" : "Filter normal status nodes"}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <div className="w-2 h-2 rounded-full shrink-0 shadow-sm shadow-emerald-500/50 group-hover:scale-125 transition-transform" style={{ backgroundColor: "#10b981" }}></div>
                      <p className="text-[9px] text-slate-400 font-bold uppercase truncate">Healthy</p>
                    </div>
                    <span className="text-[10px] font-mono font-black px-1 py-0.2 rounded" style={{ color: "#10b981", backgroundColor: "rgba(16, 185, 129, 0.25)" }}>
                      {normalPct}%
                    </span>
                  </div>
                  <p className="text-xs font-mono font-bold mt-1 text-center" style={{ color: "#10b981" }}>
                    {normalNodes} Nodes
                  </p>
                </div>

                {/* Legend 2: Peringatan */}
                <div 
                  onClick={() => setSelectedStatus("peringatan")}
                  className="p-2 rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-sm hover:shadow-amber-500/20"
                  style={{ backgroundColor: "rgba(245, 158, 11, 0.12)", border: "1px solid rgba(245, 158, 11, 0.3)" }}
                  title={isId ? "Filter node peringatan" : "Filter warning status nodes"}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <div className="w-2 h-2 rounded-full shrink-0 shadow-sm shadow-amber-500/50 group-hover:scale-125 transition-transform" style={{ backgroundColor: "#f59e0b" }}></div>
                      <p className="text-[9px] text-slate-400 font-bold uppercase truncate">Warning</p>
                    </div>
                    <span className="text-[10px] font-mono font-black px-1 py-0.2 rounded" style={{ color: "#f59e0b", backgroundColor: "rgba(245, 158, 11, 0.25)" }}>
                      {warningPct}%
                    </span>
                  </div>
                  <p className="text-xs font-mono font-bold mt-1 text-center" style={{ color: "#f59e0b" }}>
                    {warningNodes} Nodes
                  </p>
                </div>

                {/* Legend 3: Down */}
                <div 
                  onClick={() => setSelectedStatus("bermasalah")}
                  className="p-2 rounded-xl flex flex-col justify-between transition-all cursor-pointer group shadow-sm hover:shadow-rose-500/20"
                  style={{ backgroundColor: "rgba(239, 68, 68, 0.12)", border: "1px solid rgba(239, 68, 68, 0.3)" }}
                  title={isId ? "Filter node down" : "Filter down status nodes"}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <div className="w-2 h-2 rounded-full shrink-0 shadow-sm shadow-rose-500/50 group-hover:scale-125 transition-transform" style={{ backgroundColor: "#ef4444" }}></div>
                      <p className="text-[9px] text-slate-400 font-bold uppercase truncate">Down</p>
                    </div>
                    <span className="text-[10px] font-mono font-black px-1 py-0.2 rounded" style={{ color: "#ef4444", backgroundColor: "rgba(239, 68, 68, 0.25)" }}>
                      {downPct}%
                    </span>
                  </div>
                  <p className="text-xs font-mono font-bold mt-1 text-center" style={{ color: "#ef4444" }}>
                    {downNodes} Nodes
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. NTI ENVIRONMENTAL TELEMETRY SECTION (MATCHING OVERVIEW TAB) */}
          <section className="w-full lg:flex-1 bg-[#141416] rounded-3xl border border-slate-800/80 p-5 flex flex-col justify-between gap-3 shadow-xl shadow-black/40">
            {(() => {
              const ntiSrv = servers.find(s => isNtiServer(s));
              const tempVal = ntiSrv && ntiSrv.temperature !== undefined ? ntiSrv.temperature : 22.4;
              const humVal = ntiSrv && ntiSrv.humidity !== undefined ? ntiSrv.humidity : 55.2;
              const gaugeStatus = !ntiSrv ? undefined : (ntiSrv.status === "offline" ? "OFFLINE" : undefined);

              return (
                <>
                  <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Thermometer className="w-5 h-5 text-cyan-400" />
                        {isId ? "Telemetri Lingkungan NTI" : "NTI Environmental Telemetry"}
                      </h2>
                    </div>
                    <button 
                      onClick={() => setSelectedStatus("all")}
                      className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs hover:brightness-105"
                      style={{ 
                        backgroundColor: "rgba(59, 130, 246, 0.15)", 
                        color: "#3b82f6", 
                        border: "1px solid rgba(59, 130, 246, 0.35)" 
                      }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      {isId ? "Detail Sensor →" : "Sensor Details →"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 items-center">
                    <SpeedometerGauge
                      title={isId ? "Suhu Internal" : "Internal Temp"}
                      value={tempVal}
                      min={0}
                      max={50}
                      unit="°C"
                      icon={Thermometer}
                      gradientId="guest-ov-temp-grad"
                      normalRange={`18 - ${systemSettings?.telemetry?.ntiTempWarningMax || 26}°C`}
                      statusText={gaugeStatus}
                      thresholds={{
                        warnMax: systemSettings?.telemetry?.ntiTempWarningMax || 26,
                        critMax: systemSettings?.telemetry?.ntiTempCriticalMax || 28,
                        defaultColor: "#10b981"
                      }}
                    />
                    <SpeedometerGauge
                      title={isId ? "Kelembaban Internal" : "Internal Humidity"}
                      value={humVal}
                      min={0}
                      max={100}
                      unit="%"
                      icon={Droplets}
                      gradientId="guest-ov-hum-grad"
                      normalRange={`40 - ${systemSettings?.telemetry?.ntiHumidityWarningMax || 70}%`}
                      statusText={gaugeStatus}
                      thresholds={{
                        warnMin: 30,
                        warnMax: systemSettings?.telemetry?.ntiHumidityWarningMax || 70,
                        critMax: 80,
                        defaultColor: "#10b981"
                      }}
                    />
                  </div>
                </>
              );
            })()}
          </section>
        </div>

        {/* SIDE-BY-SIDE OS DISTRIBUTION & SLA GLOBAL SECTION (MATCHING OVERVIEW TAB) */}
        <div className="grid grid-cols-12 gap-6">
          {/* 1. OS DISTRIBUTION CIRCLE CHART SECTION (CUSTOM ANGLE TOP 5) */}
          <section className="col-span-12 lg:col-span-6 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-4 shadow-xl shadow-black/40">
            <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Monitor className="w-5 h-5" style={{ color: "#3b82f6" }} />
                  {isId ? "Distribusi Sistem Operasi (OS) Server" : "Operating System (OS) Distribution"}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{isId ? "Rincian distribusi 5 besar platform sistem operasi server" : "Top 5 server distribution breakdown by operating system platform"}</p>
              </div>
              <span 
                className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl"
                style={{ 
                  backgroundColor: "rgba(59, 130, 246, 0.15)", 
                  color: "#3b82f6", 
                  border: "1px solid rgba(59, 130, 246, 0.35)" 
                }}
              >
                Top {osChartData.data.length} {isId ? "Tipe OS" : "OS Types"}
              </span>
            </div>

            <div className="w-full pt-1">
              <CustomAngleCircleChart
                data={osChartData.data}
                totalServers={osChartData.totalWithOs}
                theme={activeTheme}
                onItemClick={(item) => {
                  setSearchQuery(item.osName);
                }}
              />
            </div>
          </section>

          {/* 2. SLA GLOBAL & WEEKLY GROUP CLUSTER TABLE */}
          <section className="col-span-12 lg:col-span-6 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-5 shadow-xl shadow-black/40">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800/80">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Activity className="w-5 h-5" style={{ color: "#10b981" }} />
                  {isId ? "SLA Mingguan & Grup Klaster" : "Weekly SLA & Cluster Groups"}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{isId ? "Ketersediaan jaringan yang diagregasikan selama 7 hari terakhir (Mingguan)." : "Network availability aggregated for the last 7 days (Weekly)."}</p>
              </div>

              {/* Weekly SLA Highlight Card */}
              <div 
                className="flex items-center gap-4 px-5 py-2 rounded-2xl shrink-0"
                style={{ 
                  backgroundColor: "rgba(16, 185, 129, 0.12)", 
                  border: "1px solid rgba(16, 185, 129, 0.35)" 
                }}
              >
                <div className="text-right">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">{isId ? "RATA-RATA SLA MINGGUAN (7 HARI)" : "WEEKLY SLA AVERAGE (7 DAYS)"}</span>
                  <span className="text-2xl font-extrabold font-mono" style={{ color: "#10b981" }}>{overviewAverageSla}%</span>
                </div>
                <div 
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ 
                    backgroundColor: "rgba(16, 185, 129, 0.2)", 
                    border: "1px solid rgba(16, 185, 129, 0.4)",
                    color: "#10b981"
                  }}
                >
                  <Activity className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Cluster Group SLA Table */}
            <div className="overflow-y-auto max-h-[260px] rounded-2xl border border-slate-800/80 bg-slate-950/40 custom-scrollbar pr-1">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#18181b] text-[10px] uppercase font-mono tracking-wider text-slate-400 border-b border-slate-800/80">
                    <th className="py-2.5 px-4">{isId ? "Nama Grup Klaster" : "Cluster Group Name"}</th>
                    <th className="py-2.5 px-4">{isId ? "Jumlah Server" : "Server Count"}</th>
                    <th className="py-2.5 px-4">{isId ? "Status SLA" : "SLA Status"}</th>
                    <th className="py-2.5 px-4 text-right">{isId ? "SLA Mingguan (7H)" : "Weekly SLA (7D)"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-xs font-medium">
                  {clusterGroupsSla.map((grp) => {
                    const numericSla = parseFloat(grp.averageSla);
                    return (
                      <tr key={grp.groupName} className="hover:bg-slate-900/40 transition-colors">
                        <td className="py-2.5 px-4 text-slate-200 font-bold flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#3b82f6" }}></span>
                          {grp.groupName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-400 font-mono">{grp.count} Servers</td>
                        <td className="py-2.5 px-4">
                          <div className="w-full max-w-[340px] h-2 bg-slate-800 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${
                                numericSla >= 99 ? 'bg-emerald-400' :
                                numericSla >= 95 ? 'bg-amber-500' : 'bg-rose-500'
                              }`} 
                              style={{ width: `${Math.max(10, numericSla)}%` }}
                            ></div>
                          </div>
                        </td>
                        <td className={`py-2.5 px-4 text-right font-mono font-bold ${
                          numericSla >= 99 ? 'text-emerald-400' :
                          numericSla >= 95 ? 'text-amber-400' : 'text-rose-400'
                        }`}>
                          {grp.averageSla}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* 3 CARD SECTIONS SEGREGATED BY PROTOCOL */}
        <div className="space-y-8">
          {filteredServers.length === 0 ? (
            <div className="bg-[#141416] p-12 rounded-3xl border border-slate-800 text-center space-y-3">
              <Search className="w-10 h-10 text-slate-600 mx-auto" />
              <h4 className="text-base font-bold text-white">{isId ? "Tidak Ada Server yang Sesuai Ditemukan" : "No Matching Servers Found"}</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {isId ? "Coba ubah kata kunci pencarian Anda atau reset filter status, protokol, dan grup." : "Try modifying your search query or reset status, protocol, and group filters."}
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedGroup("all");
                  setSelectedProtocol("all");
                  setSelectedStatus("all");
                }}
                className="px-4 py-2 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-semibold cursor-pointer hover:bg-blue-500/30 transition-all"
              >
                {isId ? "Reset Filter Pencarian" : "Reset Search Filters"}
              </button>
            </div>
          ) : (
            <>
              {/* SECTION 1: PROTOKOL ICMP PING CARDS */}
              {(selectedProtocol === "all" || selectedProtocol === "ping") && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/50">
                    <h3 className="text-xs font-extrabold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                      <Activity className="w-4 h-4 text-cyan-400" />
                      {isId ? `1. Protokol ICMP Ping (${pingServers.length} Node)` : `1. ICMP Ping Protocol (${pingServers.length} Nodes)`}
                    </h3>
                    <span className="text-[11px] text-slate-500">{isId ? "Memantau Latensi & Keterjangkauan ICMP" : "Monitors ICMP Latency & Reachability"}</span>
                  </div>

                  {pingServers.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3.5">
                      {pingServers.map((srv) => {
                        return (
                          <div 
                            key={srv.id} 
                            className="bg-[#141416] border border-slate-800/60 hover:border-cyan-500/40 rounded-3xl p-5 space-y-4 transition-all hover:shadow-xl relative overflow-hidden group flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                                      {srv.group || "GENERAL"}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center gap-1">
                                      <Activity className="w-3 h-3" /> PING
                                    </span>
                                  </div>
                                  <h4 className="text-base font-bold text-white truncate leading-tight group-hover:text-cyan-400 transition-colors mt-1" title={srv.name}>
                                    {srv.name}
                                  </h4>
                                  <p className="text-xs font-mono text-slate-400">{srv.ip}</p>
                                </div>

                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  {(() => {
                                    const isDown = isServerDown(srv);
                                    const isWarn = isServerWarning(srv);
                                    if (isDown) {
                                      return (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse"></span>
                                          OFFLINE
                                        </span>
                                      );
                                    }
                                    if (isWarn) {
                                      const warnInfo = getServerWarningDetails(srv, isId);
                                      return (
                                        <div className="relative group/guestwarn flex flex-col items-end shrink-0">
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 cursor-help transition-all group-hover/guestwarn:bg-amber-500/25">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                            WARNING
                                          </span>
                                          {warnInfo.summary && (
                                            <span className="text-[9px] font-mono font-medium text-amber-600 dark:text-amber-400/90 mt-0.5 max-w-[100px] truncate" title={warnInfo.summary}>
                                              {warnInfo.summary}
                                            </span>
                                          )}

                                          {/* Floating Tooltip */}
                                          <div className="absolute top-full right-0 mt-1 hidden group-hover/guestwarn:flex flex-col gap-1 z-50 min-w-[220px] max-w-xs p-2.5 rounded-xl bg-white dark:bg-[#18181c] border border-amber-400 dark:border-amber-500/50 shadow-2xl shadow-slate-400/30 dark:shadow-black/90 pointer-events-none text-left backdrop-blur-md">
                                            <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 dark:border-slate-700/80 pb-1 font-mono">
                                              <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                                <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                                                <span>{isId ? "Pemicu Peringatan" : "Warning Triggers"}</span>
                                              </div>
                                              <span className="text-[8px] font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700/60">
                                                {isId ? "Detail" : "Details"}
                                              </span>
                                            </div>
                                            <ul className="text-[10px] space-y-1 pt-0.5 font-sans">
                                              {warnInfo.reasons.map((r, rIdx) => (
                                                <li key={rIdx} className="flex items-start gap-1">
                                                  <span className="text-amber-500 font-bold mt-0.5 shrink-0 text-xs">⚠️</span>
                                                  <span className="text-slate-800 dark:text-slate-100 font-medium leading-snug">{r}</span>
                                                </li>
                                              ))}
                                            </ul>
                                          </div>
                                        </div>
                                      );
                                    }
                                    return (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                        ONLINE
                                      </span>
                                    );
                                  })()}

                                  {(srv.hasSsl || srv.details?.hasSsl || srv.sslExpiryDate || srv.sslIsExpired || srv.sslDaysRemaining !== undefined) && (
                                    srv.sslIsExpired || (srv.sslDaysRemaining !== undefined && srv.sslDaysRemaining <= 0) ? (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse" title={srv.sslExpiryDate ? `SSL Expired: ${new Date(srv.sslExpiryDate).toLocaleDateString("en-US")}` : "SSL Expired"}>
                                        <Lock className="w-2.5 h-2.5 text-rose-400" /> SSL EXPIRED
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                        <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" /> SSL: {srv.sslDaysRemaining !== undefined ? `${srv.sslDaysRemaining}d` : "Valid"}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>

                              <div className="border-t border-slate-800/80 pt-3 space-y-3 mt-3">
                                <div className="bg-cyan-500/5 p-3 rounded-2xl border border-cyan-500/20 flex items-center justify-between text-xs">
                                  <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                                    <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
                                    {isId ? "Latensi Jaringan (Ping)" : "Network Latency (Ping)"}
                                  </span>
                                  <span className="font-mono font-bold text-cyan-400 bg-cyan-500/15 px-2.5 py-0.5 rounded-lg border border-cyan-500/30">
                                    {formatGuestLatency(srv)}
                                  </span>
                                </div>

                                <div className="pt-1 flex items-center justify-between text-xs">
                                  <span className="text-slate-400 flex items-center gap-1.5">
                                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                                    {isId ? "Ketersediaan Sistem (Uptime)" : "System Availability (Uptime)"}
                                  </span>
                                  <span className="font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                                    {srv.sla !== undefined ? `${srv.sla}%` : "100%"}
                                  </span>
                                </div>

                                <div className="pt-2 border-t border-slate-800/40 space-y-1.5">
                                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-medium">
                                    <span className="font-bold text-slate-300 tracking-wider">PING</span>
                                    <span className="text-emerald-400 font-semibold">{isId ? "Waktu Nyata" : "Real-time"}</span>
                                  </div>
                                  <div className="w-full grid grid-cols-[repeat(auto-fit,minmax(3px,1fr))] gap-[2px] items-center overflow-hidden">
                                    {(srv.ping_history || Array(30).fill(true)).slice(-30).map((isOnline, index) => (
                                      <div
                                        key={index}
                                        className={`h-3.5 rounded-sm ${
                                          isOnline ? "bg-emerald-500" : "bg-rose-500"
                                        }`}
                                        title={isOnline ? (isId ? "Online" : "Online") : (isId ? "Offline" : "Offline")}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-[#141416]/40 p-5 rounded-2xl border border-slate-800/30 text-xs text-slate-500 italic text-center">
                      {isId ? "Tidak ada server yang menggunakan protokol ICMP Ping." : "No server nodes using ICMP Ping protocol."}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 2: PROTOKOL ZABBIX AGENT CARDS */}
              {(selectedProtocol === "all" || selectedProtocol === "zabbix") && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/50">
                    <h3 className="text-xs font-extrabold text-rose-400 uppercase tracking-wider flex items-center gap-2">
                      <ZabbixLogo className="w-4 h-4" />
                      {isId ? `2. Protokol Zabbix Agent (${zabbixServers.length} Node)` : `2. Zabbix Agent Protocol (${zabbixServers.length} Nodes)`}
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      {isId ? "Memantau Metrik CPU, RAM, Disk, SLA & Latensi Komprehensif" : "Monitors Comprehensive CPU, RAM, Disk, SLA & Latency Metrics"}
                    </span>
                  </div>

                  {zabbixServers.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3.5">
                      {zabbixServers.map((srv) => {
                        const isDb = srv.group?.toUpperCase().includes("DB") || srv.name.toLowerCase().includes("db") || srv.group?.toUpperCase().includes("DATABASE");
                        const totalRamGb = isDb ? 32 : 16;
                        const totalDiskGb = isDb ? 1000 : 500;
                        const usedRamGb = ((srv.ram * totalRamGb) / 100).toFixed(1);
                        const freeRamGb = (totalRamGb - parseFloat(usedRamGb)).toFixed(1);
                        const usedDiskGb = ((srv.disk * totalDiskGb) / 100).toFixed(1);
                        const freeDiskGb = (totalDiskGb - parseFloat(usedDiskGb)).toFixed(1);
                        const cpuCores = isDb ? "8 Cores (16 vCPU)" : "4 Cores (8 vCPU)";

                        return (
                          <div 
                            key={srv.id} 
                            className="bg-[#141416] border border-slate-800/60 hover:border-blue-500/40 rounded-3xl p-5 space-y-4 transition-all hover:shadow-xl relative overflow-hidden group flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                                      {srv.group || "GENERAL"}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                      ZABBIX AGENT
                                    </span>
                                  </div>
                                  <h4 className="text-base font-bold text-white truncate leading-tight group-hover:text-blue-400 transition-colors mt-1" title={srv.name}>
                                    {srv.name}
                                  </h4>
                                  <p className="text-xs font-mono text-slate-400">{srv.ip}</p>
                                </div>

                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  {srv.status === "online" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                      ONLINE
                                    </span>
                                  ) : srv.status === "warning" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                                      WARNING
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse"></span>
                                      OFFLINE
                                    </span>
                                  )}

                                  {(srv.hasSsl || srv.details?.hasSsl || srv.sslExpiryDate || srv.sslIsExpired || srv.sslDaysRemaining !== undefined) && (
                                    srv.sslIsExpired || (srv.sslDaysRemaining !== undefined && srv.sslDaysRemaining <= 0) ? (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse" title={srv.sslExpiryDate ? `SSL Expired: ${new Date(srv.sslExpiryDate).toLocaleDateString("en-US")}` : "SSL Expired"}>
                                        <Lock className="w-2.5 h-2.5 text-rose-400" /> SSL EXPIRED
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                        <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" /> SSL: {srv.sslDaysRemaining !== undefined ? `${srv.sslDaysRemaining}d` : "Valid"}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>

                              <div className="border-t border-slate-800/80 pt-3 space-y-3 mt-3">
                                {/* 1. CPU */}
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-[11px]">
                                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                                      <Cpu className="w-3.5 h-3.5 text-blue-400" />
                                      {isId ? "Prosesor (CPU)" : "Processor (CPU)"}
                                    </span>
                                    <span className="font-mono font-bold text-blue-300">{srv.cpu}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all duration-500 ${
                                        srv.cpu > 80 ? "bg-rose-500" : srv.cpu > 60 ? "bg-amber-500" : "bg-emerald-500"
                                      }`} 
                                      style={{ width: `${Math.min(100, Math.max(5, srv.cpu))}%` }}
                                    ></div>
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-0.5">
                                    <span>{isId ? "Beban: " : "Load: "}{srv.cpu}%</span>
                                    <span className="text-slate-300 font-semibold">{cpuCores}</span>
                                  </div>
                                </div>

                                {/* 2. RAM */}
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-[11px]">
                                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                                      <Activity className="w-3.5 h-3.5 text-emerald-400" />
                                      {isId ? "Memori (RAM)" : "Memory (RAM)"}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-300">{srv.ram}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all duration-500 ${
                                        srv.ram > 80 ? "bg-rose-500" : srv.ram > 60 ? "bg-amber-500" : "bg-emerald-500"
                                      }`} 
                                      style={{ width: `${Math.min(100, Math.max(5, srv.ram))}%` }}
                                    ></div>
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-0.5">
                                    <span>{isId ? "Terpakai: " : "Used: "}{usedRamGb} GB / {totalRamGb} GB</span>
                                    <span className="text-emerald-400 font-semibold">{isId ? "Bebas: " : "Free: "}{freeRamGb} GB</span>
                                  </div>
                                </div>

                                {/* 3. Disk */}
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-[11px]">
                                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                                      <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                                      {isId ? "Penyimpanan Disk" : "Disk Storage"}
                                    </span>
                                    <span className="font-mono font-bold text-amber-300">{srv.disk}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all duration-500 ${
                                        srv.disk > 80 ? "bg-rose-500" : srv.disk > 60 ? "bg-amber-500" : "bg-emerald-500"
                                      }`} 
                                      style={{ width: `${Math.min(100, Math.max(5, srv.disk))}%` }}
                                    ></div>
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-0.5">
                                    <span>{isId ? "Terpakai: " : "Used: "}{usedDiskGb} GB / {totalDiskGb} GB</span>
                                    <span className="text-amber-400 font-semibold">{isId ? "Bebas: " : "Free: "}{freeDiskGb} GB</span>
                                  </div>
                                </div>

                                {/* 4. SLA */}
                                <div className="pt-1 flex items-center justify-between text-xs border-t border-slate-800/40">
                                  <span className="text-slate-400 flex items-center gap-1">
                                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                                    {isId ? "Waktu Operasi (SLA):" : "Uptime (SLA):"}
                                  </span>
                                  <span className="font-mono font-bold text-blue-400">
                                    {srv.sla !== undefined ? `${srv.sla}%` : "100%"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-[#141416]/40 p-5 rounded-2xl border border-slate-800/30 text-xs text-slate-500 italic text-center">
                      {isId ? "Tidak ada server yang menggunakan protokol Zabbix Agent." : "No server nodes using Zabbix Agent protocol."}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 3: PROTOKOL SNMP TRAPS CARDS */}
              {(selectedProtocol === "all" || selectedProtocol === "snmp") && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/50">
                    <h3 className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                      <Radio className="w-4 h-4 text-emerald-400" />
                      {isId ? `3. Protokol SNMP Traps (${snmpServers.length} Node)` : `3. SNMP Traps Protocol (${snmpServers.length} Nodes)`}
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      {isId ? "Memantau Telemetri SNMP CPU, RAM, Disk, SLA & Latensi" : "Monitors SNMP CPU, RAM, Disk, SLA & Latency Telemetry"}
                    </span>
                  </div>

                  {snmpServers.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3.5">
                      {snmpServers.map((srv) => {
                        const isDb = srv.group?.toUpperCase().includes("DB") || srv.name.toLowerCase().includes("db") || srv.group?.toUpperCase().includes("DATABASE");
                        const totalRamGb = isDb ? 32 : 16;
                        const totalDiskGb = isDb ? 1000 : 500;
                        const usedRamGb = ((srv.ram * totalRamGb) / 100).toFixed(1);
                        const freeRamGb = (totalRamGb - parseFloat(usedRamGb)).toFixed(1);
                        const usedDiskGb = ((srv.disk * totalDiskGb) / 100).toFixed(1);
                        const freeDiskGb = (totalDiskGb - parseFloat(usedDiskGb)).toFixed(1);
                        const cpuCores = isDb ? "8 Cores (16 vCPU)" : "4 Cores (8 vCPU)";

                        return (
                          <div 
                            key={srv.id} 
                            className="bg-[#141416] border border-slate-800/60 hover:border-emerald-500/40 rounded-3xl p-5 space-y-4 transition-all hover:shadow-xl relative overflow-hidden group flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                                      {srv.group || "GENERAL"}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                      <Radio className="w-3.5 h-3.5" /> SNMP
                                    </span>
                                  </div>
                                  <h4 className="text-base font-bold text-white truncate leading-tight group-hover:text-emerald-400 transition-colors mt-1" title={srv.name}>
                                    {srv.name}
                                  </h4>
                                  <p className="text-xs font-mono text-slate-400">{srv.ip}</p>
                                </div>

                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  {srv.status === "online" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                      ONLINE
                                    </span>
                                  ) : srv.status === "warning" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                                      WARNING
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse"></span>
                                      OFFLINE
                                    </span>
                                  )}

                                  {(srv.hasSsl || srv.details?.hasSsl || srv.sslExpiryDate || srv.sslIsExpired || srv.sslDaysRemaining !== undefined) && (
                                    srv.sslIsExpired || (srv.sslDaysRemaining !== undefined && srv.sslDaysRemaining <= 0) ? (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse" title={srv.sslExpiryDate ? `SSL Expired: ${new Date(srv.sslExpiryDate).toLocaleDateString("en-US")}` : "SSL Expired"}>
                                        <Lock className="w-2.5 h-2.5 text-rose-400" /> SSL EXPIRED
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                        <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" /> SSL: {srv.sslDaysRemaining !== undefined ? `${srv.sslDaysRemaining}d` : "Valid"}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>

                              <div className="border-t border-slate-800/80 pt-3 space-y-3 mt-3">
                                {/* 1. CPU */}
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-[11px]">
                                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                                      <Cpu className="w-3.5 h-3.5 text-blue-400" />
                                      {isId ? "Prosesor (CPU)" : "Processor (CPU)"}
                                    </span>
                                    <span className="font-mono font-bold text-blue-300">{srv.cpu}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all duration-500 ${
                                        srv.cpu > 80 ? "bg-rose-500" : srv.cpu > 60 ? "bg-amber-500" : "bg-emerald-500"
                                      }`} 
                                      style={{ width: `${Math.min(100, Math.max(5, srv.cpu))}%` }}
                                    ></div>
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-0.5">
                                    <span>{isId ? "Beban: " : "Load: "}{srv.cpu}%</span>
                                    <span className="text-slate-300 font-semibold">{cpuCores}</span>
                                  </div>
                                </div>

                                {/* 2. RAM */}
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-[11px]">
                                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                                      <Activity className="w-3.5 h-3.5 text-emerald-400" />
                                      {isId ? "Memori (RAM)" : "Memory (RAM)"}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-300">{srv.ram}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all duration-500 ${
                                        srv.ram > 80 ? "bg-rose-500" : srv.ram > 60 ? "bg-amber-500" : "bg-emerald-500"
                                      }`} 
                                      style={{ width: `${Math.min(100, Math.max(5, srv.ram))}%` }}
                                    ></div>
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-0.5">
                                    <span>{isId ? "Terpakai: " : "Used: "}{usedRamGb} GB / {totalRamGb} GB</span>
                                    <span className="text-emerald-400 font-semibold">{isId ? "Bebas: " : "Free: "}{freeRamGb} GB</span>
                                  </div>
                                </div>

                                {/* 3. Disk */}
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-[11px]">
                                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                                      <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                                      {isId ? "Penyimpanan Disk" : "Disk Storage"}
                                    </span>
                                    <span className="font-mono font-bold text-amber-300">{srv.disk}%</span>
                                  </div>
                                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all duration-500 ${
                                        srv.disk > 80 ? "bg-rose-500" : srv.disk > 60 ? "bg-amber-500" : "bg-emerald-500"
                                      }`} 
                                      style={{ width: `${Math.min(100, Math.max(5, srv.disk))}%` }}
                                    ></div>
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 pt-0.5">
                                    <span>{isId ? "Terpakai: " : "Used: "}{usedDiskGb} GB / {totalDiskGb} GB</span>
                                    <span className="text-amber-400 font-semibold">{isId ? "Bebas: " : "Free: "}{freeDiskGb} GB</span>
                                  </div>
                                </div>

                                {/* 4. SLA */}
                                <div className="pt-1 flex items-center justify-between text-xs border-t border-slate-800/40">
                                  <span className="text-slate-400 flex items-center gap-1">
                                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                                    {isId ? "Waktu Operasi (SLA):" : "Uptime (SLA):"}
                                  </span>
                                  <span className="font-mono font-bold text-blue-400">
                                    {srv.sla !== undefined ? `${srv.sla}%` : "100%"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-[#141416]/40 p-5 rounded-2xl border border-slate-800/30 text-xs text-slate-500 italic text-center">
                      {isId ? "Tidak ada server yang menggunakan protokol SNMP Traps." : "No server nodes using SNMP Traps protocol."}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};
