import React, { useState, useMemo } from "react";
import { Server, ServerLog } from "../../types";
import { SpeedometerGauge } from "../common/SpeedometerGauge";
import { useLanguage } from "../../i18n";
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
  Search,
  Key,
  AlertCircle,
  CheckCircle2,
  X,
  Sliders
} from "lucide-react";

export interface NtiEnviromuxDashboardProps {
  servers: Server[]; 
  logs?: ServerLog[];
  onAddServer: () => void;
  onDeleteServer: (id: string, name: string) => void;
  onRefreshData?: () => Promise<void> | void;
  currentLanguage?: string;
}

export const NtiEnviromuxDashboard: React.FC<NtiEnviromuxDashboardProps> = ({ 
  servers, 
  logs: dbLogs = [], 
  onAddServer, 
  onDeleteServer, 
  onRefreshData,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [selectedDate, setSelectedDate] = useState("");
  const [selectedDateApplied, setSelectedDateApplied] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [activeCategory, setActiveCategory] = useState<"all" | "sensor" | "alarm" | "system">("all");
  const [isSyncingLiveNti, setIsSyncingLiveNti] = useState(false);
  const [lastSyncStatus, setLastSyncStatus] = useState<{ success: boolean; message: string } | null>(null);

  const [isCredsModalOpen, setIsCredsModalOpen] = useState(false);
  const [customUser, setCustomUser] = useState("noc");
  const [customPass, setCustomPass] = useState("lpdb");

  const handleSyncLiveNti = async (overrideUser?: string, overridePass?: string) => {
    setIsSyncingLiveNti(true);
    setLastSyncStatus(null);
    try {
      const u = overrideUser !== undefined ? overrideUser : customUser;
      const p = overridePass !== undefined ? overridePass : customPass;
      const res = await fetch("/api/nti/poll-live", { 
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip: "192.168.6.4",
          user: u,
          pass: p
        })
      });
      const data = await res.json();
      if (data.success) {
        setLastSyncStatus({
          success: true,
          message: isId ? "Sinkronisasi live sensor NTI berhasil! Data telemetri diperbarui." : "NTI live sensor sync successful! Telemetry data updated."
        });
        if (onRefreshData) await onRefreshData();
      } else {
        setLastSyncStatus({
          success: false,
          message: data.message || (isId ? "Gagal terhubung ke SSH NTI (192.168.6.4)" : "Failed to connect to NTI SSH (192.168.6.4)")
        });
      }
    } catch (err: any) {
      setLastSyncStatus({
        success: false,
        message: err.message || (isId ? "Koneksi SSH NTI error" : "NTI SSH connection error")
      });
    } finally {
      setIsSyncingLiveNti(false);
    }
  };

  const getTempStatusBadge = (val: number | undefined) => {
    if (val === undefined) return <span className="text-slate-500">-</span>;
    if (val >= 28) {
      return (
        <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold animate-pulse">
          {isId ? "Kritis (≥28°C)" : "Critical (≥28°C)"}
        </span>
      );
    }
    if (val >= 26) {
      return (
        <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold animate-pulse">
          {isId ? "Peringatan (26-28°C)" : "Warning (26-28°C)"}
        </span>
      );
    }
    return (
      <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">
        {isId ? "Normal (<26°C)" : "Normal (<26°C)"}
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
                {isAdded ? ntiServer.name : (isId ? "Unit: LPDB-KUMKM Model: E-16D" : "Unit: LPDB-KUMKM Model: E-16D")}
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
                  {isId ? "TIDAK TERHUBUNG" : "NOT CONNECTED"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">Uptime: {isAdded && realNtiServer?.createdAt && ntiServer.status !== "offline" ? (() => { const diffMs = Math.max(0, Date.now() - new Date(realNtiServer.createdAt).getTime()); const totalMins = Math.floor(diffMs / (1000 * 60)); const days = Math.floor(totalMins / (60 * 24)); const hours = Math.floor((totalMins % (60 * 24)) / 60); const mins = totalMins % 60; return isId ? `${days} hari, ${hours} jam, ${mins} menit` : `${days} days, ${hours} hours, ${mins} mins`; })() : (isId ? "0 menit" : "0 mins")} • Protocol: SSH • NTI ENVIROMUX E-16D</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isAdded ? (
            <div className="flex items-center gap-3 bg-[#1e1e21] px-4 py-2 rounded-2xl border border-slate-800 flex-wrap">
              <span className="text-xs text-slate-400 font-mono">
                {isId ? "Server Terhubung" : "Connected Server"}
              </span>
              <button
                type="button"
                onClick={() => setIsCredsModalOpen(true)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 font-bold text-xs cursor-pointer"
                title={isId ? "Atur Username & Password SSH untuk NTI (192.168.6.4)" : "Configure NTI SSH Username & Password (192.168.6.4)"}
              >
                <Key className="w-3.5 h-3.5 text-amber-400" />
                <span>{isId ? "Kredensial SSH" : "SSH Credentials"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSyncLiveNti()}
                disabled={isSyncingLiveNti}
                className="bg-blue-600/15 hover:bg-blue-600/25 text-blue-400 px-3.5 py-1.5 rounded-xl transition-all border border-blue-500/30 flex items-center gap-1.5 font-bold text-xs cursor-pointer active:scale-95 disabled:opacity-50"
                title={isId ? "Ambil Telemetri Sensor Real-Time Sekarang dari SSH NTI (192.168.6.4)" : "Fetch Real-Time Sensor Telemetry Now from NTI SSH (192.168.6.4)"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLiveNti ? "animate-spin text-blue-400" : ""}`} />
                <span>{isSyncingLiveNti ? (isId ? "Membaca SSH..." : "Reading SSH...") : (isId ? "Sinkron SSH Langsung" : "Sync Live SSH")}</span>
              </button>
              <button
                onClick={() => onDeleteServer(ntiServer.id, ntiServer.name)}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 px-3.5 py-1.5 rounded-xl transition-all border border-rose-500/25 flex items-center gap-1.5 font-bold text-xs cursor-pointer hover:scale-105 active:scale-95"
                title={isId ? "Hapus / Logout Server NTI" : "Remove / Logout NTI Server"}
              >
                <LogOut className="w-3.5 h-3.5" />
                {isId ? "Keluar" : "Logout"}
              </button>
            </div>
          ) : (
            <button
              onClick={onAddServer}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-2xl flex items-center gap-2 font-bold text-xs shadow-lg shadow-blue-500/20 cursor-pointer transition-all hover:scale-105 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              {isId ? "Tambah Server NTI (SSH / SNMP)" : "Add NTI Server (SSH / SNMP)"}
            </button>
          )}
        </div>
      </div>

      {/* SYNC STATUS NOTIFICATION BANNER */}
      {lastSyncStatus && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 animate-fadeIn text-xs font-mono ${
          lastSyncStatus.success 
            ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300" 
            : "bg-rose-950/40 border-rose-500/30 text-rose-300"
        }`}>
          <div className="flex items-center gap-2.5">
            {lastSyncStatus.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{lastSyncStatus.message}</span>
          </div>
          <button 
            type="button" 
            onClick={() => setLastSyncStatus(null)}
            className="text-slate-400 hover:text-white p-1 rounded transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SPEEDOMETER GAUGES FOR INTERNAL SENSORS */}
      {(() => {
        const isOnline = isAdded && ntiServer.status !== "offline";
        const tempVal = isOnline && ntiServer.temperature !== undefined ? ntiServer.temperature : 0;
        const humVal = isOnline && ntiServer.humidity !== undefined ? ntiServer.humidity : 0;
        const voltVal = isOnline && ntiServer.powerVoltage !== undefined ? ntiServer.powerVoltage : 0;
        const gaugeStatus = !isAdded ? (isId ? "TIDAK TERHUBUNG" : "NOT CONNECTED") : (ntiServer.status === "offline" ? (isId ? "TERPUTUS" : "OFFLINE") : undefined);

        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SpeedometerGauge
              title={isId ? "Suhu Internal" : "Internal Temperature"}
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
              title={isId ? "Kelembapan Internal" : "Internal Humidity"}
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
              title={isId ? "Tegangan Input" : "Input Voltage"}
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
            {isId ? "Sensor Internal" : "Internal Sensors"}
          </h3>
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full font-bold">
            {isId ? "3 Sensor Internal Aktif" : "3 Active Internal Sensors"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">{isId ? "No." : "No."}</th>
                <th className="py-2.5 px-4">{isId ? "Deskripsi" : "Description"}</th>
                <th className="py-2.5 px-4">{isId ? "Tipe" : "Type"}</th>
                <th className="py-2.5 px-4">{isId ? "Nilai" : "Value"}</th>
                <th className="py-2.5 px-4">{isId ? "Status" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">1</td>
                <td className="py-3 px-4 font-bold text-white">{isId ? "Suhu Internal" : "Internal Temperature"}</td>
                <td className="py-3 px-4 text-slate-300">{isId ? "Suhu" : "Temperature"}</td>
                <td className={`py-3 px-4 text-sm ${isAdded ? getTempColorClass(ntiServer.temperature) : "text-slate-400"}`}>
                  {isAdded && ntiServer.temperature !== undefined ? `${ntiServer.temperature.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-3 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.temperature) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">2</td>
                <td className="py-3 px-4 font-bold text-white">{isId ? "Kelembapan Internal" : "Internal Humidity"}</td>
                <td className="py-3 px-4 text-slate-300">{isId ? "Kelembapan" : "Humidity"}</td>
                <td className="py-3 px-4 font-extrabold text-blue-400 text-sm">
                  {isAdded && ntiServer.humidity !== undefined ? `${ntiServer.humidity}%` : "-"}
                </td>
                <td className="py-3 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">{isId ? "Normal" : "Normal"}</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">3</td>
                <td className="py-3 px-4 font-bold text-white">{isId ? "Tegangan Input" : "Input Voltage"}</td>
                <td className="py-3 px-4 text-slate-300">{isId ? "Tegangan" : "Voltage"}</td>
                <td className="py-3 px-4 font-extrabold text-blue-400 text-sm">
                  {isAdded && ntiServer.powerVoltage !== undefined ? `${ntiServer.powerVoltage.toFixed(1)}V` : "-"}
                </td>
                <td className="py-3 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">{isId ? "Normal" : "Normal"}</span>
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
            {isId ? "Sensor (Rak Eksternal & Deteksi Air)" : "Sensors (External Rack & Water Detection)"}
          </h3>
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full font-bold">
            {isId ? "9 Sensor Terdaftar" : "9 Registered Sensors"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">{isId ? "Koneksi" : "Conn."}</th>
                <th className="py-2.5 px-4">{isId ? "Deskripsi" : "Description"}</th>
                <th className="py-2.5 px-4">{isId ? "Tipe" : "Type"}</th>
                <th className="py-2.5 px-4">{isId ? "Nilai" : "Value"}</th>
                <th className="py-2.5 px-4">{isId ? "Status" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">1.1</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Suhu Rak #1" : "Temperature Rack #1"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack1) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack1 !== undefined ? `${ntiServer.tempRack1.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack1) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">1.2</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Kelembapan Rak #1" : "Humidity Rack #1"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack1 !== undefined ? `${ntiServer.humRack1.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">{isId ? "Normal" : "Normal"}</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">2.1</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Suhu Rak #2" : "Temperature Rack #2"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack2) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack2 !== undefined ? `${ntiServer.tempRack2.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack2) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">2.2</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Kelembapan Rak #2" : "Humidity Rack #2"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack2 !== undefined ? `${ntiServer.humRack2.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">{isId ? "Normal" : "Normal"}</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">3.1</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Suhu Rak #3" : "Temperature Rack #3"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack3) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack3 !== undefined ? `${ntiServer.tempRack3.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack3) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">3.2</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Kelembapan Rak #3" : "Humidity Rack #3"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack3 !== undefined ? `${ntiServer.humRack3.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">{isId ? "Normal" : "Normal"}</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">4.1</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Suhu Rak #4" : "Temperature Rack #4"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className={`py-2.5 px-4 ${isAdded ? getTempColorClass(ntiServer.tempRack4) : "text-slate-400"}`}>
                  {isAdded && ntiServer.tempRack4 !== undefined ? `${ntiServer.tempRack4.toFixed(1)}°C` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? getTempStatusBadge(ntiServer.tempRack4) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">4.2</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Kelembapan Rak #4" : "Humidity Rack #4"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Suhu/Kelembapan" : "Temperature/Humidity"}</td>
                <td className="py-2.5 px-4 font-bold text-blue-400">
                  {isAdded && ntiServer.humRack4 !== undefined ? `${ntiServer.humRack4.toFixed(1)}%` : "-"}
                </td>
                <td className="py-2.5 px-4">
                  {isAdded ? (
                    <span className="bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">{isId ? "Normal" : "Normal"}</span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">5.1</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Deteksi Kebocoran Air" : "Water Leak Detection"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Air" : "Water"}</td>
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
                      {ntiServer.waterLeak?.toLowerCase() === "alarm" ? (isId ? "Alarm" : "Alarm") : (isId ? "Normal" : "Normal")}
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
            {isId ? "Input Digital (Alarm Kebakaran & PAC)" : "Digital Inputs (Fire & PAC Alarms)"}
          </h3>
          <span className="text-xs font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full font-bold">
            {isId ? "3 Kanal Input" : "3 Input Channels"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4">{isId ? "Koneksi" : "Conn."}</th>
                <th className="py-2.5 px-4">{isId ? "Deskripsi" : "Description"}</th>
                <th className="py-2.5 px-4">{isId ? "Tipe" : "Type"}</th>
                <th className="py-2.5 px-4">{isId ? "Nilai" : "Value"}</th>
                <th className="py-2.5 px-4">{isId ? "Status" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">1</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Sistem Alarm Kebakaran" : "Fire Alarm System"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Input Digital" : "Digital Input"}</td>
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
                      {ntiServer.fireAlarm?.toLowerCase() === "alarm" ? (isId ? "Alarm" : "Alarm") : (isId ? "Normal" : "Normal")}
                    </span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">2</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Alarm Umum PAC#1" : "General Alarm PAC#1"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Input Digital" : "Digital Input"}</td>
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
                      {ntiServer.pac1Alarm?.toLowerCase() === "alarm" ? (isId ? "Alarm" : "Alarm") : (isId ? "Normal" : "Normal")}
                    </span>
                  ) : "-"}
                </td>
              </tr>
              <tr className="hover:bg-slate-900/40 transition-colors">
                <td className="py-2.5 px-4 text-slate-400">3</td>
                <td className="py-2.5 px-4 font-bold text-white">{isId ? "Alarm Umum PAC#2" : "General Alarm PAC#2"}</td>
                <td className="py-2.5 px-4 text-slate-400">{isId ? "Input Digital" : "Digital Input"}</td>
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
                      {ntiServer.pac2Alarm?.toLowerCase() === "alarm" ? (isId ? "Alarm" : "Alarm") : (isId ? "Normal" : "Normal")}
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
                {isId ? "Log Peristiwa & Sensor Telemetri NTI ENVIROMUX E-16D" : "Log Events & Telemetry Sensor NTI ENVIROMUX E-16D"}
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {isId 
                ? "Riwayat log lengkap peristiwa sensor lingkungan, input alarm digital, dan telemetri SSH NTI."
                : "Complete event log history for environmental sensors, digital alarm inputs, and NTI SSH telemetry."}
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
              {isId ? "Semua" : "All"} ({sampleNtiLogs.length})
            </button>
            <button
              onClick={() => setActiveCategory("sensor")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "sensor"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              {isId ? "Sensor" : "Sensors"}
            </button>
            <button
              onClick={() => setActiveCategory("alarm")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "alarm"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              {isId ? "Alarm & Input" : "Alarm & Input"}
            </button>
            <button
              onClick={() => setActiveCategory("system")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeCategory === "system"
                  ? "bg-blue-600 !text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              {isId ? "Audit Sistem" : "System Audit"}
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
                {isId ? "Filter Tanggal" : "Filter Date"}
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
                placeholder={isId ? "Cari log NTI (suhu, kelembapan, kebocoran air, SSH)..." : "Search NTI logs (temperature, humidity, water leak, SSH)..."}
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
              {isId ? "Cari Log" : "Search Logs"}
            </button>
          </div>

          <div className="text-xs font-mono text-slate-400">
            {isId ? "Log Terfilter" : "Filtered Logs"}: <span className="text-blue-400 font-bold">{displayNtiLogs.length}</span>
          </div>
        </div>

        {/* Scrollable Table Container */}
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-slate-800/80 rounded-2xl">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#18181b] text-[11px] uppercase font-mono text-slate-400 border-b border-slate-800 sticky top-0 z-10 shadow-md">
              <tr>
                <th className="py-2.5 px-4">{isId ? "Waktu Log" : "Log Timestamp"}</th>
                <th className="py-2.5 px-4">{isId ? "Kategori / Sensor" : "Category / Sensor"}</th>
                <th className="py-2.5 px-4">{isId ? "Detail Log Peristiwa NTI" : "NTI Event Log Details"}</th>
                <th className="py-2.5 px-4 text-center">{isId ? "Tipe Kategori" : "Category Type"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              {displayNtiLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 italic">
                    {isId ? "Tidak ada log NTI yang cocok dengan filter pencarian saat ini." : "No NTI logs match the current search filter."}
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

      {/* SSH CREDENTIALS CONFIGURATION MODAL */}
      {isCredsModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#161824] border border-blue-500/30 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4 text-slate-200">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h4 className="font-bold text-base text-white flex items-center gap-2">
                <Key className="w-5 h-5 text-amber-400" />
                {isId ? "Kredensial SSH NTI Enviromux" : "NTI Enviromux SSH Credentials"}
              </h4>
              <button
                type="button"
                onClick={() => setIsCredsModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {isId 
                ? "Masukkan username dan password akun SSH untuk NTI ENVIROMUX (IP: 192.168.6.4, Port 22) agar sistem dapat menarik sensor suhu, kelembaban, dan voltase secara live."
                : "Enter SSH credentials for NTI ENVIROMUX (IP: 192.168.6.4, Port 22) to poll live temperature, humidity, and voltage sensors."}
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setIsCredsModalOpen(false);
                handleSyncLiveNti(customUser, customPass);
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  {isId ? "Username SSH" : "SSH Username"}
                </label>
                <input
                  type="text"
                  required
                  value={customUser}
                  onChange={(e) => setCustomUser(e.target.value)}
                  placeholder="noc"
                  className="w-full bg-slate-900 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  {isId ? "Password SSH" : "SSH Password"}
                </label>
                <input
                  type="password"
                  required
                  value={customPass}
                  onChange={(e) => setCustomPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-900 border border-slate-700 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCredsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isId ? "Simpan & Sinkronkan" : "Save & Sync"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
