import React, { useState } from "react";
import { Server, ServerLog } from "../../types";
import { useLanguage } from "../../i18n";
import { Search, Server as ServerIcon, Activity } from "lucide-react";

export interface SystemLogsTabProps {
  servers: Server[];
  logs: ServerLog[];
  currentLanguage?: string;
}

export const SystemLogsTab: React.FC<SystemLogsTabProps> = ({
  servers,
  logs,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [logSearchQuery, setLogSearchQuery] = useState("");
  const [logFilterLevel, setLogFilterLevel] = useState<"all" | "info" | "warning" | "error">("all");
  const [logFilterServer, setLogFilterServer] = useState<string>("all");
  const [logViewMode, setLogViewMode] = useState<"grouped" | "terminal">("grouped");

  // Filter logs based on search, level, and server
  const filteredLogs = logs.filter((log) => {
    // Level filter
    if (logFilterLevel !== "all") {
      const level = (log.rawLevel || log.level || "").toLowerCase();
      if (logFilterLevel === "info" && !level.includes("info")) return false;
      if (logFilterLevel === "warning" && !level.includes("warn")) return false;
      if (logFilterLevel === "error" && !level.includes("err") && !level.includes("crit")) return false;
    }

    // Server filter
    if (logFilterServer !== "all") {
      const matchId = log.serverId && String(log.serverId) === String(logFilterServer);
      const matchIp = log.ipAddress && log.ipAddress.startsWith(logFilterServer.split(":")[0]);
      const matchIpField = (log as any).ip_address && (log as any).ip_address.startsWith(logFilterServer.split(":")[0]);
      if (!matchId && !matchIp && !matchIpField) return false;
    }

    // Search query filter
    if (logSearchQuery.trim()) {
      const query = logSearchQuery.toLowerCase();
      const msgMatch = log.message?.toLowerCase().includes(query);
      const hostMatch = log.serverName?.toLowerCase().includes(query) || (log as any).server_name?.toLowerCase().includes(query);
      const ipMatch = log.ipAddress?.includes(query) || (log as any).ip_address?.includes(query);
      const protoMatch = log.protocol?.toLowerCase().includes(query) || log.logSource?.toLowerCase().includes(query);
      if (!msgMatch && !hostMatch && !ipMatch && !protoMatch) return false;
    }

    return true;
  });

  const connectedServersWithLogs = servers.filter((srv) => {
    if (srv.isInactive) return false;
    const count = logs.filter(l => 
      (srv.id && String(l.serverId) === String(srv.id)) || 
      (srv.ip && l.ipAddress && l.ipAddress.startsWith(srv.ip.split(":")[0])) || 
      (srv.name && l.serverName && l.serverName.toLowerCase().includes(srv.name.toLowerCase()))
    ).length;
    return count > 0;
  });

  return (
    <div id="tab-logs-content" className="space-y-6">
      {/* LOG STREAM CONTROL & FILTER BAR */}
      <div className="bg-[#141416] p-5 rounded-3xl border border-slate-800 shadow-xl space-y-4">
        {/* Top Control Row */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={logSearchQuery}
              onChange={(e) => setLogSearchQuery(e.target.value)}
              placeholder={isId ? "Cari log (mis. error, IP server, service, pesan event)..." : "Search logs (e.g. error, server IP, service, event message)..."}
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono"
            />
            {logSearchQuery && (
              <button
                onClick={() => setLogSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto shrink-0">
            <select
              value={logFilterLevel}
              onChange={(e) => setLogFilterLevel(e.target.value as any)}
              className="bg-slate-900 text-slate-200 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">{isId ? "Semua Level" : "All Levels"}</option>
              <option value="info">Info</option>
              <option value="warning">{isId ? "Peringatan" : "Warning"}</option>
              <option value="error">Error</option>
            </select>

            <div className="bg-slate-900 p-1 rounded-xl border border-slate-800 flex items-center gap-1 shrink-0">
              <button
                onClick={() => setLogViewMode("grouped")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  logViewMode === "grouped"
                    ? "bg-blue-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {isId ? "Tabel Stream" : "Stream Table"}
              </button>
              <button
                onClick={() => setLogViewMode("terminal")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  logViewMode === "terminal"
                    ? "bg-blue-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {isId ? "Stream Terminal" : "Terminal Stream"}
              </button>
            </div>
          </div>
        </div>

        {/* Server Filter Pills */}
        <div className="pt-3 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
              <ServerIcon className="w-3.5 h-3.5 text-blue-400" />
              {isId ? `Filter Server Target (${connectedServersWithLogs.length} Terhubung):` : `Filter Target Servers (${connectedServersWithLogs.length} Connected):`}
            </span>
            {logFilterServer !== "all" && (
              <button
                onClick={() => setLogFilterServer("all")}
                className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
              >
                {isId ? "Reset Filter Server" : "Reset Server Filter"}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 max-h-40 overflow-y-auto pr-1 py-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
            <button
              onClick={() => setLogFilterServer("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border shrink-0 flex items-center gap-1.5 cursor-pointer ${
                logFilterServer === "all"
                  ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20"
                  : "bg-slate-900/90 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700"
              }`}
            >
              <span>{isId ? "Semua Server" : "All Servers"}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono font-bold">
                {logs.length}
              </span>
            </button>

            {connectedServersWithLogs.map((srv) => {
              const isSelected = logFilterServer === srv.id || logFilterServer === srv.ip;
              const srvLogsCount = logs.filter(l => 
                (srv.id && String(l.serverId) === String(srv.id)) || 
                (srv.ip && l.ipAddress && l.ipAddress.startsWith(srv.ip.split(":")[0])) || 
                (srv.name && l.serverName && l.serverName.toLowerCase().includes(srv.name.toLowerCase()))
              ).length;
              return (
                <button
                  key={srv.id}
                  onClick={() => setLogFilterServer(isSelected ? "all" : srv.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border shrink-0 flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20 font-bold scale-[1.02]"
                      : "bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700 hover:bg-slate-800/60"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span>{srv.name}</span>
                  {srv.ip && (
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                      isSelected 
                        ? "bg-white/20 text-white border-white/30" 
                        : "bg-[#161b22] text-blue-500 border-[#30363d]"
                    }`}>
                      {srv.ip.split(":")[0]}
                    </span>
                  )}
                  {srvLogsCount > 0 && (
                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                      isSelected ? "bg-white/20 text-white" : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                    }`}>
                      {srvLogsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: UNIFIED LIVE SYSTEM LOG STREAM TABLE */}
      {logViewMode === "grouped" ? (
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 shadow-xl space-y-5">
          <div className="pb-4 border-b border-slate-800 flex items-center gap-3">
            <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-400 border border-blue-500/20 shadow-inner">
              <Activity className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-white tracking-tight">{isId ? "Tabel Stream Log Sistem Langsung" : "Live System Log Stream Table"}</h3>
          </div>

          <div className="overflow-x-auto overflow-y-auto max-h-[600px] rounded-xl border border-[#30363d] bg-[#161b22]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#18181b] text-[11px] uppercase font-mono tracking-wider text-slate-400 border-b border-slate-800 z-10 shadow-md">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">{isId ? "Waktu" : "Timestamp"}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{isId ? "Server / Host Target" : "Target Server / Host"}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{isId ? "Alamat IP" : "IP Address"}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{isId ? "Protokol Asal" : "Source Protocol"}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{isId ? "Level" : "Level"}</th>
                  <th className="py-3 px-4">{isId ? "Pesan Event / Peringatan" : "Event / Alert Message"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
                {filteredLogs.slice(0, 150).map((log) => {
                  const displayIp = (log as any).ip_address || log.ipAddress || 
                                    servers.find(s => s.id === log.serverId || s.name === log.serverName)?.ip?.split(":")[0] ||
                                    "127.0.0.1";
                  const displayTime = (log as any).displayTimestamp || (isNaN(new Date(log.timestamp).getTime()) ? log.timestamp : new Date(log.timestamp).toLocaleString(isId ? "id-ID" : "en-US"));
                  const displayLevel = (log as any).rawLevel || log.level?.toUpperCase() || "INFO";
                  const displayProtocol = log.protocol || log.logSource || "SSH JOURNAL REMOTE";
                  const displayServerName = (log as any).server_name || log.serverName || "System Host";

                  return (
                    <tr key={log.id} className="hover:bg-slate-900/60 transition-colors">
                      <td className="py-3 px-4 text-slate-400 whitespace-nowrap font-mono text-[11px]">
                        {displayTime}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-bold text-slate-200 font-sans">{displayServerName}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-[10px] font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 rounded-full inline-block">
                          {displayIp}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase border whitespace-nowrap inline-block ${
                          displayProtocol === "SSH JOURNAL REMOTE" || displayProtocol?.includes("SSH") ? "bg-purple-500/20 text-purple-300 border-purple-500/30" :
                          displayProtocol === "SNMP Trap" ? "bg-blue-500/20 text-blue-400 border-blue-500/30" :
                          displayProtocol === "Zabbix Agent" ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" :
                          displayProtocol === "Vector Agent" ? "bg-sky-500/20 text-sky-400 border-sky-500/30" :
                          "bg-slate-800 text-slate-300 border-slate-700"
                        }`}>
                          {displayProtocol}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`font-bold uppercase text-[10px] px-2.5 py-1 rounded-md border whitespace-nowrap inline-block ${
                          displayLevel === "ERROR" || displayLevel === "CRITICAL" || log.level === "error" ? "bg-rose-500/20 text-rose-400 border-rose-500/30" :
                          displayLevel === "WARN" || displayLevel === "WARNING" || log.level === "warning" ? "bg-amber-500/20 text-amber-400 border-amber-500/20" : 
                          "bg-blue-500/20 text-blue-400 border-blue-500/30"
                        }`}>{displayLevel}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-200 leading-relaxed max-w-xl break-words">
                        {log.message}
                      </td>
                    </tr>
                  );
                })}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 italic">
                      {isId ? "Tidak ada log server yang cocok dengan pencarian atau filter saat ini." : "No server logs matching your current search query or filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VIEW MODE 2: TERMINAL LIVE VIEW */
        <div className="bg-[#141416] rounded-3xl border border-slate-800 overflow-hidden flex flex-col shadow-xl">
          <div className="bg-[#1a1a1c] px-6 py-4 border-b border-slate-800 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500 block"></span>
                <span className="w-3 h-3 rounded-full bg-amber-500 block"></span>
                <span className="w-3 h-3 rounded-full bg-emerald-500 block"></span>
              </div>
              <span className="text-xs font-mono text-slate-400 ml-4">{isId ? "Stream Output Terminal (Keluaran Waktu Nyata)" : "Terminal Output Stream (Real-Time Output)"}</span>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-400">{isId ? "Stream Aktif" : "Stream Active"}</span>
          </div>

          <div className="p-6 bg-black/60 font-mono text-xs text-slate-300 min-h-[450px] max-h-[600px] overflow-y-auto space-y-3">
            {filteredLogs.map((log) => {
              const displayTime = (log as any).displayTimestamp || (isNaN(new Date(log.timestamp).getTime()) ? log.timestamp : new Date(log.timestamp).toLocaleString(isId ? "id-ID" : "en-US"));
              const displayLevel = (log as any).rawLevel || log.level?.toUpperCase() || "INFO";
              const displayServerName = (log as any).server_name || log.serverName || "System Host";
              const displayIp = (log as any).ip_address || log.ipAddress || servers.find(s => s.id === log.serverId || s.name === log.serverName)?.ip?.split(":")[0] || "127.0.0.1";

              return (
                <div key={log.id} className="flex gap-4 p-2 bg-[#0d0d0e]/40 border-l-2 rounded-r-lg border-slate-800/80 hover:bg-slate-900/40 transition-all">
                  <span className="text-slate-600 font-mono shrink-0">[{displayTime}]</span>
                  <span className={`font-semibold shrink-0 uppercase text-[10px] px-2 py-0.5 rounded ${
                    displayLevel === "ERROR" || displayLevel === "CRITICAL" || log.level === "error" ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" :
                    displayLevel === "WARN" || displayLevel === "WARNING" || log.level === "warning" ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : 
                    "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                  }`}>{displayLevel}</span>
                  <span className="text-blue-400 font-bold shrink-0">
                    {displayServerName} ({displayIp}):
                  </span>
                  <span className="text-slate-200">{log.message}</span>
                </div>
              );
            })}
            {filteredLogs.length === 0 && (
              <div className="text-center py-20 text-slate-500 italic">
                {isId ? "Tidak ada log server yang cocok dengan filter stream aktif." : "No server logs found matching active stream filters."}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
