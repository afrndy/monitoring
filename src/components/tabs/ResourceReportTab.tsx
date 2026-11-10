import React, { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { Server, CustomGroup } from "../../types";
import { useLanguage } from "../../i18n";
import {
  Cpu,
  HardDrive,
  Layers,
  Server as ServerIcon,
  Search,
  Filter,
  Download,
  Printer,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Activity,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Info,
  BarChart3,
  SlidersHorizontal,
  CheckSquare,
  Square,
  X
} from "lucide-react";

export interface ResourceReportTabProps {
  servers: Server[];
  groups?: CustomGroup[];
  onRefresh?: () => void;
  currentLanguage?: string;
}

export const ResourceReportTab: React.FC<ResourceReportTabProps> = ({
  servers,
  groups = [],
  onRefresh,
  currentLanguage
}) => {
  const { language, t } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  // State filters & multi-select custom servers
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [selectedServerIds, setSelectedServerIds] = useState<string[]>([]);
  const [isServerDropdownOpen, setIsServerDropdownOpen] = useState<boolean>(false);
  const [serverDropdownSearch, setServerDropdownSearch] = useState<string>("");
  const [showOnlySelected, setShowOnlySelected] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | "online" | "warning" | "offline">("all");
  const [viewMode, setViewMode] = useState<"by_group" | "by_server">("by_group");
  const [resourceAlertFilter, setResourceAlertFilter] = useState<"all" | "high_cpu" | "high_ram" | "high_disk" | "any_high">("all");
  const [sortField, setSortField] = useState<"name" | "group" | "cpu" | "ram" | "disk" | "status">("group");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Extract all unique group names
  const allGroups = useMemo(() => {
    const set = new Set<string>();
    servers.forEach((s) => {
      if (s.group) set.add(s.group.trim());
    });
    groups.forEach((g) => {
      if (g.name) set.add(g.name.trim());
    });
    return Array.from(set).sort();
  }, [servers, groups]);

  // Compute resource values helper
  const getResourceValues = (s: Server) => {
    const isOnline = s.status === "online" || s.status === "warning";
    const cpuUsed = isOnline ? Math.max(0, Math.min(100, Math.round(s.cpu ?? 0))) : 0;
    const cpuFree = isOnline ? Math.max(0, 100 - cpuUsed) : 100;

    const ramUsedPercent = isOnline ? Math.max(0, Math.min(100, Math.round(s.ram ?? 0))) : 0;
    const ramFreePercent = isOnline ? Math.max(0, 100 - ramUsedPercent) : 100;

    // RAM GB if available
    let ramTotalGb: number | undefined = undefined;
    let ramUsedGb: number | undefined = undefined;
    let ramFreeGb: number | undefined = undefined;
    if (s.ramTotalMb && s.ramTotalMb > 0) {
      ramTotalGb = Math.round((s.ramTotalMb / 1024) * 10) / 10;
      if (s.ramUsedMb !== undefined) {
        ramUsedGb = Math.round((s.ramUsedMb / 1024) * 10) / 10;
      } else {
        ramUsedGb = Math.round(((ramTotalGb * ramUsedPercent) / 100) * 10) / 10;
      }
      ramFreeGb = Math.max(0, Math.round((ramTotalGb - ramUsedGb) * 10) / 10);
    }

    const diskUsedPercent = isOnline ? Math.max(0, Math.min(100, Math.round(s.disk ?? 0))) : 0;
    const diskFreePercent = isOnline ? Math.max(0, 100 - diskUsedPercent) : 100;

    // Disk GB if available
    let diskTotalGb: number | undefined = undefined;
    let diskUsedGb: number | undefined = undefined;
    let diskFreeGb: number | undefined = undefined;
    if (s.diskTotalGb && s.diskTotalGb > 0) {
      diskTotalGb = Math.round(s.diskTotalGb * 10) / 10;
      if (s.diskUsedGb !== undefined) {
        diskUsedGb = Math.round(s.diskUsedGb * 10) / 10;
      } else {
        diskUsedGb = Math.round(((diskTotalGb * diskUsedPercent) / 100) * 10) / 10;
      }
      diskFreeGb = Math.max(0, Math.round((diskTotalGb - diskUsedGb) * 10) / 10);
    }

    const isHighCpu = cpuUsed >= 80;
    const isHighRam = ramUsedPercent >= 80;
    const isHighDisk = diskUsedPercent >= 80;
    const isAnyHigh = isHighCpu || isHighRam || isHighDisk;

    return {
      cpuUsed,
      cpuFree,
      ramUsedPercent,
      ramFreePercent,
      ramTotalGb,
      ramUsedGb,
      ramFreeGb,
      diskUsedPercent,
      diskFreePercent,
      diskTotalGb,
      diskUsedGb,
      diskFreeGb,
      isHighCpu,
      isHighRam,
      isHighDisk,
      isAnyHigh
    };
  };

  // Filter and sort servers
  const filteredServers = useMemo(() => {
    return servers.filter((s) => {
      // Group filter
      if (selectedGroup !== "all" && s.group?.trim() !== selectedGroup) {
        return false;
      }

      // If user toggled showOnlySelected, keep only selected servers
      if (showOnlySelected && selectedServerIds.length > 0 && !selectedServerIds.includes(s.id)) {
        return false;
      }

      // Status filter
      if (statusFilter !== "all" && s.status !== statusFilter) {
        return false;
      }

      // Search query filter (name or ip or group or OS)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = s.name.toLowerCase().includes(q);
        const matchIp = (s.ip || "").toLowerCase().includes(q);
        const matchGroup = (s.group || "").toLowerCase().includes(q);
        const matchOs = (s.operatingSystem || "").toLowerCase().includes(q);
        if (!matchName && !matchIp && !matchGroup && !matchOs) {
          return false;
        }
      }

      // Resource Alert filter
      if (resourceAlertFilter !== "all") {
        const res = getResourceValues(s);
        if (resourceAlertFilter === "high_cpu" && !res.isHighCpu) return false;
        if (resourceAlertFilter === "high_ram" && !res.isHighRam) return false;
        if (resourceAlertFilter === "high_disk" && !res.isHighDisk) return false;
        if (resourceAlertFilter === "any_high" && !res.isAnyHigh) return false;
      }

      return true;
    }).sort((a, b) => {
      let cmp = 0;
      const resA = getResourceValues(a);
      const resB = getResourceValues(b);

      switch (sortField) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "group":
          cmp = (a.group || "").localeCompare(b.group || "");
          break;
        case "cpu":
          cmp = resA.cpuUsed - resB.cpuUsed;
          break;
        case "ram":
          cmp = resA.ramUsedPercent - resB.ramUsedPercent;
          break;
        case "disk":
          cmp = resA.diskUsedPercent - resB.diskUsedPercent;
          break;
        case "status":
          cmp = (a.status || "").localeCompare(b.status || "");
          break;
        default:
          cmp = 0;
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });
  }, [servers, selectedGroup, showOnlySelected, selectedServerIds, searchQuery, statusFilter, resourceAlertFilter, sortField, sortOrder]);

  // Target servers for Export (CSV & PDF)
  // When user selects custom servers via checkbox, only those are targeted!
  // Otherwise all filtered servers in scope are exported.
  const targetExportServers = useMemo(() => {
    if (selectedServerIds.length > 0) {
      return servers.filter((s) => selectedServerIds.includes(s.id));
    }
    return filteredServers;
  }, [servers, selectedServerIds, filteredServers]);

  // Servers in current cluster scope for dropdown
  const serversInScope = useMemo(() => {
    return servers.filter(
      (s) => selectedGroup === "all" || s.group?.trim() === selectedGroup
    );
  }, [servers, selectedGroup]);

  // Filtered servers inside dropdown search
  const searchedDropdownServers = useMemo(() => {
    if (!serverDropdownSearch.trim()) return serversInScope;
    const q = serverDropdownSearch.toLowerCase().trim();
    return serversInScope.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.ip || "").toLowerCase().includes(q) ||
        (s.group || "").toLowerCase().includes(q)
    );
  }, [serversInScope, serverDropdownSearch]);

  // Selection handler functions
  const toggleServerSelection = (id: string) => {
    setSelectedServerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleGroupSelection = (groupServers: Server[]) => {
    const groupIds = groupServers.map((s) => s.id);
    const isAllSelected = groupIds.length > 0 && groupIds.every((id) => selectedServerIds.includes(id));
    if (isAllSelected) {
      setSelectedServerIds((prev) => prev.filter((id) => !groupIds.includes(id)));
    } else {
      setSelectedServerIds((prev) => Array.from(new Set([...prev, ...groupIds])));
    }
  };

  const toggleAllFlatSelection = () => {
    const visibleIds = filteredServers.map((s) => s.id);
    const isAllSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedServerIds.includes(id));
    if (isAllSelected) {
      setSelectedServerIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedServerIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const selectAllVisible = () => {
    const visibleIds = filteredServers.map((s) => s.id);
    setSelectedServerIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const clearSelection = () => {
    setSelectedServerIds([]);
  };

  // Group servers by cluster for interactive view
  const groupedServers = useMemo(() => {
    const map: Record<string, Server[]> = {};
    filteredServers.forEach((s) => {
      const g = s.group ? s.group.trim() : "Unassigned";
      if (!map[g]) map[g] = [];
      map[g].push(s);
    });
    return map;
  }, [filteredServers]);

  // Top overall KPI metrics for filtered servers
  const kpiStats = useMemo(() => {
    const count = filteredServers.length;
    if (count === 0) {
      return {
        total: 0,
        onlineCount: 0,
        warningCount: 0,
        offlineCount: 0,
        avgCpuUsed: 0,
        avgCpuFree: 100,
        avgRamUsed: 0,
        avgRamFree: 100,
        avgDiskUsed: 0,
        avgDiskFree: 100,
        highLoadCount: 0
      };
    }

    let totalCpuUsed = 0;
    let totalRamUsed = 0;
    let totalDiskUsed = 0;
    let onlineCount = 0;
    let warningCount = 0;
    let offlineCount = 0;
    let highLoadCount = 0;

    filteredServers.forEach((s) => {
      if (s.status === "online") onlineCount++;
      else if (s.status === "warning") warningCount++;
      else offlineCount++;

      const res = getResourceValues(s);
      totalCpuUsed += res.cpuUsed;
      totalRamUsed += res.ramUsedPercent;
      totalDiskUsed += res.diskUsedPercent;
      if (res.isAnyHigh) highLoadCount++;
    });

    const avgCpuUsed = Math.round((totalCpuUsed / count) * 10) / 10;
    const avgCpuFree = Math.max(0, Math.round((100 - avgCpuUsed) * 10) / 10);

    const avgRamUsed = Math.round((totalRamUsed / count) * 10) / 10;
    const avgRamFree = Math.max(0, Math.round((100 - avgRamUsed) * 10) / 10);

    const avgDiskUsed = Math.round((totalDiskUsed / count) * 10) / 10;
    const avgDiskFree = Math.max(0, Math.round((100 - avgDiskUsed) * 10) / 10);

    return {
      total: count,
      onlineCount,
      warningCount,
      offlineCount,
      avgCpuUsed,
      avgCpuFree,
      avgRamUsed,
      avgRamFree,
      avgDiskUsed,
      avgDiskFree,
      highLoadCount
    };
  }, [filteredServers]);

  // Print document stats & grouping calculated strictly from targetExportServers
  const printKpiStats = useMemo(() => {
    const count = targetExportServers.length;
    if (count === 0) {
      return {
        total: 0,
        onlineCount: 0,
        warningCount: 0,
        offlineCount: 0,
        avgCpuUsed: 0,
        avgCpuFree: 100,
        avgRamUsed: 0,
        avgRamFree: 100,
        avgDiskUsed: 0,
        avgDiskFree: 100,
        highLoadCount: 0
      };
    }

    let totalCpuUsed = 0;
    let totalRamUsed = 0;
    let totalDiskUsed = 0;
    let onlineCount = 0;
    let warningCount = 0;
    let offlineCount = 0;
    let highLoadCount = 0;

    targetExportServers.forEach((s) => {
      if (s.status === "online") onlineCount++;
      else if (s.status === "warning") warningCount++;
      else offlineCount++;

      const res = getResourceValues(s);
      totalCpuUsed += res.cpuUsed;
      totalRamUsed += res.ramUsedPercent;
      totalDiskUsed += res.diskUsedPercent;
      if (res.isAnyHigh) highLoadCount++;
    });

    const avgCpuUsed = Math.round((totalCpuUsed / count) * 10) / 10;
    const avgCpuFree = Math.max(0, Math.round((100 - avgCpuUsed) * 10) / 10);
    const avgRamUsed = Math.round((totalRamUsed / count) * 10) / 10;
    const avgRamFree = Math.max(0, Math.round((100 - avgRamUsed) * 10) / 10);
    const avgDiskUsed = Math.round((totalDiskUsed / count) * 10) / 10;
    const avgDiskFree = Math.max(0, Math.round((100 - avgDiskUsed) * 10) / 10);

    return {
      total: count,
      onlineCount,
      warningCount,
      offlineCount,
      avgCpuUsed,
      avgCpuFree,
      avgRamUsed,
      avgRamFree,
      avgDiskUsed,
      avgDiskFree,
      highLoadCount
    };
  }, [targetExportServers]);

  const printGroupedServers = useMemo(() => {
    const map: Record<string, Server[]> = {};
    targetExportServers.forEach((s) => {
      const g = s.group ? s.group.trim() : "Unassigned";
      if (!map[g]) map[g] = [];
      map[g].push(s);
    });
    return map;
  }, [targetExportServers]);

  // Trigger browser print
  const handlePrint = () => {
    const originalTitle = document.title;
    const today = new Date().toISOString().split("T")[0];
    const customSuffix = selectedServerIds.length > 0 ? `_kustom_${selectedServerIds.length}_server` : (selectedGroup !== "all" ? `_${selectedGroup}` : "");
    document.title = `Laporan_Resource_Monitoring_${today}${customSuffix}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1500);
  };

  // Export to CSV
  const handleExportCsv = () => {
    const today = new Date().toISOString().split("T")[0];
    const headers = [
      "No",
      "Nama Server",
      "Alamat IP",
      "Grup Kluster",
      "Status",
      "CPU Terpakai (%)",
      "CPU Bebas (%)",
      "RAM Terpakai (%)",
      "RAM Bebas (%)",
      "RAM Total (GB)",
      "RAM Terpakai (GB)",
      "RAM Bebas (GB)",
      "Harddrive Terpakai (%)",
      "Harddrive Bebas (%)",
      "Harddrive Total (GB)",
      "Harddrive Terpakai (GB)",
      "Harddrive Bebas (GB)",
      "Sistem Operasi",
      "Latensi (ms)",
      "Terakhir Diperiksa"
    ];

    const rows = targetExportServers.map((s, idx) => {
      const res = getResourceValues(s);
      return [
        idx + 1,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.ip || ""}"`,
        `"${(s.group || "Unassigned").replace(/"/g, '""')}"`,
        `"${s.status}"`,
        res.cpuUsed,
        res.cpuFree,
        res.ramUsedPercent,
        res.ramFreePercent,
        res.ramTotalGb !== undefined ? res.ramTotalGb : "-",
        res.ramUsedGb !== undefined ? res.ramUsedGb : "-",
        res.ramFreeGb !== undefined ? res.ramFreeGb : "-",
        res.diskUsedPercent,
        res.diskFreePercent,
        res.diskTotalGb !== undefined ? res.diskTotalGb : "-",
        res.diskUsedGb !== undefined ? res.diskUsedGb : "-",
        res.diskFreeGb !== undefined ? res.diskFreeGb : "-",
        `"${(s.operatingSystem || "-").replace(/"/g, '""')}"`,
        s.latency || 0,
        `"${s.lastChecked ? new Date(s.lastChecked).toLocaleString() : "-"}"`
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const customSuffix = selectedServerIds.length > 0 ? `_kustom_${selectedServerIds.length}_server` : (selectedGroup !== "all" ? `_${selectedGroup}` : "");
    link.setAttribute("download", `laporan_resource_monitoring_${today}${customSuffix}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Color helper for resource percentages
  const getProgressColor = (percent: number) => {
    if (percent >= 85) return "bg-rose-500 text-rose-500";
    if (percent >= 70) return "bg-amber-500 text-amber-500";
    return "bg-emerald-500 text-emerald-500";
  };

  const getBadgeClass = (percent: number) => {
    if (percent >= 85) return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30";
    if (percent >= 70) return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30";
    return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30";
  };

  const toggleSort = (field: "name" | "group" | "cpu" | "ram" | "disk" | "status") => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder(field === "cpu" || field === "ram" || field === "disk" ? "desc" : "asc");
    }
  };

  return (
    <div id="tab-resource-report-content" className="space-y-6">
      {/* 1. Header Banner & Action Bar */}
      <div className="bg-white dark:bg-[#141416] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-sm dark:shadow-xl dark:shadow-black/20 print:hidden transition-colors">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                {isId ? "Laporan Pemantauan Resource" : "Resource Monitoring Report"}
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300 border border-indigo-500/20 dark:border-indigo-500/30 font-semibold">
                  CPU • RAM • Harddrive
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isId
                  ? "Kapasitas pemakaian & ruang bebas (free) prosesor CPU, memori RAM, dan harddrive per server atau grup kluster."
                  : "Utilization and free capacity report for CPU, RAM, and harddrive storage grouped by cluster or individual server."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title={isId ? "Segarkan Data" : "Refresh Data"}
              className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-3.5 py-2.5 rounded-xl flex items-center gap-2 font-medium text-xs border border-slate-300 dark:border-slate-700/60 cursor-pointer transition-all shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isId ? "Segarkan" : "Refresh"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            title={isId ? "Ekspor ke file spreadsheet CSV" : "Export to CSV spreadsheet"}
            className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white px-4 py-2.5 rounded-xl flex items-center gap-2 font-semibold text-xs border border-slate-300 dark:border-slate-700 cursor-pointer transition-all shadow-sm hover:scale-[1.02]"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {isId ? "Ekspor CSV" : "Export CSV"}
              {selectedServerIds.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold">
                  {selectedServerIds.length}
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            title={isId ? "Cetak atau simpan ke PDF standar A4" : "Print or save as standard A4 PDF"}
            className="btn-action-primary bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 font-semibold text-xs shadow-md shadow-blue-500/20 cursor-pointer transition-all hover:scale-[1.02]"
          >
            <Printer className="w-4 h-4 text-white" />
            <span className="text-white">
              {isId ? "Cetak Laporan / PDF" : "Print Report / PDF"}
              {selectedServerIds.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-white/30 text-white font-mono text-[10px] font-bold">
                  {selectedServerIds.length}
                </span>
              )}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Top Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        {/* KPI: Monitored Servers */}
        <div className="bg-white dark:bg-[#141416] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-sm dark:shadow-lg dark:shadow-black/20 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <ServerIcon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              {isId ? "Node Server Dipantau" : "Monitored Server Nodes"}
            </span>
            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
              {kpiStats.total} {isId ? "Unit" : "Total"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-mono">{kpiStats.total}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isId ? "server dalam lingkup laporan" : "nodes within report scope"}
            </span>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2 flex-wrap text-[11px]">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> {kpiStats.onlineCount} {isId ? "Normal" : "Online"}
            </span>
            {kpiStats.warningCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> {kpiStats.warningCount} {isId ? "Peringatan" : "Warn"}
              </span>
            )}
            {kpiStats.offlineCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold border border-rose-500/20 flex items-center gap-1">
                <XCircle className="w-3 h-3" /> {kpiStats.offlineCount} {isId ? "Mati" : "Down"}
              </span>
            )}
          </div>
        </div>

        {/* KPI: Average CPU */}
        <div className="bg-white dark:bg-[#141416] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-sm dark:shadow-lg dark:shadow-black/20 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              {isId ? "Rata-rata CPU" : "Average CPU"}
            </span>
            <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${getBadgeClass(kpiStats.avgCpuUsed)}`}>
              {kpiStats.avgCpuUsed}% {isId ? "Terpakai" : "Used"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{kpiStats.avgCpuUsed}%</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{isId ? "Beban Terpakai" : "Utilized"}</span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{kpiStats.avgCpuFree}%</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{isId ? "Kapasitas Bebas (Free)" : "Free (Idle)"}</span>
            </div>
          </div>

          <div className="mt-3 pt-2">
            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden flex">
              <div
                className={`h-full transition-all duration-500 ${kpiStats.avgCpuUsed > 80 ? "bg-rose-500" : kpiStats.avgCpuUsed > 60 ? "bg-amber-500" : "bg-cyan-500"}`}
                style={{ width: `${kpiStats.avgCpuUsed}%` }}
                title={`Used: ${kpiStats.avgCpuUsed}%`}
              />
              <div
                className="h-full bg-emerald-500/80 transition-all duration-500"
                style={{ width: `${kpiStats.avgCpuFree}%` }}
                title={`Free: ${kpiStats.avgCpuFree}%`}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
              <span>● {isId ? "Terpakai" : "Used"}</span>
              <span>● {isId ? "Bebas" : "Free"}</span>
            </div>
          </div>
        </div>

        {/* KPI: Average RAM */}
        <div className="bg-white dark:bg-[#141416] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-sm dark:shadow-lg dark:shadow-black/20 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              {isId ? "Rata-rata RAM" : "Average RAM"}
            </span>
            <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${getBadgeClass(kpiStats.avgRamUsed)}`}>
              {kpiStats.avgRamUsed}% {isId ? "Terpakai" : "Used"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{kpiStats.avgRamUsed}%</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{isId ? "Memori Terpakai" : "RAM Used"}</span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{kpiStats.avgRamFree}%</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{isId ? "Memori Bebas (Free)" : "RAM Free"}</span>
            </div>
          </div>

          <div className="mt-3 pt-2">
            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden flex">
              <div
                className={`h-full transition-all duration-500 ${kpiStats.avgRamUsed > 80 ? "bg-rose-500" : kpiStats.avgRamUsed > 60 ? "bg-amber-500" : "bg-violet-500"}`}
                style={{ width: `${kpiStats.avgRamUsed}%` }}
                title={`Used: ${kpiStats.avgRamUsed}%`}
              />
              <div
                className="h-full bg-emerald-500/80 transition-all duration-500"
                style={{ width: `${kpiStats.avgRamFree}%` }}
                title={`Free: ${kpiStats.avgRamFree}%`}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
              <span>● {isId ? "Terpakai" : "Used"}</span>
              <span>● {isId ? "Bebas" : "Free"}</span>
            </div>
          </div>
        </div>

        {/* KPI: Average Harddrive */}
        <div className="bg-white dark:bg-[#141416] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-sm dark:shadow-lg dark:shadow-black/20 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              {isId ? "Rata-rata Harddrive" : "Average Harddrive"}
            </span>
            <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${getBadgeClass(kpiStats.avgDiskUsed)}`}>
              {kpiStats.avgDiskUsed}% {isId ? "Terpakai" : "Used"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{kpiStats.avgDiskUsed}%</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{isId ? "Storage Terpakai" : "Disk Used"}</span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{kpiStats.avgDiskFree}%</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{isId ? "Storage Bebas (Free)" : "Disk Free"}</span>
            </div>
          </div>

          <div className="mt-3 pt-2">
            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden flex">
              <div
                className={`h-full transition-all duration-500 ${kpiStats.avgDiskUsed > 80 ? "bg-rose-500" : kpiStats.avgDiskUsed > 60 ? "bg-amber-500" : "bg-amber-500"}`}
                style={{ width: `${kpiStats.avgDiskUsed}%` }}
                title={`Used: ${kpiStats.avgDiskUsed}%`}
              />
              <div
                className="h-full bg-emerald-500/80 transition-all duration-500"
                style={{ width: `${kpiStats.avgDiskFree}%` }}
                title={`Free: ${kpiStats.avgDiskFree}%`}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
              <span>● {isId ? "Terpakai" : "Used"}</span>
              <span>● {isId ? "Bebas" : "Free"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Interactive Filter & Settings Card */}
      <div className="bg-white dark:bg-[#141416] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm dark:shadow-lg dark:shadow-black/20 print:hidden transition-colors">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isId ? "Opsi Filter & Pengelompokan Resource" : "Resource Filter & Grouping Options"}
            </h3>
          </div>

          {/* Mode Switcher: Berdasarkan Grup vs Berdasarkan Server */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#1e1e21] p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("by_group")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${viewMode === "by_group"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isId ? "Berdasarkan Grup" : "By Group"}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("by_server")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${viewMode === "by_server"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <ServerIcon className="w-3.5 h-3.5" />
              <span>{isId ? "Berdasarkan Server" : "By Server"}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Group Filter */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              {isId ? "Filter Grup Kluster" : "Cluster Group"}
            </label>
            <div className="relative">
              <select
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-800 dark:text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500 cursor-pointer appearance-none"
              >
                <option value="all">{isId ? "Semua Grup Kluster" : "All Cluster Groups"}</option>
                {allGroups.map((g) => (
                  <option key={g} value={g}>
                    {g} ({servers.filter((s) => s.group?.trim() === g).length})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>

          {/* Custom Server Selection (Checkbox Multi-Select Dropdown) */}
          <div className="space-y-1.5 relative">
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                {isId ? "Pilih Server (Checkbox)" : "Custom Servers (Checkbox)"}
              </label>
              {selectedServerIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                >
                  {isId ? "Reset" : "Reset"}
                </button>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsServerDropdownOpen(!isServerDropdownOpen)}
                className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-800 dark:text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500 cursor-pointer flex items-center justify-between text-left gap-2"
              >
                <span className="truncate">
                  {selectedServerIds.length === 0
                    ? (isId ? "Semua Server (Default)" : "All Servers (Default)")
                    : selectedServerIds.length === 1
                    ? servers.find(s => s.id === selectedServerIds[0])?.name || selectedServerIds[0]
                    : isId
                    ? `${selectedServerIds.length} Server Dipilih (Kustom)`
                    : `${selectedServerIds.length} Servers Selected (Custom)`}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isServerDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {isServerDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setIsServerDropdownOpen(false)} />
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white dark:bg-[#1e1e21] border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl p-2.5 space-y-2 max-h-72 flex flex-col">
                    {/* Search inside dropdown */}
                    <div className="relative shrink-0">
                      <input
                        type="text"
                        value={serverDropdownSearch}
                        onChange={(e) => setServerDropdownSearch(e.target.value)}
                        placeholder={isId ? "Cari nama server atau IP..." : "Search server name or IP..."}
                        className="w-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 py-1.5 pl-7 pr-3 rounded-lg text-xs border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500"
                      />
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
                    </div>

                    {/* Quick select buttons */}
                    <div className="flex items-center justify-between gap-1 text-[11px] pb-1 border-b border-slate-100 dark:border-slate-800 shrink-0">
                      <button
                        type="button"
                        onClick={selectAllVisible}
                        className="text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                      >
                        {isId ? `Pilih Semua (${serversInScope.length})` : `Select All (${serversInScope.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={clearSelection}
                        className="text-slate-500 hover:text-rose-500 font-semibold cursor-pointer"
                      >
                        {isId ? "Kosongkan" : "Clear"}
                      </button>
                    </div>

                    {/* List of servers with checkboxes */}
                    <div className="overflow-y-auto space-y-0.5 flex-1 pr-1">
                      {searchedDropdownServers.map((s) => {
                        const isChecked = selectedServerIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-xs transition-colors ${
                              isChecked
                                ? "bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-medium"
                                : "hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleServerSelection(s.id)}
                              className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-semibold">{s.name}</span>
                                <span className="text-[10px] font-mono text-slate-400 shrink-0">{s.ip}</span>
                              </div>
                              {s.group && (
                                <span className="text-[9px] text-slate-500 dark:text-slate-400 block truncate">
                                  {s.group}
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Search Query */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              {isId ? "Cari Nama / IP / OS" : "Search Name / IP / OS"}
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isId ? "Ketik nama server atau IP..." : "Search server name or IP..."}
                className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-800 dark:text-slate-200 py-2.5 pl-3 pr-8 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Resource Alert Filter */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              {isId ? "Ambang Beban Tinggi" : "Load Threshold"}
            </label>
            <div className="relative">
              <select
                value={resourceAlertFilter}
                onChange={(e) => setResourceAlertFilter(e.target.value as any)}
                className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-800 dark:text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500 cursor-pointer appearance-none"
              >
                <option value="all">{isId ? "Semua Utilisasi Beban" : "All Utilization Levels"}</option>
                <option value="any_high">{isId ? "Beban Tinggi (CPU/RAM/Disk ≥ 80%)" : "High Load (Any ≥ 80%)"}</option>
                <option value="high_cpu">{isId ? "CPU Tinggi Saja (≥ 80%)" : "High CPU Only (≥ 80%)"}</option>
                <option value="high_ram">{isId ? "RAM Tinggi Saja (≥ 80%)" : "High RAM Only (≥ 80%)"}</option>
                <option value="high_disk">{isId ? "Harddrive Penuh Saja (≥ 80%)" : "High Harddrive Only (≥ 80%)"}</option>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Quick status tabs & total indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-500 font-semibold mr-1">{isId ? "Status Node:" : "Node Status:"}</span>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${statusFilter === "all"
                  ? "bg-indigo-600 text-white font-bold"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
                }`}
            >
              {isId ? "Semua" : "All"} ({servers.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("online")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${statusFilter === "online"
                  ? "bg-emerald-600 text-white font-bold"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
                }`}
            >
              {isId ? "Normal" : "Online"} ({servers.filter((s) => s.status === "online").length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("warning")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${statusFilter === "warning"
                  ? "bg-amber-600 text-white font-bold"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
                }`}
            >
              {isId ? "Peringatan" : "Warning"} ({servers.filter((s) => s.status === "warning").length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("offline")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${statusFilter === "offline"
                  ? "bg-rose-600 text-white font-bold"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
                }`}
            >
              {isId ? "Mati" : "Offline"} ({servers.filter((s) => s.status === "offline").length})
            </button>

            {selectedServerIds.length > 0 && (
              <button
                type="button"
                onClick={() => setShowOnlySelected(!showOnlySelected)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  showOnlySelected
                    ? "bg-blue-600 text-white font-bold shadow-sm"
                    : "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                }`}
                title={isId ? "Filter tampilan hanya server yang dicentang" : "Filter view to only checked servers"}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{isId ? `Hanya Dicentang (${selectedServerIds.length})` : `Checked Only (${selectedServerIds.length})`}</span>
              </button>
            )}
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-3">
            {selectedServerIds.length > 0 && (
              <span className="text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1">
                <CheckSquare className="w-3.5 h-3.5" />
                {selectedServerIds.length} {isId ? "server dipilih" : "servers selected"}
              </span>
            )}
            <div>
              {isId ? "Menampilkan" : "Showing"}{" "}
              <span className="font-bold text-slate-900 dark:text-white">{filteredServers.length}</span>{" "}
              {isId ? "dari total" : "of"}{" "}
              <span className="font-bold text-slate-700 dark:text-slate-300">{servers.length}</span> server
            </div>
          </div>
        </div>
      </div>

      {/* Custom Selected Servers Action Banner */}
      {selectedServerIds.length > 0 && (
        <div className="bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-sm print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <CheckSquare className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                {isId
                  ? `${selectedServerIds.length} server kustom dipilih untuk ekspor CSV & PDF`
                  : `${selectedServerIds.length} custom servers selected for CSV & PDF export`}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isId
                  ? "Pilihan checkbox aktif: Dokumen cetak PDF dan file spreadsheet CSV hanya akan menyertakan server yang dicentang."
                  : "Active checkbox selection: PDF print document and CSV spreadsheet will only export checked servers."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={clearSelection}
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 cursor-pointer transition-all"
            >
              {isId ? "Batalkan Pilihan (Reset)" : "Clear Selection (Reset)"}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>{isId ? `Ekspor CSV (${selectedServerIds.length})` : `Export CSV (${selectedServerIds.length})`}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
            >
              <Printer className="w-3.5 h-3.5 text-white" />
              <span>{isId ? `Cetak PDF (${selectedServerIds.length})` : `Print PDF (${selectedServerIds.length})`}</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. MAIN CONTENT VIEW (Interactive Screen Layout) */}
      <div className="space-y-6 print:hidden">
        {filteredServers.length === 0 ? (
          <div className="bg-white dark:bg-[#141416] p-12 rounded-3xl border border-slate-200 dark:border-slate-800 text-center space-y-3 shadow-sm">
            <ServerIcon className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto" />
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              {isId ? "Tidak Ada Server yang Cocok" : "No Servers Matched Your Criteria"}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {isId
                ? "Silakan ubah filter grup, kata kunci pencarian, atau ambang batas utilisasi untuk menampilkan data resource."
                : "Try clearing search filters or selecting another group to view server resource telemetry."}
            </p>
          </div>
        ) : viewMode === "by_group" ? (
          /* ========================================================
             VIEW MODE A: GROUPED BY CLUSTER GROUP
             ======================================================== */
          <div className="space-y-6">
            {Object.keys(groupedServers).map((groupName) => {
              const groupList = groupedServers[groupName];
              // Calculate group averages
              const groupCount = groupList.length;
              const gCpu = Math.round((groupList.reduce((acc, s) => acc + getResourceValues(s).cpuUsed, 0) / groupCount) * 10) / 10;
              const gCpuFree = Math.max(0, Math.round((100 - gCpu) * 10) / 10);

              const gRam = Math.round((groupList.reduce((acc, s) => acc + getResourceValues(s).ramUsedPercent, 0) / groupCount) * 10) / 10;
              const gRamFree = Math.max(0, Math.round((100 - gRam) * 10) / 10);

              const gDisk = Math.round((groupList.reduce((acc, s) => acc + getResourceValues(s).diskUsedPercent, 0) / groupCount) * 10) / 10;
              const gDiskFree = Math.max(0, Math.round((100 - gDisk) * 10) / 10);

              return (
                <div key={groupName} className="bg-white dark:bg-[#141416] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-xl dark:shadow-black/20 transition-colors">
                  {/* Group Header Banner with Cluster Aggregation */}
                  <div className="p-4 sm:p-5 bg-slate-100 dark:bg-gradient-to-r dark:from-slate-900/90 dark:via-[#18181b] dark:to-slate-900/90 border-b border-slate-200 dark:border-slate-800/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-slate-900 dark:text-white text-base tracking-wide uppercase">{groupName}</h3>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-semibold">
                            {groupCount} {isId ? "Node Server" : "Nodes"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isId ? "Ringkasan rata-rata utilisasi & kapasitas kluster" : "Cluster aggregated utilization averages"}
                        </p>
                      </div>
                    </div>

                    {/* Cluster Resource Averages summary pill */}
                    <div className="flex items-center gap-2 sm:gap-4 flex-wrap bg-white dark:bg-[#141416]/80 px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 font-mono text-xs shadow-sm dark:shadow-none">
                      {/* CPU Avg */}
                      <div className="flex items-center gap-2">
                        <Cpu className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase leading-none font-sans font-semibold">CPU Rata-rata</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {gCpu}% <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">({gCpuFree}% Free)</span>
                          </span>
                        </div>
                      </div>

                      <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />

                      {/* RAM Avg */}
                      <div className="flex items-center gap-2">
                        <Activity className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase leading-none font-sans font-semibold">RAM Rata-rata</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {gRam}% <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">({gRamFree}% Free)</span>
                          </span>
                        </div>
                      </div>

                      <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />

                      {/* Harddrive Avg */}
                      <div className="flex items-center gap-2">
                        <HardDrive className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase leading-none font-sans font-semibold">Harddrive Rata-rata</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {gDisk}% <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">({gDiskFree}% Free)</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Group Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800">
                          <th className="py-3 px-3 w-10 text-center">
                            <input
                              type="checkbox"
                              title={isId ? "Pilih / Batalkan Semua di Kluster Ini" : "Select / Deselect All in This Cluster"}
                              checked={groupList.length > 0 && groupList.every((s) => selectedServerIds.includes(s.id))}
                              onChange={() => toggleGroupSelection(groupList)}
                              className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-4">{isId ? "Server Node & IP" : "Server Node & IP"}</th>
                          <th className="py-3 px-3 text-center">{isId ? "Status" : "Status"}</th>
                          <th className="py-3 px-4 min-w-[180px]">
                            <div className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400">
                              <Cpu className="w-3.5 h-3.5" />
                              <span>{isId ? "CPU (Terpakai / Bebas)" : "CPU (Used / Free)"}</span>
                            </div>
                          </th>
                          <th className="py-3 px-4 min-w-[200px]">
                            <div className="flex items-center gap-1.5 text-violet-600 dark:text-violet-400">
                              <Activity className="w-3.5 h-3.5" />
                              <span>{isId ? "RAM (Terpakai / Bebas)" : "RAM (Used / Free)"}</span>
                            </div>
                          </th>
                          <th className="py-3 px-4 min-w-[200px]">
                            <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                              <HardDrive className="w-3.5 h-3.5" />
                              <span>{isId ? "Harddrive (Terpakai / Bebas)" : "Harddrive (Used / Free)"}</span>
                            </div>
                          </th>
                          <th className="py-3 px-4 text-right">{isId ? "Latensi" : "Latency"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {groupList.map((s) => {
                          const res = getResourceValues(s);
                          return (
                            <tr
                              key={s.id}
                              className={`${
                                selectedServerIds.includes(s.id)
                                  ? "bg-blue-50/70 dark:bg-blue-950/25"
                                  : "hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                              } transition-colors`}
                            >
                              {/* Checkbox column */}
                              <td className="py-3 px-3 text-center w-10">
                                <input
                                  type="checkbox"
                                  title={isId ? `Pilih server ${s.name}` : `Select server ${s.name}`}
                                  checked={selectedServerIds.includes(s.id)}
                                  onChange={() => toggleServerSelection(s.id)}
                                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                              </td>

                              {/* Server & IP */}
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                  <span>{s.name}</span>
                                  {s.operatingSystem && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono border border-slate-200 dark:border-slate-700">
                                      {s.operatingSystem}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                                  <span>{s.ip}</span>
                                  <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase">({s.monitoringType})</span>
                                </div>
                              </td>

                              {/* Status */}
                              <td className="py-3 px-3 text-center">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${s.status === "online"
                                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                      : s.status === "warning"
                                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                                    }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${s.status === "online"
                                        ? "bg-emerald-500"
                                        : s.status === "warning"
                                          ? "bg-amber-500"
                                          : "bg-rose-500"
                                      }`}
                                  />
                                  {s.status === "online" ? "Online" : s.status === "warning" ? "Warn" : "Down"}
                                </span>
                              </td>

                              {/* CPU Column */}
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-xs font-mono">
                                    <span className={`font-bold ${res.cpuUsed > 80 ? "text-rose-600 dark:text-rose-400" : res.cpuUsed > 60 ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                                      {res.cpuUsed}% <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{isId ? "Terpakai" : "Used"}</span>
                                    </span>
                                    <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                                      {res.cpuFree}% <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{isId ? "Bebas" : "Free"}</span>
                                    </span>
                                  </div>
                                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                                    <div
                                      className={`h-full ${res.cpuUsed > 80 ? "bg-rose-500" : res.cpuUsed > 60 ? "bg-amber-500" : "bg-cyan-500"}`}
                                      style={{ width: `${res.cpuUsed}%` }}
                                    />
                                    <div className="h-full bg-emerald-500/80" style={{ width: `${res.cpuFree}%` }} />
                                  </div>
                                </div>
                              </td>

                              {/* RAM Column */}
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-xs font-mono">
                                    <span className={`font-bold ${res.ramUsedPercent > 80 ? "text-rose-600 dark:text-rose-400" : res.ramUsedPercent > 60 ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                                      {res.ramUsedPercent}%{" "}
                                      {res.ramUsedGb !== undefined && (
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.ramUsedGb} GB)</span>
                                      )}
                                    </span>
                                    <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                                      {res.ramFreePercent}%{" "}
                                      {res.ramFreeGb !== undefined && (
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.ramFreeGb} GB)</span>
                                      )}
                                    </span>
                                  </div>
                                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                                    <div
                                      className={`h-full ${res.ramUsedPercent > 80 ? "bg-rose-500" : res.ramUsedPercent > 60 ? "bg-amber-500" : "bg-violet-500"}`}
                                      style={{ width: `${res.ramUsedPercent}%` }}
                                    />
                                    <div className="h-full bg-emerald-500/80" style={{ width: `${res.ramFreePercent}%` }} />
                                  </div>
                                  {res.ramTotalGb !== undefined && (
                                    <div className="text-[10px] text-slate-500 font-mono text-right">
                                      Total: {res.ramTotalGb} GB
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* Harddrive Column */}
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-xs font-mono">
                                    <span className={`font-bold ${res.diskUsedPercent > 80 ? "text-rose-600 dark:text-rose-400" : res.diskUsedPercent > 60 ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                                      {res.diskUsedPercent}%{" "}
                                      {res.diskUsedGb !== undefined && (
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.diskUsedGb} GB)</span>
                                      )}
                                    </span>
                                    <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                                      {res.diskFreePercent}%{" "}
                                      {res.diskFreeGb !== undefined && (
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.diskFreeGb} GB)</span>
                                      )}
                                    </span>
                                  </div>
                                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                                    <div
                                      className={`h-full ${res.diskUsedPercent > 80 ? "bg-rose-500" : res.diskUsedPercent > 60 ? "bg-amber-500" : "bg-amber-500"}`}
                                      style={{ width: `${res.diskUsedPercent}%` }}
                                    />
                                    <div className="h-full bg-emerald-500/80" style={{ width: `${res.diskFreePercent}%` }} />
                                  </div>
                                  {res.diskTotalGb !== undefined && (
                                    <div className="text-[10px] text-slate-500 font-mono text-right">
                                      Total: {res.diskTotalGb} GB
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* Latency / SLA */}
                              <td className="py-3 px-4 text-right font-mono">
                                <span className={s.latency > 100 ? "text-amber-600 dark:text-amber-400 font-bold" : "text-slate-700 dark:text-slate-300"}>
                                  {s.latency || 0} ms
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ========================================================
             VIEW MODE B: FLAT LIST SORTABLE BY SERVER
             ======================================================== */
          <div className="bg-white dark:bg-[#141416] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-xl dark:shadow-black/20 transition-colors">
            <div className="p-4 bg-slate-100 dark:bg-gradient-to-r dark:from-slate-900/90 dark:to-[#18181b] border-b border-slate-200 dark:border-slate-800/80 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <ServerIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-extrabold text-slate-900 dark:text-white text-sm uppercase tracking-wider">
                  {isId ? "Daftar Terpadu Seluruh Server" : "Unified Server Nodes Resource Telemetry"}
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {filteredServers.length} {isId ? "server ditemukan" : "servers listed"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800">
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        title={isId ? "Pilih / Batalkan Semua Server Terlihat" : "Select / Deselect All Visible Servers"}
                        checked={filteredServers.length > 0 && filteredServers.every((s) => selectedServerIds.includes(s.id))}
                        onChange={() => toggleAllFlatSelection()}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                    </th>
                    <th
                      className="py-3 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                      onClick={() => toggleSort("name")}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{isId ? "Nama Server Node" : "Server Node"}</span>
                        {sortField === "name" && (
                          <span className="text-indigo-600 dark:text-indigo-400">{sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}</span>
                        )}
                      </div>
                    </th>
                    <th
                      className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                      onClick={() => toggleSort("group")}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{isId ? "Grup Kluster" : "Cluster Group"}</span>
                        {sortField === "group" && (
                          <span className="text-indigo-600 dark:text-indigo-400">{sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}</span>
                        )}
                      </div>
                    </th>
                    <th
                      className="py-3 px-3 text-center cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                      onClick={() => toggleSort("status")}
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>Status</span>
                        {sortField === "status" && (
                          <span className="text-indigo-600 dark:text-indigo-400">{sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}</span>
                        )}
                      </div>
                    </th>
                    <th
                      className="py-3 px-4 min-w-[190px] cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                      onClick={() => toggleSort("cpu")}
                    >
                      <div className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400">
                        <Cpu className="w-3.5 h-3.5" />
                        <span>{isId ? "CPU (Terpakai / Bebas)" : "CPU (Used / Free)"}</span>
                        {sortField === "cpu" && (
                          <span className="text-indigo-600 dark:text-indigo-400">{sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}</span>
                        )}
                      </div>
                    </th>
                    <th
                      className="py-3 px-4 min-w-[200px] cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                      onClick={() => toggleSort("ram")}
                    >
                      <div className="flex items-center gap-1.5 text-violet-600 dark:text-violet-400">
                        <Activity className="w-3.5 h-3.5" />
                        <span>{isId ? "RAM (Terpakai / Bebas)" : "RAM (Used / Free)"}</span>
                        {sortField === "ram" && (
                          <span className="text-indigo-600 dark:text-indigo-400">{sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}</span>
                        )}
                      </div>
                    </th>
                    <th
                      className="py-3 px-4 min-w-[200px] cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
                      onClick={() => toggleSort("disk")}
                    >
                      <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                        <HardDrive className="w-3.5 h-3.5" />
                        <span>{isId ? "Harddrive (Terpakai / Bebas)" : "Harddrive (Used / Free)"}</span>
                        {sortField === "disk" && (
                          <span className="text-indigo-600 dark:text-indigo-400">{sortOrder === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}</span>
                        )}
                      </div>
                    </th>
                    <th className="py-3 px-4 text-right">{isId ? "Latensi" : "Latency"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredServers.map((s) => {
                    const res = getResourceValues(s);
                    return (
                      <tr
                        key={s.id}
                        className={`${
                          selectedServerIds.includes(s.id)
                            ? "bg-blue-50/70 dark:bg-blue-950/25"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                        } transition-colors`}
                      >
                        {/* Checkbox column */}
                        <td className="py-3 px-3 text-center w-10">
                          <input
                            type="checkbox"
                            title={isId ? `Pilih server ${s.name}` : `Select server ${s.name}`}
                            checked={selectedServerIds.includes(s.id)}
                            onChange={() => toggleServerSelection(s.id)}
                            className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>{s.name}</span>
                            {s.operatingSystem && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono border border-slate-200 dark:border-slate-700">
                                {s.operatingSystem}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">{s.ip}</div>
                        </td>

                        <td className="py-3 px-3">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px] border border-slate-200 dark:border-slate-700">
                            {s.group || "Unassigned"}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${s.status === "online"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                : s.status === "warning"
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                              }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${s.status === "online"
                                  ? "bg-emerald-500"
                                  : s.status === "warning"
                                    ? "bg-amber-500"
                                    : "bg-rose-500"
                                }`}
                            />
                            {s.status === "online" ? "Online" : s.status === "warning" ? "Warn" : "Down"}
                          </span>
                        </td>

                        {/* CPU */}
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-xs font-mono">
                              <span className={`font-bold ${res.cpuUsed > 80 ? "text-rose-600 dark:text-rose-400" : res.cpuUsed > 60 ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                                {res.cpuUsed}% <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{isId ? "Pakai" : "Used"}</span>
                              </span>
                              <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                                {res.cpuFree}% <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{isId ? "Free" : "Free"}</span>
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                              <div
                                className={`h-full ${res.cpuUsed > 80 ? "bg-rose-500" : res.cpuUsed > 60 ? "bg-amber-500" : "bg-cyan-500"}`}
                                style={{ width: `${res.cpuUsed}%` }}
                              />
                              <div className="h-full bg-emerald-500/80" style={{ width: `${res.cpuFree}%` }} />
                            </div>
                          </div>
                        </td>

                        {/* RAM */}
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-xs font-mono">
                              <span className={`font-bold ${res.ramUsedPercent > 80 ? "text-rose-600 dark:text-rose-400" : res.ramUsedPercent > 60 ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                                {res.ramUsedPercent}%{" "}
                                {res.ramUsedGb !== undefined && (
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.ramUsedGb} GB)</span>
                                )}
                              </span>
                              <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                                {res.ramFreePercent}%{" "}
                                {res.ramFreeGb !== undefined && (
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.ramFreeGb} GB)</span>
                                )}
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                              <div
                                className={`h-full ${res.ramUsedPercent > 80 ? "bg-rose-500" : res.ramUsedPercent > 60 ? "bg-amber-500" : "bg-violet-500"}`}
                                style={{ width: `${res.ramUsedPercent}%` }}
                              />
                              <div className="h-full bg-emerald-500/80" style={{ width: `${res.ramFreePercent}%` }} />
                            </div>
                            {res.ramTotalGb !== undefined && (
                              <div className="text-[10px] text-slate-500 font-mono text-right">
                                Total: {res.ramTotalGb} GB
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Harddrive */}
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center text-xs font-mono">
                              <span className={`font-bold ${res.diskUsedPercent > 80 ? "text-rose-600 dark:text-rose-400" : res.diskUsedPercent > 60 ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                                {res.diskUsedPercent}%{" "}
                                {res.diskUsedGb !== undefined && (
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.diskUsedGb} GB)</span>
                                )}
                              </span>
                              <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                                {res.diskFreePercent}%{" "}
                                {res.diskFreeGb !== undefined && (
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({res.diskFreeGb} GB)</span>
                                )}
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                              <div
                                className={`h-full ${res.diskUsedPercent > 80 ? "bg-rose-500" : res.diskUsedPercent > 60 ? "bg-amber-500" : "bg-amber-500"}`}
                                style={{ width: `${res.diskUsedPercent}%` }}
                              />
                              <div className="h-full bg-emerald-500/80" style={{ width: `${res.diskFreePercent}%` }} />
                            </div>
                            {res.diskTotalGb !== undefined && (
                              <div className="text-[10px] text-slate-500 font-mono text-right">
                                Total: {res.diskTotalGb} GB
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Latency */}
                        <td className="py-3 px-4 text-right font-mono">
                          <span className={s.latency > 100 ? "text-amber-600 dark:text-amber-400 font-bold" : "text-slate-700 dark:text-slate-300"}>
                            {s.latency || 0} ms
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================
          5. DEDICATED PRINT / PDF EXPORT CONTAINER
          (Portaled to document.body to bypass <main className="no-print">)
          ======================================================== */}
      {typeof document !== "undefined" &&
        createPortal(
          <div
            id="resource-report-print-document"
            className="print-only print-report-container bg-white text-slate-900 p-8 space-y-6 w-full"
          >
            {/* Document Header */}
            <div className="border-b-2 border-slate-900 pb-5 flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                  {isId ? "Laporan Pemantauan Kapasitas Resource Server" : "Server Resource Capacity Monitoring Report"}
                </h1>
                <p className="text-xs text-slate-600 mt-1 font-mono">
                  ServerGuard Suite Enterprise • CPU, RAM, & Harddrive Utilization Telemetry
                </p>
                <div className="mt-3 text-xs text-slate-700 space-y-0.5">
                  <p>
                    <span className="font-semibold">{isId ? "Lingkup Kluster:" : "Cluster Scope:"}</span>{" "}
                    <span className="font-bold text-slate-900">
                      {selectedGroup === "all" ? (isId ? "Semua Kluster Server" : "All Server Clusters") : selectedGroup}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold">{isId ? "Lingkup Server:" : "Server Scope:"}</span>{" "}
                    <span className="font-bold text-slate-900">
                      {selectedServerIds.length > 0
                        ? (isId ? `${targetExportServers.length} Server Kustom Terpilih (Pilihan Pengguna)` : `${targetExportServers.length} Custom Selected Servers (User Selection)`)
                        : (isId ? `Semua Server dalam Lingkup (${targetExportServers.length} Unit)` : `All Servers in Scope (${targetExportServers.length} Units)`)}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold">{isId ? "Tanggal & Waktu Cetak:" : "Print Date & Time:"}</span>{" "}
                    {new Date().toLocaleDateString(isId ? "id-ID" : "en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric"
                    })}
                  </p>
                </div>
              </div>

              <div className="text-right font-mono shrink-0">
                <div className="text-2xl font-black text-blue-600">{printKpiStats.total} Nodes</div>
                <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                  {isId ? "Total Server Terlapor" : "Total Reported Nodes"}
                </p>
              </div>
            </div>

            {/* Executive Summary Stats Table */}
            <div className="print-avoid-break bg-slate-50 p-4 rounded-xl border border-slate-300">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                {isId ? "Ringkasan Rata-rata Kapasitas Keseluruhan" : "Overall Average Capacity Summary"}
              </h4>
              <div className="grid grid-cols-4 gap-4 text-xs font-mono">
                <div className="border-r border-slate-200 pr-2">
                  <span className="text-[10px] text-slate-500 block">Status Server</span>
                  <span className="font-bold text-slate-900">
                    {printKpiStats.onlineCount} Normal / {printKpiStats.warningCount} Warn / {printKpiStats.offlineCount} Down
                  </span>
                </div>
                <div className="border-r border-slate-200 pr-2">
                  <span className="text-[10px] text-slate-500 block">Rata-rata CPU</span>
                  <span className="font-bold text-blue-600">Terpakai: {printKpiStats.avgCpuUsed}%</span>
                  <span className="text-[10px] text-emerald-600 block">Free: {printKpiStats.avgCpuFree}%</span>
                </div>
                <div className="border-r border-slate-200 pr-2">
                  <span className="text-[10px] text-slate-500 block">Rata-rata RAM</span>
                  <span className="font-bold text-indigo-600">Terpakai: {printKpiStats.avgRamUsed}%</span>
                  <span className="text-[10px] text-emerald-600 block">Free: {printKpiStats.avgRamFree}%</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Rata-rata Harddrive</span>
                  <span className="font-bold text-amber-600">Terpakai: {printKpiStats.avgDiskUsed}%</span>
                  <span className="text-[10px] text-emerald-600 block">Free: {printKpiStats.avgDiskFree}%</span>
                </div>
              </div>
            </div>

            {/* Tables per Cluster in Print Layout */}
            <div className="space-y-6">
              {Object.keys(printGroupedServers).map((groupName) => {
                const groupList = printGroupedServers[groupName];
                const gCount = groupList.length;
                const gCpu = Math.round((groupList.reduce((acc, s) => acc + getResourceValues(s).cpuUsed, 0) / gCount) * 10) / 10;
                const gRam = Math.round((groupList.reduce((acc, s) => acc + getResourceValues(s).ramUsedPercent, 0) / gCount) * 10) / 10;
                const gDisk = Math.round((groupList.reduce((acc, s) => acc + getResourceValues(s).diskUsedPercent, 0) / gCount) * 10) / 10;

                return (
                  <div key={groupName} className="print-avoid-break space-y-2">
                    <div className="flex justify-between items-end border-b border-slate-400 pb-1">
                      <h3 className="font-black text-slate-900 text-sm uppercase tracking-wide">
                        {groupName} ({gCount} Server)
                      </h3>
                      <div className="text-[11px] font-mono text-slate-700 space-x-3">
                        <span>CPU Avg: <strong>{gCpu}%</strong></span>
                        <span>RAM Avg: <strong>{gRam}%</strong></span>
                        <span>Disk Avg: <strong>{gDisk}%</strong></span>
                      </div>
                    </div>

                    <table className="w-full text-xs text-left border-collapse border border-slate-300">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                          <th className="py-2 px-2 border border-slate-300">{isId ? "Nama Server Node" : "Server Node"}</th>
                          <th className="py-2 px-2 border border-slate-300">IP Address</th>
                          <th className="py-2 px-2 text-center border border-slate-300">Status</th>
                          <th className="py-2 px-2 text-center border border-slate-300">CPU Terpakai</th>
                          <th className="py-2 px-2 text-center border border-slate-300">CPU Bebas</th>
                          <th className="py-2 px-2 text-center border border-slate-300">RAM Terpakai</th>
                          <th className="py-2 px-2 text-center border border-slate-300">RAM Bebas</th>
                          <th className="py-2 px-2 text-center border border-slate-300">Harddrive Terpakai</th>
                          <th className="py-2 px-2 text-center border border-slate-300">Harddrive Bebas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300 font-mono text-[11px]">
                        {groupList.map((s, idx) => {
                          const res = getResourceValues(s);
                          return (
                            <tr key={idx} className="border-b border-slate-300">
                              <td className="py-1.5 px-2 font-bold text-slate-900 border border-slate-300 font-sans">
                                {s.name}
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">{s.ip}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 font-bold">
                                {s.status.toUpperCase()}
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 font-bold text-slate-900">
                                {res.cpuUsed}%
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 text-emerald-700 font-bold">
                                {res.cpuFree}%
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 font-bold text-slate-900">
                                {res.ramUsedPercent}% {res.ramUsedGb !== undefined ? `(${res.ramUsedGb}GB)` : ""}
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 text-emerald-700 font-bold">
                                {res.ramFreePercent}% {res.ramFreeGb !== undefined ? `(${res.ramFreeGb}GB)` : ""}
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 font-bold text-slate-900">
                                {res.diskUsedPercent}% {res.diskUsedGb !== undefined ? `(${res.diskUsedGb}GB)` : ""}
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300 text-emerald-700 font-bold">
                                {res.diskFreePercent}% {res.diskFreeGb !== undefined ? `(${res.diskFreeGb}GB)` : ""}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>

            {/* Signature & Approval Block */}
            <div className="print-avoid-break pt-8 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs font-sans text-slate-700">
              <div>
                <p className="font-bold text-slate-900">{isId ? "Dibuat Oleh:" : "Prepared By:"}</p>
                <div className="mt-14 border-t border-slate-400 pt-1 w-48">
                  <p className="font-semibold">{isId ? "Administrator Sistem" : "System Administrator"}</p>
                  <p className="text-[10px] text-slate-500 font-mono">Date: ____________________</p>
                </div>
              </div>
              <div className="text-right flex flex-col items-end">
                <p className="font-bold text-slate-900">{isId ? "Disetujui Oleh:" : "Approved By:"}</p>
                <div className="mt-14 border-t border-slate-400 pt-1 w-48 text-left">
                  <p className="font-semibold">{isId ? "IT Infrastructure Lead" : "IT Infrastructure Lead"}</p>
                  <p className="text-[10px] text-slate-500 font-mono">Date: ____________________</p>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

