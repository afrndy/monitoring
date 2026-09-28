import React, { useState } from "react";
import { Server } from "../../types";
import { 
  Terminal, 
  Check, 
  Copy, 
  RefreshCw, 
  CheckCircle, 
  Globe, 
  Database, 
  ShieldCheck, 
  Search, 
  Activity, 
  Server as ServerIcon 
} from "lucide-react";

import { useLanguage } from "../../i18n";

export interface MonitorServiceTabProps {
  servers: Server[];
  systemdServices: any[];
  isScanningSystemd: boolean;
  connectedSshServers: Server[];
  handleScanSystemdServices: (serverId?: string) => void;
  handleOpenTerminal: (server: Server) => void;
  currentLanguage?: string;
}

export const MonitorServiceTab: React.FC<MonitorServiceTabProps> = ({
  servers,
  systemdServices,
  isScanningSystemd,
  connectedSshServers,
  handleScanSystemdServices,
  handleOpenTerminal,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [systemdCommandCopied, setSystemdCommandCopied] = useState<boolean>(false);
  const [systemdSearchQuery, setSystemdSearchQuery] = useState<string>("");
  const [systemdCategoryFilter, setSystemdCategoryFilter] = useState<string>("all");
  const [systemdServerFilter, setSystemdServerFilter] = useState<string>("all");
  const [systemdPage, setSystemdPage] = useState<number>(1);

  const uniqueSystemdCategories = Array.from(new Set(systemdServices.map(s => s.category).filter(Boolean)));

  const filteredSystemdServices = systemdServices.filter(svc => {
    if (systemdCategoryFilter !== "all" && svc.category !== systemdCategoryFilter) return false;
    if (systemdServerFilter !== "all" && svc.serverId !== systemdServerFilter) return false;
    if (systemdSearchQuery.trim()) {
      const q = systemdSearchQuery.toLowerCase();
      return (
        svc.unit.toLowerCase().includes(q) ||
        (svc.description || "").toLowerCase().includes(q) ||
        (svc.serverName || "").toLowerCase().includes(q) ||
        (svc.serverIp || "").includes(q)
      );
    }
    return true;
  });

  return (
    <div id="tab-monitor-service-content" className="space-y-6">
      {/* 1. Command Execution Info Banner */}
      <div className="bg-[#161b22] p-5 rounded-xl border border-[#30363d] flex flex-col lg:flex-row gap-4 justify-between items-start lg:items-center">
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              {isId ? "Monitor Layanan Aktif Systemd Real-time" : "Live Systemd Active Services Monitor"}
            </h2>
            <span className="text-[10px] font-mono font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-md shadow-xs">
              SYSTEMD LIVE
            </span>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <div className="bg-[#0d1117] border border-[#30363d] px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-mono text-emerald-400 select-all overflow-x-auto max-w-full">
              <span className="text-slate-500 font-sans">$</span>
              <span className="font-bold">systemctl list-units --type=service --state=active</span>
            </div>
            <button
              onClick={() => {
                navigator.clipboard.writeText("systemctl list-units --type=service --state=active");
                setSystemdCommandCopied(true);
                setTimeout(() => setSystemdCommandCopied(false), 2000);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#21262d] hover:bg-[#30363d] text-slate-300 text-xs font-semibold border border-[#30363d] flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              title={isId ? "Salin perintah ke clipboard" : "Copy command to clipboard"}
            >
              {systemdCommandCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{systemdCommandCopied ? (isId ? "Tersalin!" : "Copied!") : (isId ? "Salin" : "Copy")}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center shrink-0 w-full lg:w-auto">
          <button
            disabled={isScanningSystemd}
            onClick={() => handleScanSystemdServices(systemdServerFilter !== "all" ? systemdServerFilter : undefined)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs cursor-pointer transition-all shadow-md disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanningSystemd ? "animate-spin" : ""}`} />
            <span>{isScanningSystemd ? (isId ? "Memindai Layanan..." : "Scanning Services...") : (isId ? "Pindai / Segarkan Layanan" : "Scan / Refresh Services")}</span>
          </button>

          <div className="bg-[#21262d] border border-[#30363d] text-slate-300 px-3 py-2 rounded-xl text-xs font-mono flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>{connectedSshServers.length} {isId ? "Node SSH" : "SSH Nodes"}</span>
            <span className="text-slate-500">•</span>
            <span className="text-emerald-400 font-bold">{systemdServices.length} {isId ? "Layanan Aktif" : "Active Services"}</span>
          </div>
        </div>
      </div>

      {/* 2. Category Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#161b22] p-4 rounded-xl border border-[#30363d] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{isId ? "Daemon Aktif" : "Active Daemons"}</p>
            <p className="text-2xl font-bold font-mono text-emerald-400 mt-0.5">
              {systemdServices.length} <span className="text-xs font-normal font-sans text-slate-400">{isId ? "Layanan" : "Services"}</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">{isId ? "Status: aktif (running)" : "State: active (running)"}</p>
          </div>
          <div className="w-10 h-10 bg-emerald-500/10 rounded-lg flex items-center justify-center border border-emerald-500/20 text-emerald-400">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#161b22] p-4 rounded-xl border border-[#30363d] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{isId ? "Daemon Web & Aplikasi" : "Web & App Daemons"}</p>
            <p className="text-2xl font-bold font-mono text-cyan-400 mt-0.5">
              {systemdServices.filter(s => s.category === "Web & App").length} <span className="text-xs font-normal font-sans text-slate-400">{isId ? "Unit" : "Units"}</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Nginx, Apache, PHP, Web APIs</p>
          </div>
          <div className="w-10 h-10 bg-cyan-500/10 rounded-lg flex items-center justify-center border border-cyan-500/20 text-cyan-400">
            <Globe className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#161b22] p-4 rounded-xl border border-[#30363d] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{isId ? "Database & Cache" : "Databases & Caches"}</p>
            <p className="text-2xl font-bold font-mono text-amber-400 mt-0.5">
              {systemdServices.filter(s => s.category === "Database").length} <span className="text-xs font-normal font-sans text-slate-400">{isId ? "Mesin" : "Engines"}</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">MySQL, PostgreSQL, Redis, Mongo</p>
          </div>
          <div className="w-10 h-10 bg-amber-500/10 rounded-lg flex items-center justify-center border border-amber-500/20 text-amber-400">
            <Database className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#161b22] p-4 rounded-xl border border-[#30363d] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{isId ? "Monitoring & Keamanan" : "Monitoring & Security"}</p>
            <p className="text-2xl font-bold font-mono text-blue-400 mt-0.5">
              {systemdServices.filter(s => s.category === "Monitoring" || s.category === "Security").length} <span className="text-xs font-normal font-sans text-slate-400">Daemons</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Zabbix, SNMP, UFW, Vector</p>
          </div>
          <div className="w-10 h-10 bg-blue-500/10 rounded-lg flex items-center justify-center border border-blue-500/20 text-blue-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-[#161b22] p-4 rounded-xl border border-[#30363d] flex flex-col gap-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input 
              type="text"
              value={systemdSearchQuery}
              onChange={(e) => {
                setSystemdSearchQuery(e.target.value);
                setSystemdPage(1);
              }}
              placeholder={isId ? "Cari layanan berdasarkan nama unit, deskripsi, node server, atau IP (misal: nginx.service, ssh, mysql, zabbix)..." : "Search service by unit name, description, server node, or IP (e.g. nginx.service, ssh, mysql, zabbix)..."}
              className="w-full bg-[#0d1117] text-white text-xs pl-9 pr-4 py-2.5 rounded-lg border border-[#30363d] focus:outline-none focus:border-blue-500 placeholder:text-slate-500 font-medium"
            />
            {systemdSearchQuery && (
              <button 
                onClick={() => {
                  setSystemdSearchQuery("");
                  setSystemdPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Server Node Filter */}
          <div className="flex flex-wrap gap-2.5 items-center shrink-0">
            <select
              value={systemdServerFilter}
              onChange={(e) => {
                const val = e.target.value;
                setSystemdServerFilter(val);
                setSystemdPage(1);
                handleScanSystemdServices(val !== "all" ? val : undefined);
              }}
              className="bg-[#0d1117] text-slate-300 text-xs px-3 py-2.5 rounded-lg border border-[#30363d] focus:outline-none font-medium cursor-pointer max-w-[240px] truncate"
            >
              <option value="all">{isId ? "Server: Semua Node Terkoneksi SSH" : "Server: All SSH Connected Nodes"}</option>
              {connectedSshServers.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.ip})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto custom-scrollbar pt-1 pb-0.5">
          <button
            onClick={() => {
              setSystemdCategoryFilter("all");
              setSystemdPage(1);
            }}
            className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              systemdCategoryFilter === "all"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-[#21262d] text-slate-400 hover:text-slate-200 border border-[#30363d]"
            }`}
          >
            {isId ? "Semua Kategori" : "All Categories"} ({systemdServices.length})
          </button>
          {uniqueSystemdCategories.map(cat => {
            const count = systemdServices.filter(s => s.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => {
                  setSystemdCategoryFilter(cat);
                  setSystemdPage(1);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  systemdCategoryFilter === cat
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-[#21262d] text-slate-400 hover:text-slate-200 border border-[#30363d]"
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Systemd Active Services Table */}
      <div className="bg-[#161b22] rounded-xl border border-[#30363d] overflow-hidden flex flex-col">
        <div className="p-4 border-b border-[#30363d] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              {isId ? "Output Unit Systemd Aktif" : "Active Systemd Units Output"}
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isId ? "Diambil langsung via SSH dari node terkoneksi (Perintah: " : "Fetched live via SSH from connected nodes (Command: "}
              <code className="text-emerald-400 font-mono">systemctl list-units --type=service --state=active</code>)
            </p>
          </div>

          <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-md bg-[#21262d] text-slate-300 border border-[#30363d]">
            {isId ? "Halaman" : "Page"} {systemdPage} {isId ? "dari" : "of"} {Math.max(1, Math.ceil(filteredSystemdServices.length / 25))} ({filteredSystemdServices.length} Total)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0d1117] text-[10px] uppercase font-mono tracking-wider text-slate-400 border-b border-[#30363d]">
                <th className="py-3 px-4 font-bold">{isId ? "HOST SERVER TARGET" : "Target Server Node"}</th>
                <th className="py-3 px-4 font-bold">{isId ? "UNIT LAYANAN SYSTEMD" : "Systemd Service Unit"}</th>
                <th className="py-3 px-4 font-bold">{isId ? "DESKRIPSI & TUJUAN" : "Description & Purpose"}</th>
                <th className="py-3 px-4 font-bold">{isId ? "KATEGORI" : "Category"}</th>
                <th className="py-3 px-4 font-bold text-center">{isId ? "LOAD / AKTIF" : "Load / Active"}</th>
                <th className="py-3 px-4 font-bold text-center">{isId ? "SUB STATE" : "Sub State"}</th>
                <th className="py-3 px-4 font-bold text-right">{isId ? "AKSI" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#30363d]/60 text-xs">
              {filteredSystemdServices.slice((systemdPage - 1) * 25, systemdPage * 25).map((svc) => (
                <tr key={svc.id} className="hover:bg-[#21262d]/50 transition-colors">
                  {/* Server Node & IP */}
                  <td className="py-3 px-4">
                    <div className="font-bold text-white flex items-center gap-2">
                      <ServerIcon className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="truncate max-w-[180px]">{svc.serverName}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 block mt-0.5">
                      {svc.serverIp}
                    </span>
                  </td>

                  {/* Service Unit */}
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                      <span className="text-blue-400 font-mono text-xs">{svc.unit}</span>
                    </div>
                  </td>

                  {/* Description */}
                  <td className="py-3 px-4 max-w-[280px]">
                    <p className="text-slate-300 font-medium truncate" title={svc.description}>
                      {svc.description}
                    </p>
                  </td>

                  {/* Category */}
                  <td className="py-3 px-4">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#21262d] text-slate-300 border border-[#30363d] whitespace-nowrap">
                      {svc.category}
                    </span>
                  </td>

                  {/* Load / Active */}
                  <td className="py-3 px-4 text-center">
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#21262d] text-slate-300 border border-[#30363d]">
                      {svc.load} • {svc.active}
                    </span>
                  </td>

                  {/* Sub State */}
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold font-mono bg-emerald-600 text-white px-2.5 py-0.5 rounded-md shadow-xs uppercase">
                      <CheckCircle className="w-3 h-3" /> {svc.subState}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const srvObj = servers.find(s => s.id === svc.serverId);
                          if (srvObj) handleOpenTerminal(srvObj);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#21262d] hover:bg-[#30363d] text-emerald-400 border border-[#30363d] transition-colors cursor-pointer"
                        title={isId ? "Buka Terminal SSH Shell untuk server ini" : "Open SSH Terminal Shell for this server"}
                      >
                        <Terminal className="w-3 h-3" />
                        <span>Shell</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredSystemdServices.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-500">
                    <Terminal className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                    <p className="font-semibold text-white">
                      {isScanningSystemd 
                        ? (isId ? "Sedang memindai systemctl list-units via SSH..." : "Scanning systemctl list-units via SSH...")
                        : (isId ? "Belum ada data services active yang dimuat." : "No active systemd services data loaded.")}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      {isId ? (
                        <>Klik tombol <strong>Pindai / Segarkan Layanan</strong> di atas untuk menjalankan perintah <code className="text-emerald-400 font-mono">systemctl list-units --type=service --state=active</code> secara live via SSH.</>
                      ) : (
                        <>Click <strong>Scan / Refresh Services</strong> above to execute <code className="text-emerald-400 font-mono">systemctl list-units --type=service --state=active</code> live via SSH.</>
                      )}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredSystemdServices.length > 25 && (
          <div className="p-3.5 border-t border-[#30363d] bg-[#0d1117] flex items-center justify-between">
            <p className="text-xs text-slate-400">
              {isId 
                ? `Menampilkan ${(systemdPage - 1) * 25 + 1} hingga ${Math.min(systemdPage * 25, filteredSystemdServices.length)} dari ${filteredSystemdServices.length} layanan aktif`
                : `Showing ${(systemdPage - 1) * 25 + 1} to ${Math.min(systemdPage * 25, filteredSystemdServices.length)} of ${filteredSystemdServices.length} active services`}
            </p>

            <div className="flex items-center gap-1.5">
              <button
                disabled={systemdPage === 1}
                onClick={() => setSystemdPage(p => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-md text-xs font-semibold bg-[#21262d] hover:bg-[#30363d] disabled:opacity-40 disabled:pointer-events-none text-slate-300 border border-[#30363d] cursor-pointer"
              >
                {isId ? "Sebelumnya" : "Previous"}
              </button>
              <span className="text-xs font-mono font-bold text-white px-2">
                {systemdPage} / {Math.ceil(filteredSystemdServices.length / 25)}
              </span>
              <button
                disabled={systemdPage >= Math.ceil(filteredSystemdServices.length / 25)}
                onClick={() => setSystemdPage(p => p + 1)}
                className="px-3 py-1 rounded-md text-xs font-semibold bg-[#21262d] hover:bg-[#30363d] disabled:opacity-40 disabled:pointer-events-none text-slate-300 border border-[#30363d] cursor-pointer"
              >
                {isId ? "Berikutnya" : "Next"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
