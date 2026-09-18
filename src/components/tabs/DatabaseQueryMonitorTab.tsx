import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Server } from "../../types";
import { 
  Database, 
  RefreshCw, 
  Activity, 
  Clock, 
  Zap, 
  AlertTriangle, 
  Search, 
  Copy, 
  Check, 
  Server as ServerIcon, 
  ShieldAlert,
  Play,
  Pause,
  Sparkles
} from "lucide-react";
import { QueryOptimizerModal } from "../modals/QueryOptimizerModal";
import { analyzeQueryOptimization, OptimizationAnalysis } from "../../utils/queryOptimizer";
import { useLanguage } from "../../i18n";

export interface DatabaseQueryMonitorTabProps {
  servers: Server[];
  currentLanguage?: "en" | "id";
}

interface LiveDbQuery {
  id: string;
  user: string;
  host: string;
  db: string;
  command: string;
  timeSeconds: number;
  state: string;
  query: string;
  isSlow: boolean;
}

interface DatabaseTelemetryResult {
  success: boolean;
  serverId: string;
  serverName: string;
  serverIp: string;
  engine: "MySQL / MariaDB" | "PostgreSQL" | "Redis" | "Oracle" | "Unknown";
  version?: string;
  activeQueriesCount: number;
  activeConnections: number;
  maxConnections: number;
  slowQueriesCount: number;
  qps?: number;
  uptimeSeconds?: number;
  queries: LiveDbQuery[];
  error?: string;
}

export const DatabaseQueryMonitorTab: React.FC<DatabaseQueryMonitorTabProps> = ({ servers, currentLanguage }) => {
  const { language } = useLanguage();
  const isId = (currentLanguage || language) === "id";

  // Helper to determine if server is authenticated & ready for database queries
  const isServerSshConnected = (s: Server): boolean => {
    if (s.isInactive) return false;
    const hasUser = Boolean(s.details?.sshUsername || s.details?.sshUser || s.credentials?.username);
    const hasPass = Boolean(s.details?.sshPassword || s.details?.sshPass || s.credentials?.password);
    return hasUser && hasPass;
  };

  const connectedServers = useMemo(() => {
    return servers.filter(s => isServerSshConnected(s));
  }, [servers]);

  const [selectedServerId, setSelectedServerId] = useState<string>(() => {
    const dbSrv = connectedServers.find(s => 
      (s.name + " " + (s.group || "")).toLowerCase().includes("db") ||
      (s.name + " " + (s.group || "")).toLowerCase().includes("database")
    );
    return dbSrv ? dbSrv.id : (connectedServers[0]?.id || "");
  });

  // Ensure selectedServerId syncs if connectedServers loads asynchronously
  useEffect(() => {
    if ((!selectedServerId || !connectedServers.some(s => s.id === selectedServerId)) && connectedServers.length > 0) {
      const dbSrv = connectedServers.find(s => 
        (s.name + " " + (s.group || "")).toLowerCase().includes("db") ||
        (s.name + " " + (s.group || "")).toLowerCase().includes("database")
      );
      setSelectedServerId(dbSrv ? dbSrv.id : connectedServers[0].id);
    }
  }, [connectedServers, selectedServerId]);

  const [telemetry, setTelemetry] = useState<DatabaseTelemetryResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterSlowOnly, setFilterSlowOnly] = useState<boolean>(false);
  const [copiedQueryId, setCopiedQueryId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<OptimizationAnalysis | null>(null);

  const fetchTelemetry = useCallback(async () => {
    const targetId = selectedServerId || (connectedServers[0]?.id || "");
    if (!targetId || connectedServers.length === 0) {
      setTelemetry(null);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch("/api/database/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId: targetId })
      });
      if (res.ok) {
        const data: DatabaseTelemetryResult = await res.json();
        setTelemetry(data);
      }
    } catch (e: any) {
      console.error("Failed to fetch database queries:", e);
    } finally {
      setIsLoading(false);
    }
  }, [selectedServerId, connectedServers]);

  useEffect(() => {
    fetchTelemetry();
  }, [fetchTelemetry]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchTelemetry();
    }, 4000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchTelemetry]);

  const handleCopyQuery = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQueryId(id);
    setTimeout(() => setCopiedQueryId(null), 2000);
  };

  const handleAnalyzeQuery = (queryText: string) => {
    const analysis = analyzeQueryOptimization(
      queryText,
      telemetry?.engine || "MySQL / MariaDB",
      isId ? "id" : "en"
    );
    setSelectedAnalysis(analysis);
  };

  const filteredQueries = useMemo(() => {
    if (!telemetry || !telemetry.queries) return [];
    return telemetry.queries.filter(q => {
      if (filterSlowOnly && !q.isSlow) return false;
      if (!searchQuery) return true;
      const s = searchQuery.toLowerCase();
      return (
        q.id.toLowerCase().includes(s) ||
        q.user.toLowerCase().includes(s) ||
        q.db.toLowerCase().includes(s) ||
        q.query.toLowerCase().includes(s) ||
        q.state.toLowerCase().includes(s)
      );
    });
  }, [telemetry, filterSlowOnly, searchQuery]);

  const selectedServer = servers.find(s => s.id === selectedServerId);

  return (
    <div id="tab-db-queries-content" className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 dark:text-amber-400 shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Database Query & Performance Monitor
              <span className="text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                Read-Only Telemetry
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isId
                ? "Monitoring aman & pasif untuk eksekusi query, slow queries, utilisasi koneksi, throughput QPS, dan rekomendasi index."
                : "Safe & passive telemetry for query execution, slow queries, connection pools, QPS throughput, and index recommendations."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Server Selector */}
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-[#1a1a1e] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700">
            <ServerIcon className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 shrink-0" />
            <select
              value={selectedServerId}
              onChange={(e) => setSelectedServerId(e.target.value)}
              disabled={connectedServers.length === 0}
              className="bg-transparent text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none cursor-pointer max-w-[220px]"
            >
              {connectedServers.length === 0 ? (
                <option value="">{isId ? `Tidak Ada Server Terhubung (${connectedServers.length})` : `No Connected Servers (${connectedServers.length})`}</option>
              ) : (
                connectedServers.map((srv) => (
                  <option key={srv.id} value={srv.id} className="bg-white dark:bg-[#1a1a1e] text-slate-800 dark:text-slate-200">
                    {srv.name} ({srv.ip.split(":")[0]})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Auto Refresh Toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
              autoRefresh 
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 font-bold" 
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
            title={isId ? (autoRefresh ? "Live polling aktif (4s)" : "Polling dihentikan") : (autoRefresh ? "Live polling active (4s)" : "Polling paused")}
          >
            {autoRefresh ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {autoRefresh ? "Live (4s)" : (isId ? "Dihentikan" : "Paused")}
          </button>

          {/* Manual Refresh Button */}
          <button
            onClick={fetchTelemetry}
            disabled={isLoading}
            className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-all disabled:opacity-50 cursor-pointer shadow-md shadow-blue-500/20 active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Action Alerts */}
      {actionMessage && (
        <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-medium ${
          actionMessage.type === "success" 
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300" 
            : "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"
        }`}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            {actionMessage.text}
          </div>
          <button onClick={() => setActionMessage(null)} className="hover:opacity-80 font-bold text-sm">
            &times;
          </button>
        </div>
      )}

      {/* Zero Connected State Banner */}
      {connectedServers.length === 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl sm:rounded-3xl p-6 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <ServerIcon className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isId ? "Belum Ada Server yang Terhubung (Connected)" : "No Connected Servers Available"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            {isId
              ? "Database Query Monitor hanya menampilkan server dengan status CONNECTED. Silakan lengkapi kredensial SSH pada menu Server Inventory untuk mengaktifkan pemantauan query real-time."
              : "Database Query Monitor only displays servers with CONNECTED status. Please configure SSH credentials in Server Inventory to enable real-time query telemetry."}
          </p>
        </div>
      )}

      {/* Real SSH Telemetry Error Notice */}
      {telemetry && !telemetry.success && telemetry.error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-2xl text-xs font-medium flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 text-rose-500" />
          <div className="space-y-0.5">
            <div className="font-bold">
              {isId ? "Gagal Mengambil Live Processlist Database Asli" : "Failed to Fetch Database Live Processlist"}
            </div>
            <div className="text-rose-600/90 dark:text-rose-300/80 font-mono text-[11px]">{telemetry.error}</div>
          </div>
        </div>
      )}

      {/* Telemetry Summary Cards */}
      {telemetry && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Active Running Queries */}
          <div className="bg-white dark:bg-[#141416] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
                Active Queries
              </span>
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                {telemetry.activeQueriesCount}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {isId ? "Sedang dieksekusi" : "Executing now"}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-500 truncate">
              Engine: <span className="text-slate-700 dark:text-slate-300 font-semibold">{telemetry.engine}</span>
            </div>
          </div>

          {/* Connection Utilization */}
          <div className="bg-white dark:bg-[#141416] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
                Connections
              </span>
              <Activity className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                {telemetry.activeConnections} <span className="text-sm font-normal text-slate-400 dark:text-slate-500">/ {telemetry.maxConnections}</span>
              </div>
              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                {Math.round((telemetry.activeConnections / telemetry.maxConnections) * 100)}%
              </span>
            </div>
            <div className="mt-2 w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-blue-500 h-full rounded-full transition-all duration-500" 
                style={{ width: `${Math.min(100, Math.round((telemetry.activeConnections / telemetry.maxConnections) * 100))}%` }}
              />
            </div>
          </div>

          {/* Slow Queries Count */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between transition-all shadow-sm ${
            telemetry.slowQueriesCount > 0 
              ? "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40" 
              : "bg-white dark:bg-[#141416] border-slate-200 dark:border-slate-800"
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
                <AlertTriangle className={`w-3.5 h-3.5 ${telemetry.slowQueriesCount > 0 ? "text-rose-500 dark:text-rose-400" : "text-amber-500 dark:text-amber-400"}`} />
                Slow Queries (&gt;2.0s)
              </span>
              {telemetry.slowQueriesCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                  ATTENTION
                </span>
              )}
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div className={`text-2xl font-black font-mono ${telemetry.slowQueriesCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-200"}`}>
                {telemetry.slowQueriesCount}
              </div>
              {telemetry.slowQueriesCount > 0 ? (
                <button
                  onClick={() => {
                    const slowQ = telemetry.queries.find(q => q.isSlow);
                    if (slowQ) handleAnalyzeQuery(slowQ.query);
                  }}
                  className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  {isId ? "Optimasi Sekarang" : "Optimize Now"}
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {isId ? "Semua query normal" : "All queries normal"}
                </span>
              )}
            </div>
            <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500 truncate">
              {isId ? "Batas ambang: 2000 ms" : "Threshold: 2000 ms"}
            </div>
          </div>

          {/* QPS & Throughput */}
          <div className="bg-white dark:bg-[#141416] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                Throughput (QPS)
              </span>
              <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div className="text-2xl font-black text-amber-500 dark:text-amber-400 font-mono">
                {telemetry.qps || 48} <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">qps</span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {isId ? "Query / Detik" : "Queries / Sec"}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-500 truncate">
              {telemetry.version || "Version detection ready"}
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#141416] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={isId ? "Cari query SQL, user, database, PID..." : "Search SQL query, user, database, PID..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-100 dark:bg-[#1a1a1e] text-xs text-slate-800 dark:text-slate-200 pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors font-mono"
          />
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none font-medium">
            <input
              type="checkbox"
              checked={filterSlowOnly}
              onChange={(e) => setFilterSlowOnly(e.target.checked)}
              className="rounded bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-rose-500 focus:ring-0 cursor-pointer"
            />
            <span className={filterSlowOnly ? "text-rose-600 dark:text-rose-400 font-bold" : ""}>
              {isId ? "Hanya Slow Queries" : "Slow Queries Only"}
            </span>
          </label>
          <span className="text-slate-300 dark:text-slate-700 text-xs">|</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono font-medium">
            {isId ? `Menampilkan ${filteredQueries.length} query` : `Showing ${filteredQueries.length} queries`}
          </span>
        </div>
      </div>

      {/* Live Processlist Table */}
      <div className="bg-white dark:bg-[#141416] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition-colors">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Live Processlist ({selectedServer?.name || "Server"})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            IP: {selectedServer?.ip || "N/A"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-[#18181b] text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 w-16">PID</th>
                <th className="py-3 px-4 w-28">{isId ? "User & Host" : "User & Host"}</th>
                <th className="py-3 px-4 w-28">{isId ? "Database" : "Database"}</th>
                <th className="py-3 px-4 w-24">{isId ? "Durasi" : "Duration"}</th>
                <th className="py-3 px-4 w-28">State</th>
                <th className="py-3 px-4">{isId ? "SQL Query Statement" : "SQL Query Statement"}</th>
                <th className="py-3 px-4 w-36 text-right">{isId ? "Advisor" : "Advisor"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
              {filteredQueries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2.5 font-sans">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center text-slate-400 dark:text-slate-600">
                        <Database className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-300">
                        {isId ? "Tidak ada query aktif yang cocok." : "No matching active queries found."}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-500">
                        {isId ? "Semua koneksi sedang idle atau query selesai dengan cepat." : "All connections are idle or queries executed instantaneously."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredQueries.map((q) => (
                  <tr 
                    key={q.id} 
                    className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors ${
                      q.isSlow ? "bg-rose-50/50 dark:bg-rose-950/10" : ""
                    }`}
                  >
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-200">
                      #{q.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{q.user}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[120px]">{q.host}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-300 border border-slate-200 dark:border-slate-700 text-[11px] font-medium">
                        {q.db || "default"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 font-bold text-[11px] px-2 py-0.5 rounded-full ${
                        q.timeSeconds > 2.0 
                          ? "bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 animate-pulse" 
                          : q.timeSeconds > 0.5 
                          ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30" 
                          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      }`}>
                        <Clock className="w-2.5 h-2.5" />
                        {q.timeSeconds.toFixed(2)}s
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-sans">
                        {q.state || q.command}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="bg-slate-100 dark:bg-[#0e0e10] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-amber-200/90 text-[11px] relative group overflow-hidden max-w-xl shadow-inner">
                        <p className="line-clamp-2 select-all font-mono leading-relaxed text-slate-800 dark:text-amber-200/90 break-all">
                          {q.query}
                        </p>
                        <button
                          onClick={() => handleCopyQuery(q.id, q.query)}
                          className="absolute right-1.5 top-1.5 p-1 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Copy SQL"
                        >
                          {copiedQueryId === q.id ? <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {/* Query Optimizer & Index Advisor Button */}
                      <button
                        onClick={() => handleAnalyzeQuery(q.query)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 transition-all cursor-pointer shadow-sm active:scale-95 shrink-0"
                        title={isId ? "Analisis & Dapatkan Saran Index SQL Otomatis" : "Analyze & Get Automated SQL Index Recommendations"}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isId ? "Saran Index" : "Index Advisor"}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Query Optimizer & Index Advisor Modal */}
      <QueryOptimizerModal
        isOpen={Boolean(selectedAnalysis)}
        onClose={() => setSelectedAnalysis(null)}
        analysis={selectedAnalysis}
        currentLanguage={isId ? "id" : "en"}
      />
    </div>
  );
};
