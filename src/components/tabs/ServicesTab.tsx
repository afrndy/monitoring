import React from "react";
import { Server } from "../../types";
import { Server as ServerIcon, RefreshCw } from "lucide-react";
import { useLanguage } from "../../i18n";

export interface ServicesTabProps {
  servers: Server[];
  services: any[];
  selectedServiceFilterServer: string;
  setSelectedServiceFilterServer: (id: string) => void;
  isScanningServices: boolean;
  handleScanRealServices: () => void;
  currentLanguage?: string;
}

export const ServicesTab: React.FC<ServicesTabProps> = ({
  servers,
  services,
  selectedServiceFilterServer,
  setSelectedServiceFilterServer,
  isScanningServices,
  handleScanRealServices,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const connectedServers = servers.filter(srv => !srv.isInactive && (srv.status === "online" || srv.status === "warning"));
  const connectedServerIds = new Set(connectedServers.map(s => s.id));

  const filteredServices = services.filter(svc => {
    if (selectedServiceFilterServer === "all") {
      if (!svc.serverId) return true;
      return connectedServerIds.has(svc.serverId) || connectedServers.some(s => s.name.toLowerCase().includes((svc.serverName || "").toLowerCase()) || s.ip.includes(svc.serverName || ""));
    }

    const matchServer = servers.find(s => s.id === selectedServiceFilterServer);
    if (!matchServer) return true;

    return svc.serverId === matchServer.id || 
      (svc.serverName || "").toLowerCase().includes(matchServer.name.toLowerCase()) ||
      (svc.serverIp || "").includes(matchServer.ip.split(":")[0]) ||
      (svc.serverName || "").includes(matchServer.ip.split(":")[0]);
  });

  return (
    <div id="tab-services-content" className="space-y-6">
      <div className="space-y-4">
        <div className="bg-[#141416] p-4 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
              <ServerIcon className="w-3.5 h-3.5 text-blue-400" />
              {isId ? `Filter Layanan (${connectedServers.length} Server Terkoneksi):` : `Filter Services (${connectedServers.length} Connected Servers):`}
            </span>
            <div className="flex items-center gap-3">
              {selectedServiceFilterServer !== "all" && (
                <button
                  onClick={() => setSelectedServiceFilterServer("all")}
                  className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
                >
                  {isId ? "Reset Filter" : "Reset Filter"}
                </button>
              )}
              <button 
                onClick={handleScanRealServices}
                disabled={isScanningServices}
                className="bg-blue-600 hover:bg-blue-500 !text-white px-3.5 py-1.5 rounded-xl flex items-center justify-center gap-2 font-semibold text-xs shadow-lg shadow-blue-500/20 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                title={isId ? "Pindai Status Layanan Langsung via SSH" : "Scan Live Service States via SSH"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanningServices ? "animate-spin" : ""}`} />
                {isScanningServices ? (isId ? "Memindai SSH..." : "Scanning SSH...") : (isId ? "Pindai Layanan (SSH)" : "Scan Services (SSH)")}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-h-40 overflow-y-auto pr-1 py-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
            <button
              onClick={() => setSelectedServiceFilterServer("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border shrink-0 flex items-center gap-2 cursor-pointer ${
                selectedServiceFilterServer === "all"
                  ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20"
                  : "bg-slate-900/90 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700"
              }`}
            >
              <span>{isId ? "Semua Server Terkoneksi" : "All Connected Servers"}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold leading-none ${
                selectedServiceFilterServer === "all"
                  ? "bg-black/30 text-white border border-white/20"
                  : "bg-slate-800 text-slate-300 border border-slate-700"
              }`}>
                {filteredServices.length}
              </span>
            </button>

            {connectedServers.map((srv) => {
              const isSelected = selectedServiceFilterServer === srv.id;
              const srvSvcCount = services.filter(s => 
                s.serverId === srv.id || 
                (s.serverName || "").toLowerCase().includes(srv.name.toLowerCase()) || 
                (s.serverIp || "").includes(srv.ip.split(":")[0]) ||
                (s.serverName || "").includes(srv.ip.split(":")[0])
              ).length;

              return (
                <button
                  key={srv.id}
                  onClick={() => setSelectedServiceFilterServer(isSelected ? "all" : srv.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border shrink-0 flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20 font-bold scale-[1.02]"
                      : "bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700 hover:bg-slate-800/60"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                  <span>{srv.name}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    isSelected 
                      ? "bg-black/30 text-blue-100 border-white/20" 
                      : "text-slate-400 bg-slate-800/80 border-slate-700/60"
                  }`}>
                    {srv.ip.split(":")[0]}
                  </span>
                  {srvSvcCount > 0 && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-mono font-bold leading-none ${
                      isSelected 
                        ? "bg-black/30 text-white border border-white/20" 
                        : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                    }`}>
                      {srvSvcCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Services List Table */}
        <div className="bg-[#141416] rounded-3xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="px-6 py-4 border-b border-slate-800/80 bg-slate-900/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-400"></div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                {isId ? `Status Layanan Systemd (${filteredServices.length} Layanan Terpantau)` : `Systemd Services Status (${filteredServices.length} Tracked Services)`}
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {isId ? "Telemetri Langsung SSH" : "Live SSH Telemetry"}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/60 text-[11px] font-mono font-bold text-slate-400 border-b border-slate-800 uppercase tracking-wider">
                  <th className="py-3.5 px-5">{isId ? "STATUS" : "STATUS"}</th>
                  <th className="py-3.5 px-5">{isId ? "UNIT LAYANAN SYSTEMD" : "SYSTEMD SERVICE UNIT"}</th>
                  <th className="py-3.5 px-5">{isId ? "DESKRIPSI / PERAN LAYANAN" : "DESCRIPTION / SERVICE ROLE"}</th>
                  <th className="py-3.5 px-5">{isId ? "HOST SERVER TARGET" : "TARGET HOST SERVER"}</th>
                  <th className="py-3.5 px-5 text-right">{isId ? "TERAKHIR DIPERIKSA" : "LAST CHECKED"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs font-medium">
                {filteredServices.map((svc) => {
                  const status = (svc.status || svc.active || "active").toLowerCase();
                  const isRunning = status === "active" || status === "running";
                  return (
                    <tr key={svc.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          isRunning ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                          status === "failed" ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" :
                          "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? "bg-blue-400" : "bg-rose-400 animate-pulse"}`}></span>
                          {isRunning ? (isId ? "BERJALAN" : "RUNNING") : status === "failed" ? (isId ? "GAGAL" : "FAILED") : status} ({svc.subState || "running"})
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap font-mono font-bold text-white">
                        {svc.serviceName || svc.unit}
                      </td>
                      <td className="py-3.5 px-5 text-slate-300 max-w-xs truncate" title={svc.description || svc.name}>
                        {svc.description || svc.name}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <ServerIcon className="w-3.5 h-3.5 text-blue-400" />
                          <span className="font-semibold text-slate-200">{svc.serverName || svc.serverIp || (isId ? "Node Kluster" : "Cluster Node")}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right font-mono text-slate-400 text-[11px]">
                        {svc.lastChecked ? new Date(svc.lastChecked).toLocaleTimeString(isId ? "id-ID" : "en-US") : (isId ? "Baru Saja" : "Just Now")}
                      </td>
                    </tr>
                  );
                })}
                {filteredServices.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-slate-500">
                      {isId 
                        ? 'Belum ada layanan yang terpindai di server ini. Klik "Pindai Layanan (SSH)" untuk memeriksa status daemon secara langsung.'
                        : 'No services scanned on this connected server. Click "Scan Services (SSH)" to probe live daemon states.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
