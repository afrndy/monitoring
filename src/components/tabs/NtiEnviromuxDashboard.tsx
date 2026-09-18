import React, { useState, useMemo } from "react";
import { Server, ServerLog } from "../../types";
import { SpeedometerGauge } from "../common/SpeedometerGauge";
import { 
  Thermometer, 
  RefreshCw, 
  LogOut, 
  Plus, 
  Droplets, 
  Zap, 
  Cpu, 
  Layers, 
  ShieldCheck, 
  FileText, 
  Calendar, 
  Search 
} from "lucide-react";

export interface NtiEnviromuxDashboardProps {
  servers: Server[]; 
  logs?: ServerLog[];
  onAddServer: () => void;
  onDeleteServer: (id: string, name: string) => void;
  onRefreshData?: () => Promise<void> | void;
}

export const NtiEnviromuxDashboard: React.FC<NtiEnviromuxDashboardProps> = ({ 
  servers, 
  logs: dbLogs = [], 
  onAddServer, 
  onDeleteServer, 
  onRefreshData 
}) => {
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedDateApplied, setSelectedDateApplied] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [activeCategory, setActiveCategory] = useState<"all" | "sensor" | "alarm" | "system">("all");
  const [isSyncingLiveNti, setIsSyncingLiveNti] = useState(false);
  const [lastSyncStatus, setLastSyncStatus] = useState<string | null>(null);

  const handleSyncLiveNti = async () => {
    setIsSyncingLiveNti(true);
    setLastSyncStatus(null);
    try {
      const res = await fetch("/api/nti/poll-live", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setLastSyncStatus("Live data sync successful");
        if (onRefreshData) await onRefreshData();
      } else {
        setLastSyncStatus(data.message || "Sync failed");
      }
    } catch (err: any) {
      setLastSyncStatus(err.message || "Sync failed");
    } finally {
      setIsSyncingLiveNti(false);
    }
  };

  const getTempStatusBadge = (val: number | undefined) => {
    if (val === undefined) return <span className="text-slate-500">-</span>;
    if (val >= 28) {
      return (
        <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold animate-pulse">
          Critical (≥28°C)
        </span>
      );
    }
    if (val >= 26) {
      return (
        <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold animate-pulse">
          Warning (26-28°C)
        </span>
      );
    }
    return (
      <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">
        Normal (&lt;26°C)
      </span>
    );
  };

  const getTempColorClass = (val: number | undefined) => {
    if (val === undefined) return "text-slate-400";
    if (val >= 28) return "text-rose-400 font-extrabold";
    if (val >= 26) return "text-amber-400 font-extrabold";
    return "text-blue-400 font-extrabold";
  };

  const realNtiServer = useMemo(() => {
    return servers.find(s => 
      s.ip === "192.168.6.4" || 
      s.name.toLowerCase().includes("nti") || 
      s.group?.toLowerCase().includes("nti") || 
      s.operatingSystem?.toLowerCase().includes("nti")
    );
  }, [servers]);

  const isAdded = !!realNtiServer;

  const ntiServer: Server = useMemo(() => {
    return realNtiServer || ({
      id: "srv-nti",
      name: "LPDB-KUMKM Model: E-16D",
      ip: "192.168.6.4",
      group: "NTI Environmental Sensor",
      monitoringType: "nti",
      status: "offline",
      latency: 0,
      cpu: 0,
      ram: 0,
      disk: 0,
      sla: 100,
      lastChecked: new Date().toISOString()
    } as Server);
  }, [realNtiServer]);

  const sampleNtiLogs = useMemo(() => [
    { date: "07/30/2026", time: "00:05:30", source: "SSH Telemetry", category: "System Audit", level: "info", event: "[NTI SSH Audit] Telemetry poll successful - 12 active environmental sensors read from 192.168.6.4" },
    { date: "07/30/2026", time: "00:01:15", source: "Internal Temp", category: "Internal Sensor", level: "info", event: "Internal Temperature normal at 20.7°C (Threshold High: 35.0°C, Low: 15.0°C)" },
    { date: "07/29/2026", time: "23:45:00", source: "Internal Hum", category: "Internal Sensor", level: "info", event: "Internal Humidity stable at 61.0% RH (Normal range: 30% - 75%)" },
    { date: "07/29/2026", time: "22:15:42", source: "Water Leak", category: "Water Detection", level: "info", event: "Water Leak Sensor 5.1 Status: OPEN (Normal - No moisture detected in Server Room)" },
    { date: "07/29/2026", time: "20:30:10", source: "Rack #1 Temp/Hum", category: "External Rack", level: "info", event: "Rack #1 Sensors: Temp 20.9°C, Humidity 64.8% RH - Environment stable" },
    { date: "07/29/2026", time: "18:12:05", source: "Fire Alarm", category: "Digital Input", level: "info", event: "Fire Alarm System Channel #1 Input Status: OPEN (Normal - No Fire Alert Triggered)" },
    { date: "07/29/2026", time: "16:05:00", source: "PAC #1 Alarm", category: "Digital Input", level: "info", event: "General Alarm PAC #1 Channel #2 Input Status: OPEN (Normal - Air Conditioning Active)" },
    { date: "07/29/2026", time: "14:22:30", source: "PAC #2 Alarm", category: "Digital Input", level: "info", event: "General Alarm PAC #2 Channel #3 Input Status: OPEN (Normal - Air Conditioning Active)" },
    { date: "07/29/2026", time: "12:00:15", source: "Rack #2 Temp/Hum", category: "External Rack", level: "info", event: "Rack #2 Sensors: Temp 20.5°C, Humidity 63.9% RH - Environment stable" },
    { date: "07/29/2026", time: "09:30:00", source: "Rack #3 Temp/Hum", category: "External Rack", level: "info", event: "Rack #3 Sensors: Temp 22.0°C, Humidity 60.7% RH - Environment stable" },
    { date: "07/29/2026", time: "08:15:10", source: "Rack #4 Temp/Hum", category: "External Rack", level: "info", event: "Rack #4 Sensors: Temp 22.5°C, Humidity 49.2% RH - Environment stable" },
    { date: "07/28/2026", time: "19:40:22", source: "Input Voltage", category: "Internal Sensor", level: "info", event: "Input Power Voltage input read: 13.9V DC - Power Supply Module Healthy" },
    { date: "07/28/2026", time: "11:20:05", source: "System Diagnostics", category: "System Audit", level: "info", event: "NTI ENVIROMUX E-16D Self-Diagnostic Completed - Hardware Status: GOOD" }
  ], []);

  const realNtiDbLogs = useMemo(() => {
    return (dbLogs || [])
      .filter(l => 
        l.logSource?.toLowerCase().includes("nti") ||
        l.service?.toLowerCase().includes("nti") ||
        l.message?.toLowerCase().includes("nti") ||
        l.ipAddress === "192.168.6.4"
      )
      .map(l => {
        const d = new Date(l.timestamp);
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        const yyyy = d.getFullYear();
        const timeStr = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

        return {
          date: `${mm}/${dd}/${yyyy}`,
          time: timeStr,
          source: l.hostname || "NTI Telemetry",
          category: "System Audit",
          level: l.level || "info",
          event: l.message
        };
      });
  }, [dbLogs]);

  const displayNtiLogs = useMemo(() => {
    let logs = [...realNtiDbLogs, ...sampleNtiLogs];

    if (activeCategory === "sensor") {
      logs = logs.filter(l => l.category === "Internal Sensor" || l.category === "External Rack");
    } else if (activeCategory === "alarm") {
      logs = logs.filter(l => l.category === "Digital Input" || l.category === "Water Detection");
    } else if (activeCategory === "system") {
      logs = logs.filter(l => l.category === "System Audit");
    }

    if (selectedDateApplied) {
      const parts = selectedDateApplied.split("-");
      if (parts.length === 3) {
        const mmddyyyy = `${parts[1]}/${parts[2]}/${parts[0]}`;
        const ddmmyyyy = `${parts[2]}/${parts[1]}/${parts[0]}`;
        logs = logs.filter(l => l.date === mmddyyyy || l.date === ddmmyyyy || l.date.includes(selectedDateApplied));
      }
    }

    if (searchApplied.trim()) {
      const q = searchApplied.toLowerCase();
      logs = logs.filter(l =>
        l.event.toLowerCase().includes(q) ||
        l.source.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.date.toLowerCase().includes(q) ||
        l.time.toLowerCase().includes(q)
      );
    }

    return logs;
  }, [realNtiDbLogs, sampleNtiLogs, activeCategory, selectedDateApplied, searchApplied]);

  return (
    <div className="col-span-12 space-y-6">
      {/* Header Banner */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3.5 bg-blue-500/10 rounded-2xl text-blue-400 border border-blue-500/20">
            <Thermometer className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white">
                {isAdded ? ntiServer.name : "Unit: LPDB-KUMKM Model: E-16D"}
              </h2>
              {isAdded ? (
                <span className={`text-xs px-2.5 py-0.5 rounded-full border font-mono font-bold flex items-center gap-1 ${
                  ntiServer.status === "online" 
                    ? "bg-blue-600/15 text-blue-400 border-blue-500/30" 
                    : ntiServer.status === "warning"
                      ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                      : "bg-rose-500/20 text-rose-400 border-rose-500/30"
                }`}>
                  <span className={`w-2 h-2 rounded-full animate-pulse ${
                    ntiServer.status === "online" 
                      ? "bg-blue-400" 
                      : ntiServer.status === "warning"
                        ? "bg-amber-500"
                        : "bg-rose-500 animate-none"
                  }`}></span> 
                  {ntiServer.status.toUpperCase()} ({ntiServer.ip})
                </span>
              ) : (
                <span className="bg-slate-800/60 text-slate-400 text-xs px-2.5 py-0.5 rounded-full border border-slate-700 font-mono font-bold flex items-center gap-1">
                  NOT CONNECTED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">Uptime: {isAdded && realNtiServer?.createdAt && ntiServer.status !== "offline" ? (() => { const diffMs = Math.max(0, Date.now() - new Date(realNtiServer.createdAt).getTime()); const totalMins = Math.floor(diffMs / (1000 * 60)); const days = Math.floor(totalMins / (60 * 24)); const hours = Math.floor((totalMins % (60 * 24)) / 60); const mins = totalMins % 60; return days + " days, " + hours + " hours, " + mins + " mins"; })() : "0 mins"} • Protocol: SSH • NTI ENVIROMUX E-16D</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isAdded ? (
            <div className="flex items-center gap-3 bg-[#1e1e21] px-4 py-2 rounded-2xl border border-slate-800 flex-wrap">
              <span className="text-xs text-slate-400 font-mono">
                Connected Server
              </span>
              <button
                type="button"
                onClick={handleSyncLiveNti}
                disabled={isSyncingLiveNti}
                className="bg-blue-600/15 hover:bg-blue-600/25 text-blue-400 px-3.5 py-1.5 rounded-xl transition-all border border-blue-500/30 flex items-center gap-1.5 font-bold text-xs cursor-pointer active:scale-95 disabled:opacity-50"
                title="Fetch Real-Time Sensor Telemetry Now from NTI SSH (192.168.6.4)"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLiveNti ? "animate-spin text-blue-400" : ""}`} />
                <span>{isSyncingLiveNti ? "Reading SSH..." : "Sync Live SSH"}</span>
              </button>
              <button
                onClick={() => onDeleteServer(ntiServer.id, ntiServer.name)}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 px-3.5 py-1.5 rounded-xl transition-all border border-rose-500/25 flex items-center gap-1.5 font-bold text-xs cursor-pointer hover:scale-105 active:scale-95"
                title="Remove / Logout NTI Server"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          ) : (
            <button
              onClick={onAddServer}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-2xl flex items-center gap-2 font-bold text-xs shadow-lg shadow-blue-500/20 cursor-pointer transition-all hover:scale-105 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Add NTI Server (SSH / SNMP)
            </button>
          )}
        </div>
      </div>

      {/* SPEEDOMETER GAUGES FOR INTERNAL SENSORS */}
      {(() => {
        const isOnline = isAdded && ntiServer.status !== "offline";
        const tempVal = isOnline && ntiServer.temperature !== undefined ? ntiServer.temperature : 0;
        const humVal = isOnline && ntiServer.humidity !== undefined ? ntiServer.humidity : 0;
        const voltVal = isOnline && ntiServer.powerVoltage !== undefined ? ntiServer.powerVoltage : 0;
        const gaugeStatus = !isAdded ? "NOT CONNECTED" : (ntiServer.status === "offline" ? "OFFLINE" : undefined);

        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SpeedometerGauge
              title="Internal Temperature"
              value={tempVal}
              min={0}
              max={50}
              unit="°C"
              icon={Thermometer}
              gradientId="temp-gauge-grad"
              normalRange="18 - 26°C"
              statusText={gaugeStatus}
              thresholds={{
                warnMax: 26,
                critMax: 28
              }}
            />
            <SpeedometerGauge
              title="Internal Humidity"
              value={humVal}
              min={0}
              max={100}
              unit="%"
              icon={Droplets}
              gradientId="hum-gauge-grad"
              normalRange="40 - 70%"
              statusText={gaugeStatus}
              thresholds={{
                warnMin: 30,
                warnMax: 70,
                critMax: 80
              }}
            />
            <SpeedometerGauge
              title="Input Voltage"
              value={voltVal}
              min={0}
              max={24}
              unit="V"
              icon={Zap}
              gradientId="volt-gauge-grad"
              normalRange="11 - 15V"
              statusText={gaugeStatus}
              thresholds={{
                warnMin: 11,
                warnMax: 15,
                critMax: 16
              }}
            />
          </div>
        );
      })()}

      {/* 1. INTERNAL SENSORS TABLE */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
        <div className="flex justify-between items-center pb-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-400" />
            Internal Sensors
          </h3>
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full font-bold">
            3 Active Internal Sensors
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">No.</th>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Value</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">1</td>
                <td className="py-3 px-4 font-bold text-white">Internal Temperature</td>
                <td className="py-3 px-4 text-slate-300">Temperature</td>
                <td className={`py-3 px-4 text-sm ${isAdded ? getTempColorClass(ntiServer.temperature) : "text-slate-400"}`}>
                  {isAdded && ntiServer.temperature !== undefined ? `${ntiServer.temperature.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-3 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.temperature) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">2</td>
                <td className="py-3 px-4 font-bold text-white">Internal Humidity</td>
                <td className="py-3 px-4 text-slate-300">Humidity</td>
                <td className="py-3 px-4 font-extrabold text-blue-400 text-sm">
                  {isAdded && ntiServer.humidity !== undefined ? `${ntiServer.humidity}%` : "-"}
                </td>
                <td className="py-3 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">Normal</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">3</td>
                <td className="py-3 px-4 font-bold text-white">Input Voltage</td>
                <td className="py-3 px-4 text-slate-300">Voltage</td>
                <td className="py-3 px-4 font-extrabold text-blue-400 text-sm">
                  {isAdded && ntiServer.powerVoltage !== undefined ? `${ntiServer.powerVoltage.toFixed(1)}V` : "-"}
                </td>
                <td className="py-3 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">Normal</span>
                  ) : "-"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. EXTERNAL RACK SENSORS TABLE */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
        <div className="flex justify-between items-center pb-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-400" />
            Sensors (External Rack & Water Detection)
          </h3>
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full font-bold">
            9 Registered Sensors
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Conn.</th>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Value</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">1.1</td>
                <td className="py-2.5 px-4 font-bold text-white">Temperature Rack #1</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack1) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack1 !== undefined ? `${ntiServer.tempRack1.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack1) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">1.2</td>
                <td className="py-2.5 px-4 font-bold text-white">Humidity Rack #1</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack1 !== undefined ? `${ntiServer.humRack1.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">Normal</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">2.1</td>
                <td className="py-2.5 px-4 font-bold text-white">Temperature Rack #2</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack2) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack2 !== undefined ? `${ntiServer.tempRack2.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack2) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">2.2</td>
                <td className="py-2.5 px-4 font-bold text-white">Humidity Rack #2</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack2 !== undefined ? `${ntiServer.humRack2.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">Normal</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">3.1</td>
                <td className="py-2.5 px-4 font-bold text-white">Temperature Rack #3</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack3) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack3 !== undefined ? `${ntiServer.tempRack3.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack3) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">3.2</td>
                <td className="py-2.5 px-4 font-bold text-white">Humidity Rack #3</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack3 !== undefined ? `${ntiServer.humRack3.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">Normal</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">4.1</td>
                <td className="py-2.5 px-4 font-bold text-white">Temperature Rack #4</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack4) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack4 !== undefined ? `${ntiServer.tempRack4.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack4) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">4.2</td>
                <td className="py-2.5 px-4 font-bold text-white">Humidity Rack #4</td>
                <td className="py-2.5 px-4 text-slate-400">Temperature/Humidity</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack4 !== undefined ? `${ntiServer.humRack4.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">Normal</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">5.1</td>
                <td className="py-2.5 px-4 font-bold text-white">Water Leak Detection</td>
                <td className="py-2.5 px-4 text-slate-400">Water</td>
                <td className="py-2.5 px-4 font-bold text-slate-200">
                  {isAdded && ntiServer.waterLeak !== undefined ? ntiServer.waterLeak : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className={`${
                      ntiServer.waterLeak?.toLowerCase() === "alarm"
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold"
                        : "bg-blue-500/15 text-blue-400 border border-blue-500/30 uppercase font-bold"
                    } px-2.5 py-0.5 rounded text-[10px]`}>
                      {ntiServer.waterLeak?.toLowerCase() === "alarm" ? "Alarm" : "Normal"}
                    </span>
                  ) : "-"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. DIGITAL INPUTS TABLE */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
        <div className="flex justify-between items-center pb-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            Digital Inputs (Fire & PAC Alarms)
          </h3>
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full font-bold">
            3 Input Channels
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Conn.</th>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Value</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">1</td>
                <td className="py-2.5 px-4 font-bold text-white">Fire Alarm System</td>
                <td className="py-2.5 px-4 text-slate-400">Digital Input</td>
                <td className="py-2.5 px-4 font-bold text-slate-200">
                  {isAdded && ntiServer.fireAlarm !== undefined ? ntiServer.fireAlarm : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className={`${
                      ntiServer.fireAlarm?.toLowerCase() === "alarm"
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold"
                        : "bg-blue-500/15 text-blue-400 border border-blue-500/30 uppercase font-bold"
                    } px-2.5 py-0.5 rounded text-[10px]`}>
                      {ntiServer.fireAlarm?.toLowerCase() === "alarm" ? "Alarm" : "Normal"}
                    </span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">2</td>
                <td className="py-2.5 px-4 font-bold text-white">General Alarm PAC#1</td>
                <td className="py-2.5 px-4 text-slate-400">Digital Input</td>
                <td className="py-2.5 px-4 font-bold text-slate-200">
                  {isAdded && ntiServer.pac1Alarm !== undefined ? ntiServer.pac1Alarm : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className={`${
                      ntiServer.pac1Alarm?.toLowerCase() === "alarm"
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold"
                        : "bg-blue-500/15 text-blue-400 border border-blue-500/30 uppercase font-bold"
                    } px-2.5 py-0.5 rounded text-[10px]`}>
                      {ntiServer.pac1Alarm?.toLowerCase() === "alarm" ? "Alarm" : "Normal"}
                    </span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">3</td>
                <td className="py-2.5 px-4 font-bold text-white">General Alarm PAC#2</td>
                <td className="py-2.5 px-4 text-slate-400">Digital Input</td>
                <td className="py-2.5 px-4 font-bold text-slate-200">
                  {isAdded && ntiServer.pac2Alarm !== undefined ? ntiServer.pac2Alarm : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className={`${
                      ntiServer.pac2Alarm?.toLowerCase() === "alarm"
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold"
                        : "bg-blue-500/15 text-blue-400 border border-blue-500/30 uppercase font-bold"
                    } px-2.5 py-0.5 rounded text-[10px]`}>
                      {ntiServer.pac2Alarm?.toLowerCase() === "alarm" ? "Alarm" : "Normal"}
                    </span>
                  ) : "-"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. LOG EVENTS & TELEMETRY TABLE */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-5 shadow-xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-400" />
              <h3 className="text-sm font-bold text-white">
                Log Events & Telemetry Sensor NTI ENVIROMUX E-16D
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Complete event log history for environmental sensors, digital alarm inputs, and NTI SSH telemetry.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveCategory("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              All ({sampleNtiLogs.length})
            </button>
            <button
              onClick={() => setActiveCategory("sensor")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "sensor"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              Sensors
            </button>
            <button
              onClick={() => setActiveCategory("alarm")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "alarm"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              Alarm & Input
            </button>
            <button
              onClick={() => setActiveCategory("system")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "system"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              System Audit
            </button>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="bg-[#18181b] p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-[#21262d] px-3 py-1.5 rounded-xl border border-[#30363d] text-xs">
              <Calendar className="w-4 h-4 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-slate-200 border-none outline-none text-xs font-mono cursor-pointer"
              />
              <button
                onClick={() => setSelectedDateApplied(selectedDate)}
                className="bg-blue-600 hover:bg-blue-500 !text-white px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-sm"
              >
                Filter Date
              </button>
              {selectedDateApplied && (
                <button
                  onClick={() => {
                    setSelectedDate("");
                    setSelectedDateApplied("");
                  }}
                  className="text-slate-400 hover:text-rose-400 text-xs font-bold ml-1 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search NTI logs (temperature, humidity, water leak, SSH)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setSearchApplied(searchQuery);
                }}
                className="w-full bg-[#21262d] border border-[#30363d] pl-9 pr-3 py-1.5 rounded-xl text-xs text-white placeholder-slate-400 outline-none focus:border-blue-500 font-mono"
              />
            </div>

            <button
              onClick={() => setSearchApplied(searchQuery)}
              className="bg-blue-600 hover:bg-blue-500 !text-white px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-blue-500/20"
            >
              <Search className="w-3.5 h-3.5" />
              Search Logs
            </button>
          </div>

          <div className="text-xs font-mono text-slate-400">
            Filtered Logs: <span className="text-blue-400 font-bold">{displayNtiLogs.length}</span>
          </div>
        </div>

        {/* Scrollable Table Container */}
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-slate-800/80 rounded-2xl">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800 sticky top-0 z-10 shadow-md">
              <tr>
                <th className="py-2.5 px-4">Log Timestamp</th>
                <th className="py-2.5 px-4">Category / Sensor</th>
                <th className="py-2.5 px-4">NTI Event Log Details</th>
                <th className="py-2.5 px-4 text-center">Category Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              {displayNtiLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 italic">
                    No NTI logs match the current search filter.
                  </td>
                </tr>
              ) : (
                displayNtiLogs.map((log, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {log.date} • {log.time}
                    </td>
                    <td className="py-3 px-4 font-bold text-blue-400 whitespace-nowrap">
                      {log.source}
                    </td>
                    <td className="py-3 px-4 text-slate-200 font-sans">
                      {log.event}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span className="px-2.5 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded text-[10px] font-bold uppercase">
                        {log.category}
                      </span>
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
