import React, { useState } from "react";
import { Server } from "../../types";
import { 
  Search, 
  Plus, 
  Pencil, 
  Trash2, 
  Terminal, 
  Copy, 
  Check, 
  KeyRound, 
  ShieldCheck, 
  Server as ServerIcon,
  Activity
} from "lucide-react";

export interface ListServerTabProps {
  servers: Server[];
  listServerSearchQuery: string;
  setListServerSearchQuery: (q: string) => void;
  listServerStatusFilter: "all" | "online" | "offline" | "warning";
  setListServerStatusFilter: (status: "all" | "online" | "offline" | "warning") => void;
  onOpenAddServer: () => void;
  onOpenEditServer: (server: Server) => void;
  onDeleteServer: (server: Server) => void;
  onOpenTerminal?: (server: Server) => void;
}

export const ListServerTab: React.FC<ListServerTabProps> = ({
  servers,
  listServerSearchQuery,
  setListServerSearchQuery,
  listServerStatusFilter,
  setListServerStatusFilter,
  onOpenAddServer,
  onOpenEditServer,
  onDeleteServer,
  onOpenTerminal
}) => {
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  const setupScript = `sudo useradd -m -s /bin/bash monitoring && echo "monitoring:monitoring" | sudo chpasswd && sudo usermod -aG sudo,wheel monitoring 2>/dev/null; echo "monitoring ALL=(ALL) NOPASSWD:ALL" | sudo tee /etc/sudoers.d/monitoring >/dev/null && sudo chmod 0440 /etc/sudoers.d/monitoring`;

  const handleCopyScript = () => {
    navigator.clipboard.writeText(setupScript);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const listServersFiltered = servers.filter(s => {
    if (s.isInactive) return false;
    if (listServerStatusFilter !== "all" && s.status !== listServerStatusFilter) return false;
    if (listServerSearchQuery) {
      const q = listServerSearchQuery.toLowerCase();
      const matchName = s.name.toLowerCase().includes(q);
      const matchIp = s.ip.toLowerCase().includes(q);
      const matchGroup = s.group ? s.group.toLowerCase().includes(q) : false;
      return matchName || matchIp || matchGroup;
    }
    return true;
  });

  return (
    <div id="tab-list-server-content" className="space-y-6">
      {/* 1. SETUP SCRIPT USER MONITORING (PALING ATAS) */}
      <div className="bg-white dark:bg-[#141416] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Script Pembuatan User Monitoring (Linux Ubuntu / Debian / RHEL / CentOS)
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-bold">
                  Quick Setup
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Jalankan script satu baris di bawah ini pada terminal server target (via root/sudo) untuk mengizinkan telemetri, layanan, cronjob, dan akses SSH ServerGuard.
              </p>
            </div>
          </div>

          <button
            onClick={handleCopyScript}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all active:scale-95 cursor-pointer shrink-0 self-start sm:self-auto"
            title="Copy Script ke Clipboard"
          >
            {copiedScript ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            <span>{copiedScript ? "Tersalin ke Clipboard!" : "Copy Script"}</span>
          </button>
        </div>

        {/* Command Script Container */}
        <div className="relative group">
          <div className="bg-slate-900 dark:bg-[#0c0c0e] text-amber-300 dark:text-amber-200/90 font-mono text-xs p-3.5 rounded-xl border border-slate-800 overflow-x-auto shadow-inner select-all leading-relaxed whitespace-pre-wrap break-all">
            {setupScript}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Default Auth:</span>
            <span>Username: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-bold font-mono">monitoring</code></span>
            <span>Password: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-bold font-mono">monitoring</code></span>
          </div>
          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Akses NOPASSWD sudoers otomatis dikonfigurasi
          </span>
        </div>
      </div>

      {/* 2. SEARCH & FILTER HEADER BAR */}
      <div className="bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Search servers by name, IP, or cluster group..."
              value={listServerSearchQuery || ""}
              onChange={(e) => setListServerSearchQuery(e.target.value)}
              className="w-full bg-slate-100 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono transition-colors"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenAddServer}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md shadow-blue-500/20 cursor-pointer transition-all flex items-center gap-2 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Add Server Node
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono mr-2">Status Filter:</span>
          <button
            onClick={() => setListServerStatusFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all ${
              listServerStatusFilter === "all"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-800"
            }`}
          >
            All ({servers.filter(s => !s.isInactive).length})
          </button>
          <button
            onClick={() => setListServerStatusFilter("online")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "online"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Online ({servers.filter(s => !s.isInactive && s.status === "online").length})
          </button>
          <button
            onClick={() => setListServerStatusFilter("offline")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "offline"
                ? "bg-rose-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            Offline ({servers.filter(s => !s.isInactive && s.status === "offline").length})
          </button>
          <button
            onClick={() => setListServerStatusFilter("warning")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "warning"
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-900 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            Warning ({servers.filter(s => !s.isInactive && s.status === "warning").length})
          </button>
        </div>
      </div>

      {/* 3. REGISTERED SERVER INVENTORY TABLE */}
      <div className="bg-white dark:bg-[#141416] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition-colors">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ServerIcon className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
              Registered Server Inventory ({listServersFiltered.length} Nodes)
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Real-time Telemetry Polling</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/70 text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider">
                <th className="py-3.5 px-4 text-center w-12">NO</th>
                <th className="py-3.5 px-5">SERVER NAME & IP</th>
                <th className="py-3.5 px-4">CLUSTER GROUP</th>
                <th className="py-3.5 px-4">MONITORING</th>
                <th className="py-3.5 px-4">STATUS</th>
                <th className="py-3.5 px-4">LATENCY & SLA</th>
                <th className="py-3.5 px-5 text-right">ACTIONS & SSH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs font-medium">
              {listServersFiltered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 font-mono text-xs">
                    No servers matching your search or filter criteria.
                  </td>
                </tr>
              ) : (
                listServersFiltered.map((srv, idx) => (
                  <tr key={srv.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 text-center font-mono text-slate-400 font-bold">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white text-sm">{srv.name}</div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">{srv.ip.split(":")[0]}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20">
                        {srv.group || "SERVERS"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <span className="uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px]">
                        {srv.monitoringType || "PING"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        srv.status === "online" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" :
                        srv.status === "warning" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" :
                        "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          srv.status === "online" ? "bg-emerald-500 animate-pulse" :
                          srv.status === "warning" ? "bg-amber-500" :
                          "bg-rose-500"
                        }`}></span>
                        {srv.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">{srv.latency || 0.8} ms</span> <span className="text-slate-300 dark:text-slate-600">|</span> <span className="text-slate-600 dark:text-slate-300">SLA {srv.sla || 100}%</span>
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* SSH Login / Terminal Button */}
                        {onOpenTerminal && (
                          <button
                            onClick={() => onOpenTerminal(srv)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
                            title="Buka Web SSH Terminal untuk server ini"
                          >
                            <Terminal className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                            <span>SSH Login</span>
                          </button>
                        )}

                        {/* Edit Server Button */}
                        <button
                          onClick={() => onOpenEditServer(srv)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer shadow-sm transition-all"
                          title="Edit Server"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Server Button */}
                        <button
                          onClick={() => onDeleteServer(srv)}
                          className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl border border-rose-500/20 cursor-pointer shadow-sm transition-all"
                          title="Delete Server"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
