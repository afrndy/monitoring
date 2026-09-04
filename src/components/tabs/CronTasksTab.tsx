import React, { useState } from "react";
import { Server, CronJob } from "../../types";
import { Server as ServerIcon, RefreshCw, Trash2, Play } from "lucide-react";

export interface CronTasksTabProps {
  servers: Server[];
  crons: CronJob[];
  isScanningCrons: boolean;
  onScanRealCrons: () => void;
  onDeleteCronJob: (id: string, name: string) => void;
  onTriggerCron: (id: string, name: string) => void;
}

export const CronTasksTab: React.FC<CronTasksTabProps> = ({
  servers,
  crons,
  isScanningCrons,
  onScanRealCrons,
  onDeleteCronJob,
  onTriggerCron
}) => {
  const [selectedCronFilterServer, setSelectedCronFilterServer] = useState<string>("all");

  const connectedServers = servers.filter(srv => {
    if (srv.isInactive) return false;
    const isConnected = srv.status === "online" || srv.status === "warning";
    const srvCronCount = crons.filter(c => 
      c.serverId === srv.id || 
      (c.serverName || "").toLowerCase().includes(srv.name.toLowerCase()) || 
      (c.serverName || "").includes(srv.ip.split(":")[0])
    ).length;
    return isConnected && srvCronCount > 0;
  });

  const connectedServerNames = new Set(connectedServers.map(s => s.name.toLowerCase()));
  const connectedServerIps = new Set(connectedServers.map(s => s.ip.split(":")[0]));
  const connectedServerIds = new Set(connectedServers.map(s => s.id));

  const filteredCrons = crons.filter(cron => {
    const isConnected = !cron.serverId || connectedServerIds.has(cron.serverId) ||
      connectedServerNames.has((cron.serverName || "").toLowerCase()) ||
      Array.from(connectedServerIps).some(ip => (cron.serverName || "").includes(ip));

    if (!isConnected) return false;

    if (selectedCronFilterServer === "all") return true;

    const matchServer = servers.find(s => s.id === selectedCronFilterServer);
    if (!matchServer) return true;

    return cron.serverId === matchServer.id || 
      (cron.serverName || "").toLowerCase().includes(matchServer.name.toLowerCase()) ||
      (cron.serverName || "").includes(matchServer.ip.split(":")[0]);
  });

  return (
    <div id="tab-crons-content" className="space-y-6">
      <div className="space-y-4">
        <div className="bg-[#141416] p-4 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
              <ServerIcon className="w-3.5 h-3.5 text-cyan-400" />
              Filter Cron Tasks ({connectedServers.length} Connected):
            </span>
            <div className="flex items-center gap-3">
              {selectedCronFilterServer !== "all" && (
                <button
                  onClick={() => setSelectedCronFilterServer("all")}
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 font-semibold underline cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
              <button 
                onClick={onScanRealCrons}
                disabled={isScanningCrons}
                className="bg-cyan-600 hover:bg-cyan-500 text-white px-3.5 py-1.5 rounded-xl flex items-center justify-center gap-2 font-semibold text-xs shadow-lg shadow-cyan-500/20 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                title="Scan Live Crontab via SSH"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanningCrons ? "animate-spin" : ""}`} />
                {isScanningCrons ? "Scanning SSH..." : "Scan Crontab (SSH)"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-h-40 overflow-y-auto pr-1 py-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
            <button
              onClick={() => setSelectedCronFilterServer("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border shrink-0 flex items-center gap-2 cursor-pointer ${
                selectedCronFilterServer === "all"
                  ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20"
                  : "bg-slate-900/90 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700"
              }`}
            >
              <span>All Connected Servers</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold leading-none ${
                selectedCronFilterServer === "all"
                  ? "bg-black/30 text-white border border-white/20"
                  : "bg-slate-800 text-slate-300 border border-slate-700"
              }`}>
                {crons.filter(c => !c.serverId || connectedServerIds.has(c.serverId) || connectedServerNames.has((c.serverName || "").toLowerCase()) || Array.from(connectedServerIps).some(ip => (c.serverName || "").includes(ip))).length}
              </span>
            </button>

            {connectedServers.map((srv) => {
              const isSelected = selectedCronFilterServer === srv.id;
              const srvCronCount = crons.filter(c => 
                c.serverId === srv.id || 
                (c.serverName || "").toLowerCase().includes(srv.name.toLowerCase()) || 
                (c.serverName || "").includes(srv.ip.split(":")[0])
              ).length;

              return (
                <button
                  key={srv.id}
                  onClick={() => setSelectedCronFilterServer(isSelected ? "all" : srv.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border shrink-0 flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20 font-bold scale-[1.02]"
                      : "bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700 hover:bg-slate-800/60"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span>{srv.name}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    isSelected 
                      ? "bg-black/30 text-blue-100 border-white/20" 
                      : "text-slate-400 bg-slate-800/80 border-slate-700/60"
                  }`}>
                    {srv.ip.split(":")[0]}
                  </span>
                  {srvCronCount > 0 && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-mono font-bold leading-none ${
                      isSelected 
                        ? "bg-black/30 text-white border border-white/20" 
                        : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                    }`}>
                      {srvCronCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cron Jobs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCrons.map((cron) => (
            <div key={cron.id} className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col justify-between gap-5">
              <div>
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-mono text-slate-500">{cron.schedule}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    cron.status === "success" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                    cron.status === "failed" ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" :
                    "bg-blue-500/10 text-blue-400 border border-blue-500/20 animate-pulse"
                  }`}>{cron.status}</span>
                </div>

                <h3 className="font-bold text-white text-base leading-tight">{cron.name}</h3>
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                  <ServerIcon className="w-3.5 h-3.5 text-blue-400" />
                  {cron.serverName}
                </p>

                <div className="mt-4 p-3 bg-black/40 rounded-xl border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Last Console Output:</span>
                  <pre className="text-[10px] font-mono text-slate-400 overflow-x-auto whitespace-pre-wrap max-h-20 no-scrollbar">
                    {cron.output}
                  </pre>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-800/60 text-xs mt-2">
                <div className="text-slate-500 font-mono">
                  Last: {cron.lastRun !== "Never" ? new Date(cron.lastRun).toLocaleTimeString() : "Never"}
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => onDeleteCronJob(cron.id, cron.name)}
                    className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/20 transition-all cursor-pointer text-[11px]"
                    title="Delete Cron Task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => onTriggerCron(cron.id, cron.name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1a1a1c] hover:bg-blue-500/10 text-slate-300 hover:text-blue-400 rounded-xl border border-slate-800 hover:border-blue-500/20 transition-all cursor-pointer text-[11px]"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Simulate Run
                  </button>
                </div>
              </div>
            </div>
          ))}
          {filteredCrons.length === 0 && (
            <div className="col-span-full text-center p-12 bg-slate-900/20 rounded-2xl border border-dashed border-slate-800 text-slate-500">
              No Cron tasks registered for this connected server.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
