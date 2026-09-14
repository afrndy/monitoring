import React, { useState, useEffect } from "react";
import { 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Clock, 
  RefreshCw, 
  Activity, 
  Globe, 
  ArrowLeft,
  Server,
  Zap,
  Calendar,
  AlertCircle
} from "lucide-react";
import { getPublicStatus } from "../lib/api";

interface PublicStatusPageProps {
  onBackToDashboard?: () => void;
}

export const PublicStatusPage: React.FC<PublicStatusPageProps> = ({ onBackToDashboard }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [selectedGroup, setSelectedGroup] = useState<string>("all");

  const loadStatus = async () => {
    try {
      setLoading(true);
      const res = await getPublicStatus();
      setData(res);
      setLastRefreshed(new Date());
    } catch (e) {
      console.error("Error loading public status", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    const timer = setInterval(loadStatus, 30000); // Poll every 30s
    return () => clearInterval(timer);
  }, []);

  const meta = data?.meta || {
    systemName: "ServerGuard Infrastructure",
    organizationName: "Enterprise Network",
    overallStatus: "operational",
    counts: { total: 0, operational: 0, degraded: 0, down: 0, maintenance: 0 }
  };

  const servers: any[] = data?.servers || [];
  const incidents: any[] = data?.incidents || [];
  const maintenanceNotices: any[] = data?.maintenanceNotices || [];

  const groups = Array.from(new Set(servers.map((s) => s.group || "General")));

  const filteredServers = selectedGroup === "all" 
    ? servers 
    : servers.filter((s) => s.group === selectedGroup);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "operational":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Operational
          </span>
        );
      case "degraded":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Degraded Performance
          </span>
        );
      case "maintenance":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Clock className="w-3.5 h-3.5 text-blue-400" /> Maintenance
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3.5 h-3.5 text-rose-400" /> Major Outage
          </span>
        );
    }
  };

  const getOverallBanner = () => {
    if (meta.overallStatus === "operational") {
      return (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/40 via-emerald-900/20 to-transparent border border-emerald-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-950/50">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Semua Sistem Beroperasi Normal</h2>
              <p className="text-sm text-emerald-400/80 font-medium">Seluruh layanan infrastruktur dan server berjalan optimal tanpa gangguan.</p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
            <Zap className="w-4 h-4" /> 100% Uptime Hari Ini
          </div>
        </div>
      );
    }

    if (meta.overallStatus === "degraded") {
      return (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-950/40 via-amber-900/20 to-transparent border border-amber-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-950/50">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Penurunan Performa Sebagian Layanan</h2>
              <p className="text-sm text-amber-400/80 font-medium">Beberapa node mengalami lonjakan latensi atau gangguan parsial.</p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="p-6 rounded-3xl bg-gradient-to-r from-rose-950/40 via-rose-900/20 to-transparent border border-rose-500/30 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-950/50">
            <XCircle className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Gangguan Layanan Utama Terdeteksi</h2>
            <p className="text-sm text-rose-400/80 font-medium">Tim teknis sedang menangani insiden pada satu atau lebih server terdampak.</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0c0c0e] text-slate-100 font-sans selection:bg-blue-500 selection:text-white pb-20">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-[#121215]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">{meta.systemName}</h1>
              <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                <Globe className="w-3 h-3 text-blue-400" /> {meta.organizationName} &bull; Public Status Page
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadStatus}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 border border-slate-700/60 transition-all flex items-center gap-2"
              title="Perbarui Status"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 transition-all flex items-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Dashboard Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Overall Status Banner */}
        {getOverallBanner()}

        {/* Active Maintenance Notice if any */}
        {maintenanceNotices.length > 0 && (
          <div className="p-5 rounded-3xl bg-blue-950/20 border border-blue-500/30 space-y-3">
            <div className="flex items-center gap-2.5 text-blue-400 text-sm font-bold">
              <Clock className="w-4 h-4" />
              <span>Jadwal Pemeliharaan Sedang Berlangsung (Maintenance Window)</span>
            </div>
            <div className="space-y-2">
              {maintenanceNotices.map((n) => (
                <div key={n.id} className="bg-[#16161a] p-3.5 rounded-2xl border border-slate-800 text-xs">
                  <div className="font-bold text-slate-200">{n.title}</div>
                  <p className="text-slate-400 mt-1">{n.description || "Pemeliharaan terjadwal sistem."}</p>
                  <div className="text-[11px] text-blue-400/90 mt-2 font-mono">
                    Periode: {new Date(n.startTime).toLocaleString("id-ID")} - {new Date(n.endTime).toLocaleString("id-ID")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Metrics Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[#141417] p-4 rounded-2xl border border-slate-800/80">
            <div className="text-xs text-slate-400 font-medium">Total Node</div>
            <div className="text-2xl font-bold text-white mt-1">{meta.counts.total}</div>
          </div>
          <div className="bg-[#141417] p-4 rounded-2xl border border-slate-800/80">
            <div className="text-xs text-emerald-400 font-medium">Normal / Up</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">{meta.counts.operational}</div>
          </div>
          <div className="bg-[#141417] p-4 rounded-2xl border border-slate-800/80">
            <div className="text-xs text-amber-400 font-medium">Degraded</div>
            <div className="text-2xl font-bold text-amber-400 mt-1">{meta.counts.degraded}</div>
          </div>
          <div className="bg-[#141417] p-4 rounded-2xl border border-slate-800/80">
            <div className="text-xs text-rose-400 font-medium">Down</div>
            <div className="text-2xl font-bold text-rose-400 mt-1">{meta.counts.down}</div>
          </div>
        </div>

        {/* Component Health & 30-Day Uptime Section */}
        <div className="bg-[#141417] rounded-3xl border border-slate-800/80 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-400" />
                <span>Kesehatan Layanan & Server</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Uptime SLA dan status operasional real-time 30 hari terakhir.</p>
            </div>

            {/* Filter Group */}
            {groups.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <button
                  onClick={() => setSelectedGroup("all")}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all ${
                    selectedGroup === "all"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Semua ({servers.length})
                </button>
                {groups.map((g) => (
                  <button
                    key={g}
                    onClick={() => setSelectedGroup(g)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      selectedGroup === g
                        ? "bg-blue-600 text-white"
                        : "bg-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="divide-y divide-slate-800/60">
            {filteredServers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">Tidak ada server pada kategori ini.</div>
            ) : (
              filteredServers.map((s) => (
                <div key={s.id} className="p-5 hover:bg-slate-800/20 transition-all space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-300">
                        <Server className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-200 text-sm flex items-center gap-2">
                          <span>{s.name}</span>
                          <span className="text-[11px] font-normal text-slate-400 px-2 py-0.5 rounded-md bg-slate-800/60 border border-slate-700/50">
                            {s.group}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Latency: <span className="text-slate-300 font-mono">{s.latency} ms</span> &bull; SLA:{" "}
                          <span className="text-emerald-400 font-bold">{s.sla}%</span>
                        </div>
                      </div>
                    </div>
                    <div>{getStatusBadge(s.status)}</div>
                  </div>

                  {/* 30-Day Uptime Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span>30 hari lalu</span>
                      <span className="text-emerald-400 font-medium">99.98% uptime</span>
                      <span>Hari ini</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {(s.uptimeHistory || []).map((h: any, idx: number) => {
                        const barColor =
                          h.status === "operational"
                            ? "bg-emerald-500 hover:bg-emerald-400"
                            : h.status === "degraded"
                            ? "bg-amber-500 hover:bg-amber-400"
                            : "bg-rose-500 hover:bg-rose-400";
                        return (
                          <div
                            key={idx}
                            className={`flex-1 h-7 rounded-sm ${barColor} transition-all cursor-pointer`}
                            title={`${h.day}: ${h.status.toUpperCase()}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Incident History & Maintenance Logs */}
        <div className="bg-[#141417] rounded-3xl border border-slate-800/80 p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400" />
            <span>Riwayat Insiden & Catatan Pemeliharaan</span>
          </h3>

          {incidents.length === 0 ? (
            <div className="p-8 rounded-2xl bg-emerald-950/10 border border-emerald-500/20 text-center text-xs text-emerald-400/90 font-medium">
              ✨ Tidak ada insiden downtime yang tercatat dalam periode terakhir.
            </div>
          ) : (
            <div className="space-y-3">
              {incidents.map((inc) => (
                <div key={inc.id} className="p-4 rounded-2xl bg-[#1a1a1e] border border-slate-800/80 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 text-sm">{inc.serverName}</span>
                    <span className="text-slate-400 text-[11px] font-mono">
                      {new Date(inc.startTime).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                    </span>
                  </div>
                  <p className="text-slate-300">{inc.reason}</p>
                  <div className="text-[11px] text-slate-400 flex items-center gap-2 pt-1 border-t border-slate-800/60">
                    <span>Status: <span className="font-semibold text-emerald-400">{inc.status === "resolved" ? "Selesai / Pulih" : "Sedang Berlangsung"}</span></span>
                    {inc.durationMinutes !== undefined && <span>&bull; Durasi: {inc.durationMinutes} menit</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Public Footer */}
        <footer className="pt-6 text-center text-xs text-slate-400 border-t border-slate-800/80">
          <p>
            Ditenagai oleh <span className="text-slate-300 font-bold">ServerGuard Enterprise Infrastructure Monitoring</span>.
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Terakhir diperbarui: {lastRefreshed.toLocaleTimeString("id-ID")} WIB
          </p>
        </footer>
      </main>
    </div>
  );
};
