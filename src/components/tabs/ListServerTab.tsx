import React from "react";
import { Server } from "../../types";
import { Search, Plus, Pencil, Trash2 } from "lucide-react";

export interface ListServerTabProps {
  servers: Server[];
  listServerSearchQuery: string;
  setListServerSearchQuery: (q: string) => void;
  listServerStatusFilter: "all" | "online" | "offline" | "warning";
  setListServerStatusFilter: (status: "all" | "online" | "offline" | "warning") => void;
  onOpenAddServer: () => void;
  onOpenEditServer: (server: Server) => void;
  onDeleteServer: (server: Server) => void;
}

export const ListServerTab: React.FC<ListServerTabProps> = ({
  servers,
  listServerSearchQuery,
  setListServerSearchQuery,
  listServerStatusFilter,
  setListServerStatusFilter,
  onOpenAddServer,
  onOpenEditServer,
  onDeleteServer
}) => {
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
      {/* Search & Filter Header Bar */}
      <div className="bg-[#161b22] p-5 rounded-3xl border border-slate-800 space-y-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Search servers by name, IP, or cluster group..."
              value={listServerSearchQuery || ""}
              onChange={(e) => setListServerSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono"
            />
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenAddServer}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-blue-500/20 cursor-pointer transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Server Node
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          <span className="text-xs font-bold text-slate-400 font-mono mr-2">Status Filter:</span>
          <button
            onClick={() => setListServerStatusFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all ${
              listServerStatusFilter === "all"
                ? "bg-blue-600 text-white shadow-md"
                : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            All ({servers.filter(s => !s.isInactive).length})
          </button>
          <button
            onClick={() => setListServerStatusFilter("online")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "online"
                ? "bg-emerald-600 text-white shadow-md"
                : "bg-slate-900 text-emerald-400 hover:bg-emerald-950/40 border border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            Online ({servers.filter(s => !s.isInactive && s.status === "online").length})
          </button>
          <button
            onClick={() => setListServerStatusFilter("offline")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "offline"
                ? "bg-rose-600 text-white shadow-md"
                : "bg-slate-900 text-rose-400 hover:bg-rose-950/40 border border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            Offline ({servers.filter(s => !s.isInactive && s.status === "offline").length})
          </button>
          <button
            onClick={() => setListServerStatusFilter("warning")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-all flex items-center gap-1.5 ${
              listServerStatusFilter === "warning"
                ? "bg-amber-600 text-white shadow-md"
                : "bg-slate-900 text-amber-400 hover:bg-amber-950/40 border border-slate-800"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            Warning ({servers.filter(s => !s.isInactive && s.status === "warning").length})
          </button>
        </div>
      </div>

      {/* List Server Table View */}
      <div className="bg-[#161b22] rounded-3xl border border-slate-800 overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-800/80 bg-slate-900/60 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
            Registered Server Inventory ({listServersFiltered.length} Nodes)
          </h3>
          <span className="text-xs font-mono text-slate-400">Real-time Telemetry Polling</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/70 text-[11px] font-mono font-bold text-slate-400 border-b border-slate-800 uppercase tracking-wider">
                <th className="py-3.5 px-4 text-center w-12">NO</th>
                <th className="py-3.5 px-5">SERVER NAME & IP</th>
                <th className="py-3.5 px-4">CLUSTER GROUP</th>
                <th className="py-3.5 px-4">MONITORING</th>
                <th className="py-3.5 px-4">STATUS</th>
                <th className="py-3.5 px-4">LATENCY & SLA</th>
                <th className="py-3.5 px-5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-medium">
              {listServersFiltered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 font-mono text-xs">
                    No servers matching your search or filter criteria.
                  </td>
                </tr>
              ) : (
                listServersFiltered.map((srv, idx) => (
                  <tr key={srv.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 text-center font-mono text-slate-400 font-bold">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-bold text-white text-sm">{srv.name}</div>
                      <div className="text-xs font-mono text-slate-400">{srv.ip.split(":")[0]}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                        {srv.group || "SERVERS"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-300">
                      <span className="uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[10px]">
                        {srv.monitoringType || "PING"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        srv.status === "online" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                        srv.status === "warning" ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" :
                        "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          srv.status === "online" ? "bg-emerald-400" :
                          srv.status === "warning" ? "bg-amber-400" :
                          "bg-rose-500"
                        }`}></span>
                        {srv.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-300">
                      <span className="text-emerald-400 font-bold">{srv.latency || 0.8} ms</span> <span className="text-slate-500">|</span> <span className="text-slate-300">SLA {srv.sla || 100}%</span>
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap text-right space-x-2">
                      <button
                        onClick={() => onOpenEditServer(srv)}
                        className="p-1.5 action-btn-edit rounded-xl cursor-pointer shadow-sm"
                        title="Edit Server"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteServer(srv)}
                        className="p-1.5 action-btn-delete rounded-xl cursor-pointer shadow-sm"
                        title="Delete Server"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
