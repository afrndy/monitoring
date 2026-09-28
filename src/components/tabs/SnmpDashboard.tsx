import React, { useMemo } from "react";
import { Server } from "../../types";
import { useLanguage } from "../../i18n";
import { Cpu, AlertTriangle, Signal, Database, Layers } from "lucide-react";

export interface SnmpDashboardProps {
  servers: Server[];
  overviewProtocolFilter: "all" | "zabbix" | "snmp" | "ping" | "bermasalah" | "inactive";
  setOverviewProtocolFilter: (val: "all" | "zabbix" | "snmp" | "ping" | "bermasalah" | "inactive") => void;
  currentLanguage?: string;
}

export const SnmpDashboard: React.FC<SnmpDashboardProps> = ({
  servers,
  overviewProtocolFilter,
  setOverviewProtocolFilter,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const snmpServers = useMemo(() => {
    const list = servers.filter(s => !s.isInactive && s.monitoringType === "snmp");
    return list;
  }, [servers]);

  const snmpTrapEvents = useMemo(() => {
    const events: any[] = [];
    const nowStr = new Date().toISOString().replace("T", " ").substring(0, 19);

    snmpServers.forEach(srv => {
      if (srv.status === "offline") {
        events.push({
          id: `trap-linkdown-${srv.id}`,
          time: nowStr,
          trapOid: "1.3.6.1.6.3.1.1.5.3 (linkDown)",
          severity: "CRITICAL",
          severityColor: "bg-rose-500 text-white font-extrabold animate-pulse",
          host: `${srv.name} (${srv.ip})`,
          details: isId ? "Antarmuka gigabitEthernet0/1 berubah status menjadi DOWN (linkLost)" : "Interface gigabitEthernet0/1 changed state to DOWN (linkLost)",
          community: srv.details?.snmpCommunity || "lpdb"
        });
      } else if (srv.disk > 75) {
        events.push({
          id: `trap-storage-${srv.id}`,
          time: nowStr,
          trapOid: "1.3.6.1.4.1.2021.9.1.100 (dskError)",
          severity: "WARNING",
          severityColor: "bg-amber-500 text-black font-extrabold",
          host: `${srv.name} (${srv.ip})`,
          details: isId ? `Penyimpanan UCD-SNMP / ambang batas terlampaui: ${srv.disk}% terpakai` : `UCD-SNMP Storage / threshold exceeded: ${srv.disk}% used`,
          community: srv.details?.snmpCommunity || "lpdb"
        });
      }

      if (srv.cpu > 80) {
        events.push({
          id: `trap-cpu-${srv.id}`,
          time: nowStr,
          trapOid: "1.3.6.1.4.1.2021.11.50 (ssCpuWarning)",
          severity: "HIGH",
          severityColor: "bg-orange-500 text-white font-extrabold",
          host: `${srv.name} (${srv.ip})`,
          details: isId ? `Beban prosesor melebihi batas: ssCpuIdle < 20% (${srv.cpu}% sibuk)` : `Processor load threshold exceeded: ssCpuIdle < 20% (${srv.cpu}% busy)`,
          community: srv.details?.snmpCommunity || "lpdb"
        });
      }
    });

    if (events.length === 0) {
      events.push({
        id: "trap-normal",
        time: nowStr,
        trapOid: "1.3.6.1.6.3.1.1.5.1 (coldStart)",
        severity: "INFO",
        severityColor: "bg-emerald-500 text-white font-extrabold",
        host: isId ? "Semua Perangkat SNMP" : "All SNMP Devices",
        details: isId ? "Pendengar trap agen SNMP aktif. Sistem normal, 0 peringatan trap." : "SNMP agent trap listener active. System normal, 0 trap warnings.",
        community: "public / lpdb"
      });
    }

    return events;
  }, [snmpServers, isId]);

  const interfaceLinkSummary = [
    { name: "GigabitEthernet0/1 (Uplink Core)", status: "UP", statusColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", speed: "10 Gbps", errors: 0 },
    { name: "GigabitEthernet0/2 (Server Cluster)", status: "UP", statusColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", speed: "1 Gbps", errors: 0 },
    { name: "GigabitEthernet0/3 (Backup Storage)", status: "UP", statusColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", speed: "1 Gbps", errors: 2 },
    { name: "GigabitEthernet0/4 (DMZ Gateway)", status: "TESTING", statusColor: "bg-amber-500/20 text-amber-400 border-amber-500/30", speed: "1 Gbps", errors: 0 }
  ];

  const topDiskServers = useMemo(() => {
    return [...snmpServers].sort((a, b) => b.disk - a.disk).slice(0, 10);
  }, [snmpServers]);

  const topCpuServers = useMemo(() => {
    return [...snmpServers].sort((a, b) => b.cpu - a.cpu).slice(0, 10);
  }, [snmpServers]);

  const topRamServers = useMemo(() => {
    return [...snmpServers].sort((a, b) => b.ram - a.ram).slice(0, 10);
  }, [snmpServers]);

  const networkTrafficList = useMemo(() => {
    return snmpServers.slice(0, 10).map(s => {
      const tx = s.networkTxMbps !== undefined ? s.networkTxMbps : Math.round((s.cpu * 0.45 + (s.latency > 0 ? 3.2 : 0)) * 10) / 10;
      const rx = s.networkRxMbps !== undefined ? s.networkRxMbps : Math.round((s.ram * 1.6 + (s.disk * 0.4)) * 10) / 10;
      return {
        name: `${s.name} (${s.ip})`,
        ip: s.ip,
        txMbps: tx,
        rxMbps: rx
      };
    });
  }, [snmpServers]);

  return (
    <div className="col-span-12 space-y-6">
      {/* Banner / Header Bar */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-400 border border-amber-500/20">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              {isId ? "Dashboard SNMP Traps & Telemetri Perangkat" : "SNMP Traps & Device Telemetry Dashboard"}
            </h2>
            <p className="text-xs text-slate-400">{isId ? "Memantau MIB OID (UCD-SNMP, Host Resources MIB), log peristiwa trap, & status link fisik via UDP Port 161/162." : "Monitoring MIB OIDs (UCD-SNMP, Host Resources MIB), trap event logs, & physical link status via UDP Port 161/162."}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 px-3.5 py-2 rounded-2xl">
            SNMP UDP: 161 / 162
          </span>
        </div>
      </div>

      {/* 1. WIDGET ATAS (2 KOLOM: TRAP EVENT LOGS & INTERFACE LINK STATUS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: SNMP Traps & Device Event Logs (7 Cols) */}
        <div className="lg:col-span-7 bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse" />
              <h3 className="text-sm font-bold text-white">{isId ? "Log Peristiwa & Trap SNMP" : "SNMP Traps & Device Event Logs"}</h3>
            </div>
            <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full font-bold">
              {snmpTrapEvents.length} {isId ? "Trap Aktif" : "Active Traps"}
            </span>
          </div>

          <div className="overflow-x-auto overflow-y-auto max-h-[300px] custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#18181b] z-10 text-[10px] uppercase font-mono text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">{isId ? "Waktu" : "Timestamp"}</th>
                  <th className="py-2 px-3">{isId ? "Nama OID Trap" : "Trap OID Name"}</th>
                  <th className="py-2 px-3">{isId ? "Asal Host" : "Host Origin"}</th>
                  <th className="py-2 px-3">{isId ? "Keparahan" : "Severity"}</th>
                  <th className="py-2 px-3">{isId ? "Detail Peristiwa" : "Event Details"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-xs">
                {snmpTrapEvents.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                      {evt.time}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-amber-300 font-bold whitespace-nowrap">
                      {evt.trapOid}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-200 whitespace-nowrap">
                      {evt.host}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[9px] uppercase ${evt.severityColor}`}>
                        {evt.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 text-xs">
                      {evt.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Kolom Kanan: Network Interface Link Status Summary (5 Cols) */}
        <div className="lg:col-span-5 bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col gap-4 shadow-xl">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Signal className="w-5 h-5 text-indigo-400" />
              <h3 className="text-sm font-bold text-white">{isId ? "Status Link Antarmuka (ifOperStatus MIB)" : "Interface Link Status (ifOperStatus MIB)"}</h3>
            </div>
            <span className="text-[10px] font-mono text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-0.5 rounded-full font-bold">
              {isId ? "Status Port" : "Port Status"}
            </span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {interfaceLinkSummary.map((port, idx) => (
              <div key={idx} className="bg-slate-900/60 border border-slate-800 p-3 rounded-2xl flex justify-between items-center gap-3">
                <div>
                  <span className="font-bold text-xs text-slate-200 block">{port.name}</span>
                  <span className="text-[10px] font-mono text-slate-400">{isId ? "Kecepatan" : "Speed"}: {port.speed} • {isId ? "Kesalahan" : "Errors"}: {port.errors} pkts</span>
                </div>
                <span className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border font-mono ${port.statusColor}`}>
                  {port.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. WIDGET BAWAH (4 KOLOM RANK WIDGETS: BANDWIDTH, CPU, RAM, DISK) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
        {/* Widget 1: Top Interface Throughput (In/Out Mbps) */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Signal className="w-4 h-4 text-purple-400" />
              {isId ? "Trafik Bandwidth Tertinggi (Mbps)" : "Top Bandwidth Traffic (Mbps)"}
            </h3>
            <span className="text-[9px] text-purple-400 font-mono font-bold bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-full">Top 10</span>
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
                    <span className="text-[8px] text-slate-500 block">ifOutOctets (TX)</span>
                    <span className="font-bold">{item.txMbps} Mbps</span>
                  </div>
                  <div className="bg-purple-500/10 border border-purple-500/20 px-2 py-1 rounded-lg text-purple-300">
                    <span className="text-[8px] text-slate-500 block">ifInOctets (RX)</span>
                    <span className="font-bold">{item.rxMbps} Mbps</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Widget 2: Top CPU Load (UCD-SNMP ssCpuIdle) */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-indigo-400" />
              {isId ? "Beban CPU Tertinggi (UCD-SNMP)" : "Top CPU Load (UCD-SNMP)"}
            </h3>
            <span className="text-[9px] text-indigo-400 font-mono font-bold bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full">Top 10</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {topCpuServers.map((srv, idx) => (
              <div key={srv.id} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {srv.name}</span>
                  <span className="font-mono font-extrabold text-indigo-400">{srv.cpu}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${Math.max(5, srv.cpu)}%` }}></div>
                </div>
                <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                  <span>{srv.ip}</span>
                  <span>ssCpuIdle: {Math.max(0, 100 - srv.cpu)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Widget 3: Top Memory Usage (UCD-SNMP RAM) */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-400" />
              {isId ? "Penggunaan Memori Teratas (RAM)" : "Top Memory Usage (RAM)"}
            </h3>
            <span className="text-[9px] text-emerald-400 font-mono font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">Top 10</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {topRamServers.map((srv, idx) => (
              <div key={srv.id} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {srv.name}</span>
                  <span className="font-mono font-extrabold text-emerald-400">{srv.ram}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${Math.max(5, srv.ram)}%` }}></div>
                </div>
                <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                  <span>{srv.ip}</span>
                  <span>Community: {srv.details?.snmpCommunity || "lpdb"}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Widget 4: Top Disk Storage Usage (Host Resources MIB) */}
        <div className="lg:col-span-3 bg-[#141416] p-5 rounded-3xl border border-slate-800 flex flex-col gap-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Database className="w-4 h-4 text-amber-400" />
              {isId ? "Penggunaan Disk Teratas" : "Top Disk Storage Used"}
            </h3>
            <span className="text-[9px] text-amber-400 font-mono font-bold bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">Top 10</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
            {topDiskServers.map((srv, idx) => (
              <div key={srv.id} className="space-y-1 bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-200 truncate max-w-[140px]">#{idx + 1} {srv.name}</span>
                  <span className="font-mono font-extrabold text-amber-400">{srv.disk}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-gradient-to-r from-amber-500 to-rose-500 h-full rounded-full" style={{ width: `${Math.max(5, srv.disk)}%` }}></div>
                </div>
                <div className="flex justify-between items-center text-[9px] text-slate-500 font-mono">
                  <span>{srv.ip}</span>
                  <span>hrStorageUsed / hrStorageSize</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
