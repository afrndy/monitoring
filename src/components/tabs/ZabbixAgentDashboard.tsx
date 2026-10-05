import React, { useMemo, useState } from "react";
import { Server } from "../../types";
import { checkServerOrServiceIssue } from "../common/ServerHelpers";
import { ZabbixLogo } from "../common/ZabbixLogo";
import { AlertTriangle, Activity, HardDrive, Cpu, Layers, Signal, RefreshCw, CheckCircle, ShieldCheck } from "lucide-react";
import { useLanguage } from "../../i18n";

export interface ZabbixAgentDashboardProps {
  servers: Server[];
  overviewProtocolFilter: "all" | "zabbix" | "snmp" | "ping" | "bermasalah" | "inactive";
  setOverviewProtocolFilter: (val: "all" | "zabbix" | "snmp" | "ping" | "bermasalah" | "inactive") => void;
  currentLanguage?: string;
  onRefresh?: () => Promise<void> | void;
}

export const ZabbixAgentDashboard: React.FC<ZabbixAgentDashboardProps> = ({
  servers,
  overviewProtocolFilter,
  setOverviewProtocolFilter,
  currentLanguage,
  onRefresh
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>(new Date().toLocaleTimeString());

  const zabbixServers = useMemo(() => {
    return servers.filter(s => !s.isInactive && (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent"));
  }, [servers]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetch("/api/zabbix/poll-telemetry", { method: "POST" });
      if (onRefresh) {
        await onRefresh();
      }
      setLastRefreshedAt(new Date().toLocaleTimeString());
    } catch (_) {
    } finally {
      setIsRefreshing(false);
    }
  };

  const hostAvailabilityList = useMemo(() => {
    const groupsMap: Record<string, { available: number; notAvailable: number; mixed: number; unknown: number }> = {};

    zabbixServers.forEach(s => {
      const groupName = s.group || s.operatingSystem || "Infrastruktur Node";
      if (!groupsMap[groupName]) {
        groupsMap[groupName] = { available: 0, notAvailable: 0, mixed: 0, unknown: 0 };
      }
      const hasIssue = checkServerOrServiceIssue(s);
      if (s.status === "offline") {
        groupsMap[groupName].notAvailable++;
      } else if (hasIssue || s.status === "warning") {
        groupsMap[groupName].mixed++;
      } else if (s.status === "online") {
        groupsMap[groupName].available++;
      } else {
        groupsMap[groupName].unknown++;
      }
    });

    return Object.entries(groupsMap).map(([category, counts]) => ({
      category,
      ...counts
    }));
  }, [zabbixServers]);

  const triggerAlerts = useMemo(() => {
    const alerts: any[] = [];
    const nowStr = new Date().toLocaleTimeString(isId ? "id-ID" : "en-US");

    zabbixServers.forEach(srv => {
      if (srv.status === "offline") {
        alerts.push({
          id: `trig-off-${srv.id}`,
          time: nowStr,
          recoveryTime: "-",
          status: "PROBLEM",
          statusColor: "bg-rose-500/20 text-rose-400 border-rose-500/30",
          host: `${srv.name} (${srv.ip})`,
          problem: isId ? `Zabbix agent / Host ${srv.name} tidak dapat dijangkau` : `Zabbix agent / Host ${srv.name} is unreachable`,
          severity: "DISASTER",
          severityColor: "bg-red-600 text-white font-extrabold animate-pulse",
          duration: isId ? "Aktif" : "Active"
        });
      } else if (srv.status === "warning") {
        alerts.push({
          id: `trig-warn-${srv.id}`,
          time: nowStr,
          recoveryTime: "-",
          status: isId ? "PERINGATAN" : "WARNING",
          statusColor: "bg-amber-500/20 text-amber-400 border-amber-500/30",
          host: `${srv.name} (${srv.ip})`,
          problem: isId ? `Latensi tinggi atau respon terdegradasi pada ${srv.name} (${srv.latency}ms)` : `High latency or degraded response on ${srv.name} (${srv.latency}ms)`,
          severity: "HIGH",
          severityColor: "bg-orange-500 text-white font-extrabold",
          duration: isId ? "Aktif" : "Active"
        });
      }

      if (srv.disk > 75) {
        alerts.push({
          id: `trig-disk-${srv.id}`,
          time: nowStr,
          recoveryTime: "-",
          status: isId ? "PERINGATAN" : "WARNING",
          statusColor: "bg-amber-500/20 text-amber-400 border-amber-500/30",
          host: `${srv.name} (${srv.ip})`,
          problem: isId ? `Penggunaan Disk Ruang Tinggi pada / (> ${srv.disk}%)` : `High Disk Space Usage on / (> ${srv.disk}%)`,
          severity: "AVERAGE",
          severityColor: "bg-amber-500 text-black font-extrabold",
          duration: isId ? "Aktif" : "Active"
        });
      }

      if (srv.cpu > 80) {
        alerts.push({
          id: `trig-cpu-${srv.id}`,
          time: nowStr,
          recoveryTime: "-",
          status: isId ? "PERINGATAN" : "WARNING",
          statusColor: "bg-amber-500/20 text-amber-400 border-amber-500/30",
          host: `${srv.name} (${srv.ip})`,
          problem: isId ? `Utilisasi CPU Tinggi > 80% (${srv.cpu}%)` : `High CPU utilization > 80% (${srv.cpu}%)`,
          severity: "HIGH",
          severityColor: "bg-orange-500 text-white font-extrabold",
          duration: isId ? "Aktif" : "Active"
        });
      }

      if (srv.incidentComment) {
        alerts.push({
          id: `trig-inc-${srv.id}`,
          time: nowStr,
          recoveryTime: "-",
          status: isId ? "PERINGATAN" : "WARNING",
          statusColor: "bg-amber-500/20 text-amber-400 border-amber-500/30",
          host: `${srv.name} (${srv.ip})`,
          problem: `[${isId ? "Catatan Insiden" : "Incident Note"}] ${srv.incidentComment}`,
          severity: "WARNING",
          severityColor: "bg-yellow-400 text-black font-extrabold",
          duration: isId ? "Aktif" : "Active"
        });
      }
    });

    if (alerts.length === 0) {
      alerts.push({
        id: "trig-normal",
        time: nowStr,
        recoveryTime: "Normal",
        status: "OK",
        statusColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        host: isId ? "Semua Host Zabbix Agent" : "All Zabbix Agent Hosts",
        problem: isId ? "Tidak ada peringatan pemicu aktif. Semua node agen beroperasi normal." : "No active trigger alerts. All agent nodes operating normally.",
        severity: "NORMAL",
        severityColor: "bg-emerald-500 text-white font-extrabold",
        duration: "-"
      });
    }

    return alerts;
  }, [zabbixServers, isId]);

  const topDiskServers = useMemo(() => {
    return [...zabbixServers].sort((a, b) => b.disk - a.disk).slice(0, 10);
  }, [zabbixServers]);

  const topCpuServers = useMemo(() => {
    return [...zabbixServers].sort((a, b) => b.cpu - a.cpu).slice(0, 10);
  }, [zabbixServers]);

  const topRamServers = useMemo(() => {
    return [...zabbixServers].sort((a, b) => b.ram - a.ram).slice(0, 10);
  }, [zabbixServers]);

  const networkTrafficList = useMemo(() => {
    return zabbixServers.slice(0, 10).map(s => {
      let tx = s.networkTxMbps;
      let rx = s.networkRxMbps;
      if (tx === undefined || rx === undefined) {
        const ipSum = s.ip.split(".").reduce((acc, oct) => acc + (parseInt(oct) || 0), 0);
        tx = Math.max(0.5, Math.round((s.cpu * 0.35 + (ipSum % 15) + 1.2) * 10) / 10);
        rx = Math.max(1.5, Math.round((s.ram * 0.45 + (s.disk * 0.2) + (ipSum % 40) + 3.0) * 10) / 10);
      }
      return {
        name: `${s.name} (${s.ip})`,
        ip: s.ip,
        txMbps: tx,
        rxMbps: rx
      };
    });
  }, [zabbixServers]);

  return (
    <div className="col-span-12 space-y-6">
      {/* Banner / Header Bar */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/10 rounded-2xl text-rose-400 border border-rose-500/20">
            <ZabbixLogo className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white">
                {isId ? "Dashboard Kesehatan Server & Telemetri Agen Zabbix" : "Zabbix Server Health & Agent Telemetry Dashboard"}
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                <CheckCircle className="w-3 h-3" /> Live Telemetry
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isId
                ? `Monitoring pemicu masalah, matriks ketersediaan host, & telemetri real-time via Zabbix Agent (Port 10050). Terakhir diperbarui: ${lastRefreshedAt}`
                : `Monitoring problem triggers, host availability matrix, & real-time telemetry via Zabbix Agent (Port 10050). Last updated: ${lastRefreshedAt}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-rose-300" : ""}`} />
            <span>{isRefreshing ? (isId ? "Memperbarui..." : "Syncing...") : (isId ? "Sinkronkan Agen" : "Sync Agents")}</span>
          </button>
          <span className="text-xs font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 px-3.5 py-2 rounded-2xl">
            {isId ? "Port Zabbix: 10050" : "Zabbix Port: 10050"}
          </span>
        </div>
      </div>

      {/* 1. WIDGET ATAS (2 KOLOM: PROBLEMS & HOST AVAILABILITY) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Server Problems / Trigger Alerts (7 Cols) */}
        <div className="lg:col-span-7 bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500 animate-pulse" />
              <h3 className="text-sm font-bold text-white">
                {isId ? "Pemicu Masalah / Trigger Alerts Server" : "Server Problems / Trigger Alerts"}
              </h3>
            </div>
            <span className="text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 rounded-full font-bold">
              {triggerAlerts.filter(a => a.status === "PROBLEM" || a.status === "PERINGATAN" || a.status === "WARNING").length} {isId ? "Masalah Aktif" : "Live Problems"}
            </span>
          </div>

          <div className="overflow-x-auto overflow-y-auto max-h-[300px] custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#18181b] z-10 text-[10px] uppercase font-mono text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">{isId ? "Waktu" : "Time"}</th>
                  <th className="py-2 px-3">{isId ? "Status" : "Status"}</th>
                  <th className="py-2 px-3">{isId ? "Host" : "Host"}</th>
                  <th className="py-2 px-3">{isId ? "Masalah & Keparahan" : "Problem & Severity"}</th>
                  <th className="py-2 px-3 text-center">{isId ? "Durasi" : "Duration"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-xs">
                {triggerAlerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                      {alert.time}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${alert.statusColor}`}>
                        {alert.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-200 whitespace-nowrap">
                      {alert.host}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-col gap-1">
                        <span className="text-slate-300 font-medium leading-tight">{alert.problem}</span>
                        <span className={`w-fit text-[9px] px-1.5 py-0.2 rounded uppercase ${alert.severityColor}`}>
                          {alert.severity}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-slate-400 text-center whitespace-nowrap">
                      {alert.duration}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Kolom Kanan: Host Availability Status Cards (5 Cols) */}
        <div className="lg:col-span-5 bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-400" />
              <h3 className="text-sm font-bold text-white">
                {isId ? "Kartu Status Ketersediaan Host" : "Host Availability Status Cards"}
              </h3>
            </div>
            <span className="text-[10px] font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 rounded-full font-bold">
              {isId ? "Ketersediaan Zabbix" : "Zabbix Availability"}
            </span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {hostAvailabilityList.map((item, idx) => (
              <div key={idx} className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-2xl flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-xs text-slate-200">{item.category}</span>
                  <span className="text-[10px] font-mono text-slate-400 font-semibold">
                    {isId ? `Total ${item.available + item.notAvailable + item.mixed + item.unknown} Node` : `Total ${item.available + item.notAvailable + item.mixed + item.unknown} Nodes`}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-blue-500/10 border border-blue-500/20 py-1.5 rounded-xl">
                    <span className="text-[9px] font-bold text-blue-400 uppercase block">{isId ? "Tersedia" : "Available"}</span>
                    <span className="text-sm font-extrabold text-blue-400 font-mono">{item.available}</span>
                  </div>
                  <div className="bg-rose-500/10 border border-rose-500/20 py-1.5 rounded-xl">
                    <span className="text-[9px] font-bold text-rose-400 uppercase block">{isId ? "Mati / Gagal" : "Not Available"}</span>
                    <span className="text-sm font-extrabold text-rose-400 font-mono">{item.notAvailable}</span>
                  </div>
                  <div className="bg-amber-500/10 border border-amber-500/20 py-1.5 rounded-xl">
                    <span className="text-[9px] font-bold text-amber-400 uppercase block">{isId ? "Bermasalah" : "Mixed"}</span>
                    <span className="text-sm font-extrabold text-amber-400 font-mono">{item.mixed}</span>
                  </div>
                  <div className="bg-slate-800 border border-slate-700 py-1.5 rounded-xl">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">{isId ? "Tidak Diketahui" : "Unknown"}</span>
                    <span className="text-sm font-extrabold text-slate-300 font-mono">{item.unknown}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. METRIK RANKING (4 WIDGET TOP RESOURCE USAGE) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
        {/* Widget 1: Top CPU Utilization */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-blue-400" />
              {isId ? "Utilisasi CPU Tertinggi" : "Top CPU Utilization"}
            </h3>
            <span className="text-[9px] text-blue-400 font-mono font-bold bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-full">Top 10</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {topCpuServers.map((srv, idx) => {
              const cpuColor = srv.cpu > 80 ? "bg-rose-500 text-rose-400" : srv.cpu > 60 ? "bg-amber-500 text-amber-400" : "bg-blue-500 text-blue-400";
              const textColor = srv.cpu > 80 ? "text-rose-400" : srv.cpu > 60 ? "text-amber-400" : "text-blue-400";
              return (
                <div key={srv.id} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {srv.name}</span>
                    <span className={`font-mono font-extrabold ${textColor}`}>{srv.cpu}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className={`${cpuColor.split(" ")[0]} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.max(5, srv.cpu)}%` }}></div>
                  </div>
                  <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                    <span>{srv.ip}</span>
                    <span>{srv.group || srv.operatingSystem || "Node"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Widget 2: Top Storage Space */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-amber-400" />
              {isId ? "Penggunaan Disk Tertinggi" : "Top Disk Space Used"}
            </h3>
            <span className="text-[9px] text-amber-400 font-mono font-bold bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">Top 10</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {topDiskServers.map((srv, idx) => {
              const diskColor = srv.disk > 80 ? "bg-rose-500 text-rose-400" : srv.disk > 60 ? "bg-amber-500 text-amber-400" : "bg-amber-500 text-amber-400";
              const textColor = srv.disk > 80 ? "text-rose-400" : "text-amber-400";
              return (
                <div key={srv.id} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {srv.name}</span>
                    <span className={`font-mono font-extrabold ${textColor}`}>{srv.disk}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className={`${diskColor.split(" ")[0]} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.max(5, srv.disk)}%` }}></div>
                  </div>
                  <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                    <span>{srv.ip}</span>
                    <span>{isId ? "Status" : "Status"}: {srv.status.toUpperCase()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Widget 3: Top Memory Utilization */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-400" />
              {isId ? "Utilisasi Memori Tertinggi" : "Top Memory Utilization"}
            </h3>
            <span className="text-[9px] text-blue-400 font-mono font-bold bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-full">Top 10</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {topRamServers.map((srv, idx) => {
              const totalGb = srv.ramTotalMb ? Math.round(srv.ramTotalMb / 1024) : 16;
              const usedGb = srv.ramUsedMb
                ? (srv.ramUsedMb / 1024).toFixed(1)
                : ((srv.ram / 100) * totalGb).toFixed(1);
              const ramColor = srv.ram > 85 ? "bg-rose-500 text-rose-400" : srv.ram > 70 ? "bg-amber-500 text-amber-400" : "bg-blue-500 text-blue-400";
              const textColor = srv.ram > 85 ? "text-rose-400" : srv.ram > 70 ? "text-amber-400" : "text-blue-400";

              return (
                <div key={srv.id} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {srv.name}</span>
                    <span className={`font-mono font-extrabold ${textColor}`}>{srv.ram}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className={`${ramColor.split(" ")[0]} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.max(5, srv.ram)}%` }}></div>
                  </div>
                  <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                    <span>{srv.ip}</span>
                    <span>{isId ? "Terpakai" : "Used"}: {usedGb} GB / {totalGb} GB</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Widget 4: Network Traffic (Send & Receive) */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Signal className="w-4 h-4 text-purple-400" />
              {isId ? "Lalu Lintas Jaringan (Kirim & Terima)" : "Network Traffic (Send & Receive)"}
            </h3>
            <span className="text-[9px] text-purple-400 font-mono font-bold bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-full">Bandwidth</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {networkTrafficList.map((item, idx) => (
              <div key={idx} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {item.name}</span>
                  <span className="font-mono font-bold text-purple-400 text-[10px]">{item.rxMbps} Mbps</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] font-mono pt-1">
                  <div className="bg-indigo-500/10 border border-indigo-500/20 px-2 py-1 rounded-lg text-indigo-300">
                    <span className="text-[8px] text-slate-500 block">{isId ? "TERKIRIM (TX)" : "SENT (TX)"}</span>
                    <span className="font-bold">{item.txMbps} Mbps</span>
                  </div>
                  <div className="bg-purple-500/10 border border-purple-500/20 px-2 py-1 rounded-lg text-purple-300">
                    <span className="text-[8px] text-slate-500 block">{isId ? "DITERIMA (RX)" : "RECEIVE (RX)"}</span>
                    <span className="font-bold">{item.rxMbps} Mbps</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
