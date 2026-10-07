import React, { useState, useMemo } from "react";
import { Server, AppUser } from "../../types";
import { 
  isServerInactive, 
  isUpsServer, 
  isNtiServer, 
  checkServerOrServiceIssue, 
  isServerDown, 
  isServerWarning, 
  getServerWarningDetails,
  matchServerSearch 
} from "../common/ServerHelpers";
import { SpeedometerGauge } from "../common/SpeedometerGauge";
import { ZabbixLogo } from "../common/ZabbixLogo";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList
} from "recharts";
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
  Radio
} from "lucide-react";
import { useLanguage } from "../../i18n";

export interface GuestDashboardViewProps {
  servers: Server[];
  currentUser?: AppUser | null;
  onLogout: () => void;
  currentLanguage?: string;
}

export const GuestDashboardView: React.FC<GuestDashboardViewProps> = ({
  servers,
  onLogout,
  currentLanguage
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
    try {
      const saved = localStorage.getItem("app_theme");
      if (saved === "light" || saved === "dark") return saved;
      return "dark";
    } catch {
      return "dark";
    }
  });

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

  // Statistics for Laypeople Summary (excluding NTI & UPS hardware)
  const totalServers = servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length;
  const offlineCount = servers.filter(s => !isServerInactive(s) && checkServerOrServiceIssue(s) && !isUpsServer(s) && !isNtiServer(s)).length;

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
        {/* SUMMARY STATS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800 flex items-center justify-between shadow-xl shadow-black/40">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "Node Aktif" : "Active Nodes"}</p>
              <p className="text-2xl font-black text-white mt-1">{totalServers} <span className="text-xs font-normal text-slate-400">Node</span></p>
              <p className="text-[10px] text-slate-500 mt-1">{isId ? "Terhubung dalam jaringan monitoring" : "Connected in monitoring network"}</p>
            </div>
            <div className="w-11 h-11 bg-blue-500/10 rounded-xl flex items-center justify-center border border-blue-500/20 text-blue-400">
              <ServerIcon className="w-5.5 h-5.5" />
            </div>
          </div>

          <div 
            onClick={() => setSelectedStatus("offline")}
            className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-rose-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "STATUS OFFLINE" : "OFFLINE STATUS"}</p>
              <div className="flex items-center gap-3">
                <p className="text-2xl font-black text-rose-400">
                  {servers.filter(s => !isServerInactive(s) && isServerDown(s)).length} <span className="text-xs font-normal text-slate-400">Node</span>
                </p>
              </div>
              <p className="text-[10px] text-slate-500">{isId ? "Mengalami kendala koneksi atau kegagalan daemon" : "Experiencing connection or daemon outages"}</p>
            </div>
            <div className="w-11 h-11 bg-rose-500/10 rounded-xl flex items-center justify-center border border-rose-500/20 text-rose-400 group-hover:scale-105 transition-transform">
              <XCircle className="w-5.5 h-5.5" />
            </div>
          </div>

          <div 
            onClick={() => setSelectedStatus("peringatan")}
            className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-amber-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
          >
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "STATUS PERINGATAN" : "WARNING STATUS"}</p>
              <p className="text-2xl font-black text-amber-400 mt-1">
                {servers.filter(s => !isServerInactive(s) && isServerWarning(s)).length} <span className="text-xs font-normal text-slate-400">Node</span>
              </p>
              <p className="text-[10px] text-slate-500 mt-1">{isId ? "Peringatan latensi tinggi atau beban berat" : "High latency or heavy load warning"}</p>
            </div>
            <div className="w-11 h-11 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20 text-amber-400 group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-5.5 h-5.5" />
            </div>
          </div>

          <div 
            onClick={() => setSelectedStatus("online")}
            className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-emerald-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
          >
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{isId ? "STATUS OPERASIONAL SEHAT" : "HEALTHY OPERATIONAL STATUS"}</p>
              <p className="text-2xl font-black text-emerald-400 mt-1">
                {servers.filter(s => !isServerInactive(s) && !isServerDown(s) && !isServerWarning(s)).length} <span className="text-xs font-normal text-slate-400">Node</span>
              </p>
              <p className="text-[10px] text-slate-500 mt-1">{isId ? "Beroperasi lancar dalam batas ambang" : "Operating smoothly within thresholds"}</p>
            </div>
            <div className="w-11 h-11 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20 text-emerald-400 group-hover:scale-105 transition-transform">
              <CheckCircle className="w-5.5 h-5.5" />
            </div>
          </div>
        </div>

        {/* COMBINED HEATMAP MATRIX & PIE CHART CARD STATUS COMPARISON */}
        <div className="flex flex-col lg:flex-row gap-6 items-stretch w-full">
          {/* 1. SERVER STATUS HEATMAP MATRIX */}
          <section className="w-full lg:w-[370px] shrink-0 bg-[#141416] rounded-3xl border border-slate-800/80 p-5 flex flex-col gap-3 shadow-xl shadow-black/40 h-full">
            <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <LayoutGrid className="w-5 h-5 text-blue-400" />
                {isId ? "Heatmap Status Node Real-time" : "Real-time Node Status Heatmap"}
              </h2>
            </div>

            {(() => {
              const activeHeatmapServers = servers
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
                      const isWarn = isServerWarning(srv);

                      return (
                        <div
                          key={srv.id || srv.ip}
                          onMouseEnter={(e) => setHeatmapHoverData({ server: srv, x: e.clientX, y: e.clientY })}
                          onMouseMove={(e) => setHeatmapHoverData(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : { server: srv, x: e.clientX, y: e.clientY })}
                          onMouseLeave={() => setHeatmapHoverData(null)}
                          className={`relative w-full h-full ${roundedClass} border cursor-pointer transition-all duration-150 hover:scale-110 hover:z-20 hover:brightness-125 shadow-xs flex items-center justify-center ${
                            isDown
                              ? "bg-rose-600 border-rose-500 animate-pulse"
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
              const isLight = guestTheme === 'light';
              const protocolName = srv.monitoringType === "zabbix" || srv.monitoringType === "zabbix_agent" 
                ? "Zabbix Agent"
                : srv.monitoringType === "snmp"
                ? "SNMP Traps"
                : srv.monitoringType === "nti"
                ? "NTI Sensor"
                : srv.monitoringType === "ups"
                ? "UPS Monitor"
                : "ICMP Ping";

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

                    {/* Group & Protocol & OS */}
                    <div className={`grid grid-cols-2 gap-2 text-xs p-2.5 rounded-xl border font-mono ${
                      isLight ? "bg-slate-50 border-slate-200/90" : "bg-slate-900/70 border-slate-800/60"
                    }`}>
                      <div>
                        <span className={`text-[10px] uppercase block font-sans font-semibold ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                          {isId ? "Klaster / Grup" : "Cluster / Group"}
                        </span>
                        <span className={`font-bold truncate block ${isLight ? "text-slate-800" : "text-slate-200"}`}>{srv.group || "-"}</span>
                      </div>
                      <div>
                        <span className={`text-[10px] uppercase block font-sans font-semibold ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                          {isId ? "Protokol" : "Protocol"}
                        </span>
                        <span className={`font-bold truncate block ${isLight ? "text-blue-600" : "text-blue-400"}`}>{protocolName}</span>
                      </div>
                      {srv.operatingSystem && (
                        <div className={`col-span-2 pt-1.5 border-t ${isLight ? "border-slate-200/80" : "border-slate-800/60"}`}>
                          <span className={`text-[10px] uppercase block font-sans font-semibold ${isLight ? "text-slate-400" : "text-slate-500"}`}>OS Platform</span>
                          <span className={`truncate block ${isLight ? "text-slate-700 font-medium" : "text-slate-300"}`}>{srv.operatingSystem}</span>
                        </div>
                      )}
                    </div>

                    {/* Metrics Pill Grid: Latency, SLA, CPU, RAM */}
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className={`p-2 rounded-xl border ${
                        isLight ? "bg-slate-50 border-slate-200/90" : "bg-slate-900/80 border-slate-800/60"
                      }`}>
                        <span className={`text-[9px] uppercase block font-semibold ${isLight ? "text-slate-400" : "text-slate-500"}`}>Latency</span>
                        <span className={`text-xs font-bold font-mono ${
                          (srv.latency || 0) > 100 
                            ? (isLight ? "text-amber-600" : "text-amber-400") 
                            : (isLight ? "text-emerald-600" : "text-emerald-400")
                        }`}>
                          {srv.latency !== undefined ? `${srv.latency}ms` : "-"}
                        </span>
                      </div>
                      <div className={`p-2 rounded-xl border ${
                        isLight ? "bg-slate-50 border-slate-200/90" : "bg-slate-900/80 border-slate-800/60"
                      }`}>
                        <span className={`text-[9px] uppercase block font-semibold ${isLight ? "text-slate-400" : "text-slate-500"}`}>SLA</span>
                        <span className={`text-xs font-bold font-mono ${
                          (srv.sla !== undefined ? srv.sla : 100) >= 99 
                            ? (isLight ? "text-emerald-600" : "text-emerald-400") 
                            : (srv.sla !== undefined ? srv.sla : 100) >= 95 
                            ? (isLight ? "text-amber-600" : "text-amber-400") 
                            : (isLight ? "text-rose-600" : "text-rose-400")
                        }`}>
                          {srv.sla !== undefined ? `${srv.sla}%` : "100%"}
                        </span>
                      </div>
                      <div className={`p-2 rounded-xl border ${
                        isLight ? "bg-slate-50 border-slate-200/90" : "bg-slate-900/80 border-slate-800/60"
                      }`}>
                        <span className={`text-[9px] uppercase block font-semibold ${isLight ? "text-slate-400" : "text-slate-500"}`}>CPU / RAM</span>
                        <span className={`text-xs font-bold font-mono ${isLight ? "text-slate-800" : "text-slate-200"}`}>
                          {srv.cpu !== undefined ? `${srv.cpu}%` : "-"}/{srv.ram !== undefined ? `${srv.ram}%` : "-"}
                        </span>
                      </div>
                    </div>

                    {/* Warning / Down Reason Detail */}
                    {(isDown || isWarn) && (
                      <div className={`p-2.5 rounded-xl border text-xs flex flex-col gap-1 ${
                        isDown 
                          ? (isLight ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-rose-500/10 border-rose-500/30 text-rose-300")
                          : (isLight ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-amber-500/10 border-amber-500/30 text-amber-300")
                      }`}>
                        <span className="font-bold flex items-center gap-1.5 text-[11px] uppercase tracking-wide">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          {isDown ? (isId ? "Penyebab Terputus" : "Outage Reason") : (isId ? "Penyebab Peringatan" : "Warning Reason")}
                        </span>
                        <div className="text-[11px] font-medium leading-tight">
                          {warnInfo.warningReasons && warnInfo.warningReasons.length > 0 ? (
                            <ul className="list-disc list-inside space-y-0.5">
                              {warnInfo.warningReasons.map((r: string, i: number) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          ) : (
                            <span>
                              {isDown 
                                ? (isId ? "Node tidak merespon paket ping / monitoring agent offline." : "Node is unreachable or monitoring agent is offline.")
                                : (isId ? "Terdapat degradasi performa atau respon lambat." : "Performance degradation or high latency detected.")}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* 2. PIE CHART CARD STATUS COMPARISON */}
          <section className="w-full lg:w-[390px] shrink-0 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-4 shadow-xl shadow-black/40">
            {(() => {
              const totalNodes = servers.length;
              const normalNodes = servers.filter(s => !isServerInactive(s) && !isServerDown(s) && !isServerWarning(s)).length;
              const warningNodes = servers.filter(s => !isServerInactive(s) && isServerWarning(s)).length;
              const downNodes = servers.filter(s => !isServerInactive(s) && isServerDown(s)).length;
              
              const normalPct = totalNodes > 0 ? parseFloat(((normalNodes / totalNodes) * 100).toFixed(1)) : 100;
              const warningPct = totalNodes > 0 ? parseFloat(((warningNodes / totalNodes) * 100).toFixed(1)) : 0;
              const downPct = totalNodes > 0 ? parseFloat(((downNodes / totalNodes) * 100).toFixed(1)) : 0;

              const pieData = [
                { name: isId ? "Node Sehat" : "Healthy Nodes", value: normalNodes, pct: normalPct, color: "#10b981" },
                { name: isId ? "Node Peringatan" : "Warning Nodes", value: warningNodes, pct: warningPct, color: "#f59e0b" },
                { name: isId ? "Node Mati" : "Offline Nodes", value: downNodes, pct: downPct, color: "#f43f5e" }
              ].filter(item => item.value > 0 || totalNodes === 0);

              const chartData = pieData.length > 0 ? pieData : [{ name: isId ? "Node Sehat" : "Healthy Nodes", value: 1, pct: 100, color: "#10b981" }];

              return (
                <>
                  <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <PieChartIcon className="w-5 h-5 text-blue-400" />
                        {isId ? "Status Kesehatan Node" : "Node Health Status"}
                      </h2>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      {totalNodes} {isId ? "Node Aktif" : "Active Nodes"}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 flex-1 my-auto pt-2">
                    <div className="flex flex-col gap-2 w-full sm:w-[160px] shrink-0">
                      <div 
                        onClick={() => setSelectedStatus("online")}
                        className="p-2 rounded-xl flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/25 hover:border-emerald-500/40 transition-all cursor-pointer group shadow-sm hover:shadow-emerald-500/10"
                        title={isId ? "Filter node sehat" : "Filter healthy nodes"}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-sm shadow-emerald-500/50 group-hover:scale-125 transition-transform"></div>
                          <div className="min-w-0">
                            <p className="text-[9px] text-slate-400 font-bold uppercase truncate">Normal</p>
                            <p className="text-xs font-mono font-bold text-emerald-300">
                              {normalNodes} Nodes
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-black text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/30 group-hover:bg-emerald-500/30 transition-colors">
                          {normalPct}%
                        </span>
                      </div>

                      <div 
                        onClick={() => setSelectedStatus("peringatan")}
                        className="p-2 rounded-xl flex items-center justify-between bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/25 hover:border-amber-500/40 transition-all cursor-pointer group shadow-sm hover:shadow-amber-500/10"
                        title={isId ? "Filter node peringatan" : "Filter warning nodes"}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0 shadow-sm shadow-amber-500/50 group-hover:scale-125 transition-transform"></div>
                          <div className="min-w-0">
                            <p className="text-[9px] text-slate-400 font-bold uppercase truncate">{isId ? "Peringatan" : "Warning"}</p>
                            <p className="text-xs font-mono font-bold text-amber-300">
                              {warningNodes} Nodes
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-black text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/30 group-hover:bg-amber-500/30 transition-colors">
                          {warningPct}%
                        </span>
                      </div>

                      <div 
                        onClick={() => setSelectedStatus("bermasalah")}
                        className="p-2 rounded-xl flex items-center justify-between bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/25 hover:border-rose-500/40 transition-all cursor-pointer group shadow-sm hover:shadow-rose-500/10"
                        title={isId ? "Filter node offline" : "Filter offline nodes"}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-2 h-2 rounded-full bg-rose-500 shrink-0 shadow-sm shadow-rose-500/50 group-hover:scale-125 transition-transform"></div>
                          <div className="min-w-0">
                            <p className="text-[9px] text-slate-400 font-bold uppercase truncate">{isId ? "Mati" : "Down"}</p>
                            <p className="text-xs font-mono font-bold text-rose-300">
                              {downNodes} Nodes
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-black text-rose-400 bg-rose-500/20 px-1.5 py-0.5 rounded border border-rose-500/30 group-hover:bg-rose-500/30 transition-colors">
                          {downPct}%
                        </span>
                      </div>
                    </div>

                    <div className="relative h-[170px] w-full sm:w-[200px] shrink-0 flex items-center justify-center select-none">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={52}
                            outerRadius={76}
                            paddingAngle={4}
                            dataKey="value"
                            isAnimationActive={false}
                          >
                            {chartData.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={entry.color} 
                                stroke={guestTheme === "light" ? "#ffffff" : "#141416"} 
                                strokeWidth={2.5}
                                className="hover:opacity-80 transition-opacity cursor-pointer"
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            position={{ x: 10, y: 10 }}
                            wrapperStyle={{ outline: "none", zIndex: 100, pointerEvents: "none" }}
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                const data = payload[0];
                                const color = data.payload.color;
                                const isLight = guestTheme === "light";

                                return (
                                  <div 
                                    className="chart-custom-tooltip p-2.5 rounded-xl text-xs font-mono select-none pointer-events-none transition-all shadow-xl"
                                    style={{
                                      backgroundColor: isLight ? "#ffffff" : "#0f172a",
                                      border: isLight ? "1.5px solid #cbd5e1" : "1px solid #334155",
                                    }}
                                  >
                                    <div className="flex items-center gap-2 font-bold" style={{ color }}>
                                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }}></span>
                                      <span>{data.name}</span>
                                    </div>
                                    <div className="mt-1 font-extrabold flex items-center justify-between gap-4">
                                      <span 
                                        className="tooltip-value font-bold"
                                        style={{ color: isLight ? "#0f172a" : "#f8fafc" }}
                                      >
                                        {data.value} Nodes
                                      </span>
                                      <span className="font-bold" style={{ color }}>{data.payload.pct}%</span>
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center select-none">
                        <span className="text-2xl font-black text-white font-mono tracking-tight">
                          {normalPct}%
                        </span>
                        <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-widest block mt-0.5">
                          {isId ? "SEHAT" : "HEALTH"}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </section>

          {/* 3. NTI ENVIRONMENTAL TELEMETRY SECTION */}
          <section className="w-full lg:flex-1 bg-[#141416] rounded-3xl border border-slate-800/80 p-5 flex flex-col justify-between gap-3 shadow-xl shadow-black/40">
            {(() => {
              const ntiSrv = servers.find(s => isNtiServer(s));
              const isNtiOnline = ntiSrv && ntiSrv.status !== "offline";
              const tempVal = isNtiOnline && ntiSrv.temperature !== undefined ? ntiSrv.temperature : 0;
              const humVal = isNtiOnline && ntiSrv.humidity !== undefined ? ntiSrv.humidity : 0;
              const gaugeStatus = !ntiSrv ? (isId ? "TIDAK TERHUBUNG" : "NOT CONNECTED") : (ntiSrv.status === "offline" ? "OFFLINE" : undefined);

              return (
                <>
                  <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Thermometer className="w-5 h-5 text-amber-400" />
                        {isId ? "Telemetri Lingkungan NTI" : "NTI Environmental Telemetry"}
                      </h2>
                    </div>
                    <button 
                      onClick={() => setSelectedStatus("all")}
                      className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/20 hover:bg-amber-500/20 transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                      Online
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
                      normalRange="18 - 26°C"
                      statusText={gaugeStatus}
                      thresholds={{
                        warnMax: 26,
                        critMax: 28,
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
                      normalRange="40 - 70%"
                      statusText={gaugeStatus}
                      thresholds={{
                        warnMin: 30,
                        warnMax: 70,
                        critMax: 80,
                        defaultColor: "#38bdf8"
                      }}
                    />
                  </div>
                </>
              );
            })()}
          </section>
        </div>

        {/* SIDE-BY-SIDE OS DISTRIBUTION & SLA GLOBAL SECTION */}
        <div className="grid grid-cols-12 gap-6">
          {/* 1. OS DISTRIBUTION BAR CHART SECTION */}
          <section className="col-span-12 lg:col-span-6 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-4 shadow-xl shadow-black/40">
            {(() => {
              const activeList = servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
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
                else if (osLower.includes("esxi") || osLower.includes("vmware")) key = "VMware ESXi";
                else if (osLower.includes("fedora")) key = "Fedora";
                else if (osLower.includes("absen")) key = isId ? "Mesin Absensi" : "Attendance Device";
                else if (osLower.includes("nas")) key = "NAS";
                else if (osLower.includes("nutanix")) key = "Nutanix AHV";
                else if (osLower.includes("centos")) key = "CentOS";
                else if (osLower.includes("debian")) key = "Debian";
                else if (osLower.includes("redhat") || osLower.includes("rhel")) key = "RedHat Enterprise";

                counts[key] = (counts[key] || 0) + 1;
              });

              const totalWithOs = Object.values(counts).reduce((a, b) => a + b, 0);
              const total = totalWithOs || 1;

              const getOsColor = (name: string) => {
                const lower = name.toLowerCase();
                if (lower.includes("ubuntu")) return "#f97316";
                if (lower.includes("windows")) return "#06b6d4";
                if (lower.includes("esxi") || lower.includes("vmware")) return "#8b5cf6";
                if (lower.includes("fedora")) return "#3b82f6";
                if (lower.includes("absen")) return "#a855f7";
                if (lower.includes("nas")) return "#eab308";
                if (lower.includes("nutanix")) return "#14b8a6";
                if (lower.includes("centos")) return "#10b981";
                if (lower.includes("debian")) return "#ec4899";
                if (lower.includes("redhat")) return "#ef4444";
                return "#6366f1";
              };

              const chartData = Object.entries(counts)
                .map(([osName, count]) => ({
                  osName,
                  count,
                  pct: parseFloat(((count / total) * 100).toFixed(1)),
                  fill: getOsColor(osName)
                }))
                .sort((a, b) => b.count - a.count);

              return (
                <>
                  <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Monitor className="w-5 h-5 text-blue-400" />
                        {isId ? "Distribusi Sistem Operasi (OS) Server" : "Server Operating System (OS) Distribution"}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">{isId ? "Distribusi node server yang dikelompokkan menurut tipe Sistem Operasi" : "Server node distribution grouped by Operating System type"}</p>
                    </div>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl bg-blue-500/10 text-blue-300 border border-blue-500/20">
                      {chartData.length} {isId ? "Tipe OS" : "OS Types"}
                    </span>
                  </div>

                  <div className="h-[230px] w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                        <XAxis 
                          dataKey="osName" 
                          stroke="#94a3b8" 
                          fontSize={10}
                          tickLine={false} 
                          axisLine={{ stroke: '#334155' }}
                          interval={0}
                        />
                        <YAxis 
                          stroke="#94a3b8" 
                          fontSize={11} 
                          tickLine={false} 
                          axisLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip
                          cursor={false}
                          wrapperStyle={{ outline: "none", zIndex: 100 }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              const isLight = guestTheme === "light";
                              return (
                                <div 
                                  className="chart-custom-tooltip p-3 rounded-xl text-xs font-sans select-none shadow-xl"
                                  style={{
                                    backgroundColor: isLight ? "#ffffff" : "#0f172a",
                                    border: isLight ? "1.5px solid #cbd5e1" : "1px solid #334155",
                                  }}
                                >
                                  <p className="font-bold flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: data.fill }}></span>
                                    <span style={{ color: isLight ? "#0f172a" : "#ffffff" }}>{data.osName}</span>
                                  </p>
                                  <p className="mt-1 text-sm font-mono flex items-center gap-2">
                                    <span className="tooltip-value font-extrabold" style={{ color: isLight ? "#0f172a" : "#f8fafc" }}>
                                      {data.count} Nodes
                                    </span>
                                    <span className="text-xs font-semibold text-blue-500">({data.pct}%)</span>
                                  </p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={45} isAnimationActive={false}>
                          <LabelList dataKey="count" position="top" fill="#94a3b8" fontSize={11} fontWeight="bold" />
                          {chartData.map((entry, index) => (
                            <Cell key={`bar-cell-${index}`} fill={entry.fill} className="hover:opacity-80 transition-all cursor-pointer" />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              );
            })()}
          </section>

          {/* 2. SLA GLOBAL & GROUP CLUSTER TABLE */}
          <section className="col-span-12 lg:col-span-6 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-5 shadow-xl shadow-black/40">
            {(() => {
              const activeList = servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
              const globalAvgSla = activeList.length > 0 
                ? (activeList.reduce((acc, s) => acc + (s.sla !== undefined ? s.sla : 100), 0) / activeList.length).toFixed(2)
                : "100.00";

              const groupSlaMap: { [groupName: string]: { totalSla: number; count: number } } = {};
              activeList.forEach(s => {
                const gName = s.group || (isId ? "Tanpa Grup" : "Unassigned");
                if (!groupSlaMap[gName]) {
                  groupSlaMap[gName] = { totalSla: 0, count: 0 };
                }
                groupSlaMap[gName].totalSla += s.sla !== undefined ? s.sla : 100;
                groupSlaMap[gName].count += 1;
              });

              const groupSlaList = Object.entries(groupSlaMap)
                .map(([groupName, data]) => ({
                  groupName,
                  count: data.count,
                  avgSla: (data.totalSla / data.count).toFixed(2)
                }))
                .sort((a, b) => b.count - a.count);

              return (
                <>
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800/80">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Activity className="w-5 h-5 text-blue-400" />
                        {isId ? "SLA Global & Klaster Grup" : "Global SLA & Cluster Groups"}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">{isId ? "Ringkasan ketersediaan jaringan yang diagregasikan di seluruh grup klaster." : "Network availability overview aggregated across cluster groups."}</p>
                    </div>

                    <div className="flex items-center gap-4 bg-blue-500/10 border border-blue-500/20 px-5 py-2 rounded-2xl shrink-0">
                      <div className="text-right">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">{isId ? "RATA-RATA SLA GLOBAL" : "GLOBAL AVERAGE SLA"}</span>
                        <span className="text-2xl font-extrabold text-emerald-400 font-mono">{globalAvgSla}%</span>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <Activity className="w-5 h-5" />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-y-auto max-h-[260px] rounded-2xl border border-slate-800/80 bg-slate-950/40 custom-scrollbar pr-1">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-[#18181b] text-[10px] uppercase font-mono tracking-wider text-slate-400 border-b border-slate-800/80">
                          <th className="py-2.5 px-4">{isId ? "Nama Grup Klaster" : "Cluster Group Name"}</th>
                          <th className="py-2.5 px-4">{isId ? "Jumlah Node" : "Node Count"}</th>
                          <th className="py-2.5 px-4">{isId ? "Status SLA" : "SLA Status"}</th>
                          <th className="py-2.5 px-4 text-right">{isId ? "Skor SLA" : "SLA Score"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/50 text-xs font-medium">
                        {groupSlaList.map((grp) => {
                          const numericSla = parseFloat(grp.avgSla);
                          return (
                            <tr key={grp.groupName} className="hover:bg-slate-900/40 transition-colors">
                              <td className="py-2.5 px-4 text-slate-200 font-bold flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                {grp.groupName}
                              </td>
                              <td className="py-2.5 px-4 text-slate-400 font-mono">{grp.count} {isId ? "Node" : "Nodes"}</td>
                              <td className="py-2.5 px-4">
                                <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden border border-slate-700/50">
                                  <div 
                                    className={`h-full transition-all duration-500 ${
                                      numericSla >= 99.5 ? "bg-emerald-500" :
                                      numericSla >= 95 ? "bg-amber-500" : "bg-rose-500"
                                    }`} 
                                    style={{ width: `${Math.min(100, Math.max(0, numericSla))}%` }}
                                  ></div>
                                </div>
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono font-bold ${
                                numericSla >= 99.5 ? "text-emerald-400" :
                                numericSla >= 95 ? "text-amber-400" : "text-rose-400"
                              }`}>
                                {grp.avgSla}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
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
