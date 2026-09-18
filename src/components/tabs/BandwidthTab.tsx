import React from "react";
import { Server, BandwidthTestResult } from "../../types";
import { 
  Globe, 
  Server as ServerIcon, 
  RefreshCw, 
  Download, 
  Activity, 
  Signal, 
  Zap, 
  Radio
} from "lucide-react";

export interface BandwidthTabProps {
  servers: Server[];
  bandwidthTab: "internet" | "local";
  setBandwidthTab: (tab: "internet" | "local") => void;
  bandwidthHistory: BandwidthTestResult[];
  handleRunInternetSpeedtest: () => void;
  isRunningInternetTest: boolean;
  selectedLocalSourceIp: string;
  setSelectedLocalSourceIp: (ip: string) => void;
  selectedLocalTargetIp: string;
  setSelectedLocalTargetIp: (ip: string) => void;
  handleRunLocalSpeedtest: () => void;
  isRunningLocalTest: boolean;
}

export const BandwidthTab: React.FC<BandwidthTabProps> = ({
  servers,
  bandwidthTab,
  setBandwidthTab,
  bandwidthHistory,
  handleRunInternetSpeedtest,
  isRunningInternetTest,
  selectedLocalSourceIp,
  setSelectedLocalSourceIp,
  selectedLocalTargetIp,
  setSelectedLocalTargetIp,
  handleRunLocalSpeedtest,
  isRunningLocalTest
}) => {
  const safeHistory = Array.isArray(bandwidthHistory) ? bandwidthHistory : [];

  return (
    <div id="tab-bandwidth-content" className="space-y-6">
      {/* Top Navigation Sub-Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setBandwidthTab("internet")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 border ${
              bandwidthTab === "internet"
                ? "bg-blue-600/15 text-blue-300 border-blue-500/30 shadow-lg shadow-blue-500/10"
                : "bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800/40"
            }`}
          >
            <Globe className="w-4 h-4 text-blue-400" />
            <span>Internet Bandwidth (WAN)</span>
          </button>
          <button
            onClick={() => setBandwidthTab("local")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 border ${
              bandwidthTab === "local"
                ? "bg-blue-600/15 text-blue-300 border-blue-500/30 shadow-lg shadow-blue-500/10"
                : "bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800/40"
            }`}
          >
            <ServerIcon className="w-4 h-4 text-blue-400" />
            <span>Local Node Bandwidth (LAN)</span>
          </button>
        </div>

        {/* Action Button */}
        {bandwidthTab === "internet" && (
          <button
            onClick={handleRunInternetSpeedtest}
            disabled={isRunningInternetTest}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 !text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRunningInternetTest ? "animate-spin" : ""}`} />
            {isRunningInternetTest ? "Testing WAN Speed..." : "Run Internet Speed Test"}
          </button>
        )}
      </div>

      {/* TAB 1: INTERNET BANDWIDTH */}
      {bandwidthTab === "internet" && (
        <div className="space-y-6">
          {/* Meter Cards */}
          {(() => {
            const latestInternet = safeHistory.find(b => b.type === "internet");
            const downloadVal = latestInternet ? latestInternet.downloadMbps : 0;
            const uploadVal = latestInternet ? latestInternet.uploadMbps : 0;
            const pingVal = latestInternet ? latestInternet.pingMs : 0;
            const jitterVal = latestInternet ? (latestInternet.jitterMs ?? 0) : 0;
            const ispVal = latestInternet ? (latestInternet.isp || "Local Network") : "Not Tested";
            const ipVal = latestInternet ? (latestInternet.clientIp || "-") : "-";
            const lastTestVal = latestInternet ? new Date(latestInternet.timestamp).toLocaleTimeString("id-ID") : "-";

            return (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Download */}
                <div className="bg-[#161b22] p-5 rounded-xl border border-[#30363d] relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-3 opacity-10 text-blue-400">
                    <Download className="w-16 h-16" />
                  </div>
                  <span className="text-xs font-bold text-white uppercase tracking-wider block">Download Speed</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl font-extrabold text-blue-400 font-mono">
                      {downloadVal}
                    </span>
                    <span className="text-sm font-semibold text-slate-400">Mbps</span>
                  </div>
                  <div className="mt-3 w-full bg-[#30363d] h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-400 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${Math.min(100, (downloadVal / 150) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-2 block font-mono">WAN Downstream Throughput</span>
                </div>

                {/* Upload */}
                <div className="bg-slate-900/60 p-5 rounded-2xl border border-blue-500/20 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-3 opacity-10 text-blue-400">
                    <Activity className="w-16 h-16" />
                  </div>
                  <span className="text-xs font-bold text-white uppercase tracking-wider block">Upload Speed</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl font-extrabold text-blue-400 font-mono">
                      {uploadVal}
                    </span>
                    <span className="text-sm font-semibold text-slate-400">Mbps</span>
                  </div>
                  <div className="mt-3 w-full bg-[#30363d] h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-400 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${Math.min(100, (uploadVal / 100) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-2 block font-mono">WAN Upstream Throughput</span>
                </div>

                {/* Latency Ping */}
                <div className="bg-[#161b22] p-5 rounded-xl border border-[#30363d] relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-3 opacity-10 text-blue-400">
                    <Signal className="w-16 h-16" />
                  </div>
                  <span className="text-xs font-bold text-white uppercase tracking-wider block">Latency (RTT)</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl font-extrabold text-blue-400 font-mono">
                      {pingVal}
                    </span>
                    <span className="text-sm font-semibold text-slate-400">ms</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400">
                    <span>Jitter: <strong className="text-slate-200">{jitterVal} ms</strong></span>
                    <span className={latestInternet ? "text-blue-400 font-semibold" : "text-slate-500 font-semibold"}>
                      {latestInternet ? "● Excellent" : "● Not Tested"}
                    </span>
                  </div>
                </div>

                {/* Network / ISP Info */}
                <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-bold text-white uppercase tracking-wider block">Gateway / ISP</span>
                    <div className="mt-2 text-sm font-bold text-slate-200 truncate">
                      {ispVal}
                    </div>
                    <div className="text-xs font-mono text-blue-400 mt-0.5">
                      IP: {ipVal}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-800/60 text-[10px] text-slate-500 font-mono">
                    Last test: {lastTestVal}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Historical Internet Speedtest Table */}
          <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-400" />
              <span>Internet Bandwidth Historical Telemetry (WAN)</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Test Timestamp</th>
                    <th className="py-2.5 px-3">Download (Mbps)</th>
                    <th className="py-2.5 px-3">Upload (Mbps)</th>
                    <th className="py-2.5 px-3">Ping Latency</th>
                    <th className="py-2.5 px-3">Gateway / ISP</th>
                    <th className="py-2.5 px-3 text-right">Link Quality</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {safeHistory
                    .filter(b => b.type === "internet")
                    .slice(0, 10)
                    .map((item) => (
                      <tr key={item.id} className="hover:bg-slate-900/30 transition-all font-sans">
                        <td className="py-3 px-3 font-mono text-slate-400">
                          {new Date(item.timestamp).toLocaleString("en-US")}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-400 text-sm">
                          ↓ {item.downloadMbps} Mbps
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-400 text-sm">
                          ↑ {item.uploadMbps} Mbps
                        </td>
                        <td className="py-3 px-3 font-mono text-blue-400">
                          {item.pingMs} ms
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-200">{item.isp || "WAN"}</div>
                          <div className="text-[10px] font-mono text-slate-500">{item.clientIp}</div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full text-[10px] font-bold">
                            OPTIMAL
                          </span>
                        </td>
                      </tr>
                    ))}

                  {safeHistory.filter(b => b.type === "internet").length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500 italic">
                        No internet speed test history. Click "Run Internet Speed Test" above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LOCAL SERVER BANDWIDTH (LAN PROBING) */}
      {bandwidthTab === "local" && (
        <div className="space-y-6">
          {/* Quick Trigger Card */}
          <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-blue-400" />
                <span>Internal Node Bandwidth Diagnostics (LAN Throughput)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Select source and target cluster nodes across the local network to test internal SSH data transfer speeds (Throughput & RTT).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <select
                value={selectedLocalSourceIp}
                onChange={(e) => setSelectedLocalSourceIp(e.target.value)}
                className="bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer min-w-[160px]"
              >
                <option value="192.168.6.91">Monitoring Host (192.168.6.91)</option>
                {servers.filter(s => !s.isInactive && s.status === "online").map((s) => (
                  <option key={s.id} value={s.ip}>
                    {s.name} ({s.ip})
                  </option>
                ))}
              </select>

              <span className="text-slate-500 text-xs">➔</span>

              <select
                value={selectedLocalTargetIp}
                onChange={(e) => setSelectedLocalTargetIp(e.target.value)}
                className="bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer min-w-[160px]"
              >
                <option value="">-- Select Target Node --</option>
                {servers.filter(s => !s.isInactive && s.status === "online").map((s) => (
                  <option key={s.id} value={s.ip}>
                    {s.name} ({s.ip})
                  </option>
                ))}
              </select>

              <button
                onClick={handleRunLocalSpeedtest}
                disabled={!selectedLocalTargetIp || isRunningLocalTest}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 !text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Activity className={`w-4 h-4 ${isRunningLocalTest ? "animate-spin" : ""}`} />
                {isRunningLocalTest ? "Testing LAN..." : "Run LAN Speedtest"}
              </button>
            </div>
          </div>

          {/* Local Node Table */}
          <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ServerIcon className="w-4 h-4 text-blue-400" />
                <span>Local Network Throughput Test Results (LAN)</span>
              </h3>
              <span className="text-xs text-slate-500 font-mono">
                {safeHistory.filter(b => b.type === "local").length} Records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Source Node</th>
                    <th className="py-2.5 px-3">Target Node</th>
                    <th className="py-2.5 px-3">Download Throughput</th>
                    <th className="py-2.5 px-3">Upload Throughput</th>
                    <th className="py-2.5 px-3">LAN RTT Ping</th>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {safeHistory
                    .filter(b => b.type === "local")
                    .map((item) => (
                      <tr key={item.id} className="hover:bg-slate-900/30 transition-all font-sans">
                        <td className="py-3 px-3 font-semibold text-white">
                          <div>{item.clientName || "Monitoring Host"}</div>
                          <div className="text-[10px] font-mono text-slate-500">{item.clientIp}</div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-white">
                          <div>{item.targetName || item.isp || "Target Node"}</div>
                          <div className="text-[10px] font-mono text-slate-500">{item.targetIp || "-"}</div>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-400 text-sm">
                          ↓ {item.downloadMbps} Mbps
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-400 text-sm">
                          ↑ {item.uploadMbps} Mbps
                        </td>
                        <td className="py-3 px-3 font-mono text-blue-400">
                          {item.pingMs} ms
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-500 text-[11px]">
                          {new Date(item.timestamp).toLocaleString("en-US")}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            item.status === "completed" || !item.status
                              ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                              : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          }`}>
                            {item.status === "completed" || !item.status ? "COMPLETED" : item.status}
                          </span>
                        </td>
                      </tr>
                    ))}

                  {safeHistory.filter(b => b.type === "local").length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 italic font-sans">
                        No local bandwidth tests recorded. Select a target node and click "Run LAN Speedtest".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
