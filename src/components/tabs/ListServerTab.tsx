import React, { useState, useMemo } from "react";
import { Server } from "../../types";
import { useLanguage } from "../../i18n";
import { 
  Search, 
  Terminal, 
  Copy, 
  Check, 
  KeyRound, 
  ShieldCheck, 
  Server as ServerIcon,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from "lucide-react";

export interface ListServerTabProps {
  servers: Server[];
  listServerSearchQuery: string;
  setListServerSearchQuery: (q: string) => void;
  listServerStatusFilter: "all" | "online" | "offline" | "warning";
  setListServerStatusFilter: (status: "all" | "online" | "offline" | "warning") => void;
  onOpenAddServer?: () => void;
  onOpenEditServer?: (server: Server) => void;
  onDeleteServer?: (server: Server) => void;
  onOpenSshLogin?: (server: Server) => void;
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
  onOpenSshLogin,
  onOpenTerminal
}) => {
  const { t } = useLanguage();
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [statusSortOrder, setStatusSortOrder] = useState<"none" | "connected_first" | "not_connected_first">("none");

  const setupScript = `sudo useradd -m -s /bin/bash monitoring && echo "monitoring:monitoring" | sudo chpasswd && sudo usermod -aG sudo,wheel monitoring 2>/dev/null; echo "monitoring ALL=(ALL) NOPASSWD:ALL" | sudo tee /etc/sudoers.d/monitoring >/dev/null && sudo chmod 0440 /etc/sudoers.d/monitoring`;

  const handleCopyScript = () => {
    navigator.clipboard.writeText(setupScript);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  // Helper to determine if server is authenticated & ready for remote operations
  const isServerSshConnected = (s: Server): boolean => {
    if (s.isInactive) return false;
    const hasUser = Boolean(s.details?.sshUsername || s.details?.sshUser || s.credentials?.username);
    const hasPass = Boolean(s.details?.sshPassword || s.details?.sshPass || s.credentials?.password);
    return hasUser && hasPass;
  };

  const activeServers = useMemo(() => {
    return servers.filter(s => !s.isInactive);
  }, [servers]);

  const connectedCount = useMemo(() => {
    return activeServers.filter(isServerSshConnected).length;
  }, [activeServers]);

  const notConnectedCount = useMemo(() => {
    return activeServers.filter(s => !isServerSshConnected(s)).length;
  }, [activeServers]);

  const listServersFiltered = useMemo(() => {
    return activeServers.filter(s => {
      const isConnected = isServerSshConnected(s);
      if (listServerStatusFilter === "online" && !isConnected) return false;
      if (listServerStatusFilter === "offline" && isConnected) return false;

      if (listServerSearchQuery) {
        const q = listServerSearchQuery.toLowerCase();
        const matchName = s.name.toLowerCase().includes(q);
        const matchIp = s.ip.toLowerCase().includes(q);
        const matchGroup = s.group ? s.group.toLowerCase().includes(q) : false;
        return matchName || matchIp || matchGroup;
      }
      return true;
    });
  }, [activeServers, listServerStatusFilter, listServerSearchQuery]);

  const sortedServers = useMemo(() => {
    if (statusSortOrder === "none") return listServersFiltered;
    return [...listServersFiltered].sort((a, b) => {
      const aConn = isServerSshConnected(a) ? 1 : 0;
      const bConn = isServerSshConnected(b) ? 1 : 0;
      if (statusSortOrder === "connected_first") {
        return bConn - aConn;
      } else {
        return aConn - bConn;
      }
    });
  }, [listServersFiltered, statusSortOrder]);

  const toggleStatusSort = () => {
    setStatusSortOrder(prev => {
      if (prev === "none") return "connected_first";
      if (prev === "connected_first") return "not_connected_first";
      return "none";
    });
  };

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
                {t("list_srv_setup_title", "Monitoring User Creation Script (Linux Ubuntu / Debian / RHEL / CentOS)")}
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-bold">
                  {t("list_srv_quick_setup", "Quick Setup")}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("list_srv_setup_desc", "Run the one-line script below on the target server terminal (via root/sudo) to grant telemetry, service, cronjob, and ServerGuard SSH access.")}
              </p>
            </div>
          </div>

          <button
            onClick={handleCopyScript}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all active:scale-95 cursor-pointer shrink-0 self-start sm:self-auto"
            title={t("list_srv_copy_script", "Copy Script")}
          >
            {copiedScript ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            <span>{copiedScript ? t("list_srv_copied", "Copied to Clipboard!") : t("list_srv_copy_script", "Copy Script")}</span>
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
            <span className="font-semibold text-slate-700 dark:text-slate-300">{t("list_srv_default_auth", "Default Auth:")}</span>
            <span>Username: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-bold font-mono">monitoring</code></span>
            <span>Password: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 font-bold font-mono">monitoring</code></span>
          </div>
          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> {t("list_srv_sudoers_note", "NOPASSWD sudoers access automatically configured")}
          </span>
        </div>
      </div>

      {/* 2. SEARCH & FILTER HEADER BAR */}
      <div className="bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder={t("list_srv_search_placeholder", "Search servers by name, IP, or cluster group...")}
              value={listServerSearchQuery || ""}
              onChange={(e) => setListServerSearchQuery(e.target.value)}
              className="w-full bg-slate-100 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono transition-colors"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          </div>

          {onOpenAddServer && (
            <button
              onClick={onOpenAddServer}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all active:scale-95 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <ServerIcon className="w-4 h-4" />
              <span>{t("add_server", "Tambah Server Baru")}</span>
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono mr-2">{t("list_srv_filter_status", "Status Filter:")}</span>
          <button
            onClick={() => setListServerStatusFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all ${
              listServerStatusFilter === "all"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t("list_srv_filter_all", "All")} ({activeServers.length})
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
            {t("list_srv_filter_connected", "Connected")} ({connectedCount})
          </button>
          <button
            onClick={() => setListServerStatusFilter("offline")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "offline"
                ? "bg-slate-600 text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-slate-400"></span>
            {t("list_srv_filter_not_connected", "Not Connected")} ({notConnectedCount})
          </button>
        </div>
      </div>

      {/* 3. REGISTERED SERVER INVENTORY TABLE */}
      <div className="bg-white dark:bg-[#141416] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition-colors">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ServerIcon className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider">
              {t("list_srv_inventory_title", "Registered Server Inventory")} ({sortedServers.length} Nodes)
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{t("list_srv_realtime_polling", "Real-time Telemetry Polling")}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/70 text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider">
                <th className="py-3.5 px-4 text-center w-12">{t("list_srv_th_no", "NO")}</th>
                <th className="py-3.5 px-5">{t("list_srv_th_name_ip", "SERVER NAME & IP")}</th>
                <th className="py-3.5 px-4">{t("list_srv_th_cluster", "CLUSTER GROUP")}</th>
                <th 
                  onClick={toggleStatusSort}
                  className="py-3.5 px-4 text-center w-36 cursor-pointer select-none text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors group"
                  title={t("list_srv_status_sort_title", "Click to sort: Connected First -> Not Connected First -> Default")}
                >
                  <div className="inline-flex items-center justify-center gap-1.5">
                    <span>{t("list_srv_th_status", "STATUS")}</span>
                    {statusSortOrder === "none" && (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 transition-colors" />
                    )}
                    {statusSortOrder === "connected_first" && (
                      <ArrowUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    )}
                    {statusSortOrder === "not_connected_first" && (
                      <ArrowDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                </th>
                <th className="py-3.5 px-5 text-right w-36">{t("list_srv_th_actions", "ACTIONS")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs font-medium">
              {sortedServers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 font-mono text-xs">
                    {t("list_srv_no_servers", "No servers matching your search or filter criteria.")}
                  </td>
                </tr>
              ) : (
                sortedServers.map((srv, idx) => {
                  const isConnected = isServerSshConnected(srv);

                  return (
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
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-center">
                        {isConnected ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            {t("list_srv_status_connected", "CONNECTED")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                            {t("list_srv_status_not_connected", "NOT CONNECTED")}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        {(onOpenSshLogin || onOpenTerminal) && (
                          <button
                            onClick={() => {
                              if (onOpenSshLogin) onOpenSshLogin(srv);
                              else if (onOpenTerminal) onOpenTerminal(srv);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/10 hover:bg-blue-600 text-blue-600 hover:text-white dark:bg-blue-500/15 dark:hover:bg-blue-500 dark:text-blue-400 dark:hover:text-white border border-blue-500/30 font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
                            title={t("list_srv_ssh_login_title", "Open Configuration & SSH Login Form")}
                          >
                            <Terminal className="w-3.5 h-3.5" />
                            <span>{t("list_srv_ssh_login", "SSH Login")}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
