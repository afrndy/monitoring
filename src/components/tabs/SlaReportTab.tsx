import React, { useState } from "react";
import { Server } from "../../types";
import { SlaDatePickerInput } from "../common/SlaDatePickerInput";
import { 
  FileText, 
  Printer, 
  Calendar, 
  ChevronDown, 
  Info, 
  AlertCircle 
} from "lucide-react";

import { useLanguage } from "../../i18n";

export interface SlaReportTabProps {
  servers: Server[];
  exclusions: any[];
  selectedSlaStartDate: string;
  setSelectedSlaStartDate: (val: string) => void;
  selectedSlaEndDate: string;
  setSelectedSlaEndDate: (val: string) => void;
  selectedSlaYear: string;
  setSelectedSlaYear: (val: string) => void;
  selectedSlaMonth: string;
  setSelectedSlaMonth: (val: string) => void;
  selectedSlaGroups: string[];
  setSelectedSlaGroups: (groups: string[]) => void;
  slaTotalMinutes: number;
  filteredAverageSla: number | string;
  groupedFilteredSlaServers: Record<string, Server[]>;
  filteredSlaServers: Server[];
  filteredAverageGrossSla: number;
  filteredAverageNetSla: number;
  filteredAverageDowntimePercent: number | string;
  filteredAverageDowntimeMinutes: number;
  getServerGrossSla: (s: Server) => number;
  getServerNetSla: (s: Server) => number;
  getServerGrossDowntimeMinutes: (s: Server) => number;
  getServerExcludedDowntimeMinutes: (s: Server) => number;
  formatMinutesToDuration: (mins: number) => string;
  handlePrintSlaReport: () => void;
  setEditingServerCommentId: (id: string | null) => void;
  setServerCommentText: (txt: string) => void;
  currentLanguage?: string;
}

export const SlaReportTab: React.FC<SlaReportTabProps> = ({
  servers,
  exclusions,
  selectedSlaStartDate,
  setSelectedSlaStartDate,
  selectedSlaEndDate,
  setSelectedSlaEndDate,
  setSelectedSlaYear,
  setSelectedSlaMonth,
  selectedSlaGroups,
  setSelectedSlaGroups,
  slaTotalMinutes,
  filteredAverageSla,
  groupedFilteredSlaServers,
  filteredSlaServers,
  filteredAverageGrossSla,
  filteredAverageNetSla,
  filteredAverageDowntimePercent,
  filteredAverageDowntimeMinutes,
  getServerGrossSla,
  getServerNetSla,
  getServerGrossDowntimeMinutes,
  getServerExcludedDowntimeMinutes,
  formatMinutesToDuration,
  handlePrintSlaReport,
  setEditingServerCommentId,
  setServerCommentText,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";
  const [isGroupDropdownOpen, setIsGroupDropdownOpen] = useState(false);

  // Dynamically detect which preset matches current selected start and end dates
  const detectPreset = (): "this_month" | "last_month" | "last_30_days" | "this_year" | "custom" => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const today = String(now.getDate()).padStart(2, "0");
    const lastDayThisMonth = String(new Date(year, now.getMonth() + 1, 0).getDate()).padStart(2, "0");

    // This month (either from 1st to today, or from 1st to end of current month)
    if (selectedSlaStartDate === `${year}-${month}-01` && (selectedSlaEndDate === `${year}-${month}-${today}` || selectedSlaEndDate === `${year}-${month}-${lastDayThisMonth}`)) {
      return "this_month";
    }

    // Last month
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const pYear = prevMonthDate.getFullYear();
    const pMonth = String(prevMonthDate.getMonth() + 1).padStart(2, "0");
    const pLastDay = String(new Date(pYear, prevMonthDate.getMonth() + 1, 0).getDate()).padStart(2, "0");
    if (selectedSlaStartDate === `${pYear}-${pMonth}-01` && selectedSlaEndDate === `${pYear}-${pMonth}-${pLastDay}`) {
      return "last_month";
    }

    // This year
    if (selectedSlaStartDate === `${year}-01-01` && selectedSlaEndDate === `${year}-12-31`) {
      return "this_year";
    }

    // Last 30 days
    const dEnd = new Date();
    const dStart = new Date();
    dStart.setDate(dEnd.getDate() - 30);
    const formatDate = (d: Date) => d.toISOString().split("T")[0];
    if (selectedSlaStartDate === formatDate(dStart) && selectedSlaEndDate === formatDate(dEnd)) {
      return "last_30_days";
    }

    return "custom";
  };

  const activePreset = detectPreset();

  const getPresetBtnClass = (preset: "this_month" | "last_month" | "last_30_days" | "this_year") => {
    const isActive = activePreset === preset;
    return `text-[11px] px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer border ${
      isActive
        ? "bg-blue-600 text-white font-bold border-blue-500 shadow-md shadow-blue-500/25"
        : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border-slate-700"
    }`;
  };

  return (
    <div id="tab-sla-content" className="space-y-6">
      {/* PDF Generation Guide Card */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            {isId ? "Laporan SLA Kluster Server (Ekspor PDF)" : "Server Cluster SLA Report (PDF Export)"}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isId ? "Diformat dengan tata letak siap cetak standar A4 enterprise yang dikelompokkan berdasarkan kluster server." : "Formatted with print-optimized stylesheets. Exporting produces an enterprise A4 report layout grouped by cluster."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto justify-end shrink-0">
          <button 
            onClick={handlePrintSlaReport}
            className="bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 font-semibold text-sm shadow-lg shadow-blue-500/20 cursor-pointer transition-all hover:scale-[1.02]"
          >
            <Printer className="w-4 h-4" />
            {isId ? "Cetak Laporan" : "Print Report"}
          </button>
        </div>
      </div>

      {/* SLA Filter Form */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-5 print:hidden">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800/60">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-400" />
            <h3 className="text-sm font-bold text-white">{isId ? "Opsi Filter & Ekspor Laporan SLA" : "Filter & SLA Report Export Options"}</h3>
          </div>
          {/* Date Picker Quick Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mr-1">{isId ? "Pilihan Cepat:" : "Presets:"}</span>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const year = now.getFullYear();
                const month = String(now.getMonth() + 1).padStart(2, "0");
                const today = String(now.getDate()).padStart(2, "0");
                setSelectedSlaYear(String(year));
                setSelectedSlaMonth(month);
                setSelectedSlaStartDate(`${year}-${month}-01`);
                setSelectedSlaEndDate(`${year}-${month}-${today}`);
              }}
              className={getPresetBtnClass("this_month")}
            >
              {isId ? "Bulan Ini" : "This Month"}
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                const year = prevMonthDate.getFullYear();
                const month = String(prevMonthDate.getMonth() + 1).padStart(2, "0");
                const lastDay = new Date(year, prevMonthDate.getMonth() + 1, 0).getDate();
                setSelectedSlaYear(String(year));
                setSelectedSlaMonth(month);
                setSelectedSlaStartDate(`${year}-${month}-01`);
                setSelectedSlaEndDate(`${year}-${month}-${String(lastDay).padStart(2, "0")}`);
              }}
              className={getPresetBtnClass("last_month")}
            >
              {isId ? "Bulan Lalu" : "Last Month"}
            </button>
            <button
              type="button"
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setDate(end.getDate() - 30);
                const formatDate = (d: Date) => d.toISOString().split("T")[0];
                setSelectedSlaStartDate(formatDate(start));
                setSelectedSlaEndDate(formatDate(end));
              }}
              className={getPresetBtnClass("last_30_days")}
            >
              {isId ? "30 Hari Terakhir" : "Last 30 Days"}
            </button>
            <button
              type="button"
              onClick={() => {
                const year = new Date().getFullYear();
                setSelectedSlaYear(String(year));
                setSelectedSlaStartDate(`${year}-01-01`);
                setSelectedSlaEndDate(`${year}-12-31`);
              }}
              className={getPresetBtnClass("this_year")}
            >
              {isId ? "Tahun Ini" : "This Year"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SlaDatePickerInput
            label={isId ? "Tanggal Mulai" : "Start Date"}
            value={selectedSlaStartDate}
            onChange={(val) => setSelectedSlaStartDate(val)}
            currentLanguage={isId ? "id" : "en"}
          />

          <SlaDatePickerInput
            label={isId ? "Tanggal Akhir" : "End Date"}
            value={selectedSlaEndDate}
            onChange={(val) => setSelectedSlaEndDate(val)}
            currentLanguage={isId ? "id" : "en"}
          />

          {/* Grup Server (Custom Multi-Select) */}
          <div className="space-y-1.5 relative">
            <label className="text-xs text-slate-400 font-semibold block">{isId ? "Grup Kluster (Pilih Ganda)" : "Cluster Groups (Multi-Select)"}</label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsGroupDropdownOpen(!isGroupDropdownOpen)}
                className="w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer flex items-center justify-between text-left gap-2"
              >
                <span className="truncate">
                  {selectedSlaGroups.includes("all")
                    ? (isId ? "Semua Grup" : "All Groups")
                    : selectedSlaGroups.length === 0
                    ? (isId ? "Pilih Grup Kluster..." : "Select Cluster Groups...")
                    : selectedSlaGroups.length === 1
                    ? selectedSlaGroups[0]
                    : `${selectedSlaGroups.length} ${isId ? "Grup Terpilih" : "Groups Selected"} (${selectedSlaGroups.join(", ")})`}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isGroupDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {isGroupDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-20" 
                    onClick={() => setIsGroupDropdownOpen(false)} 
                  />
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#1e1e21] border border-slate-700/80 rounded-xl shadow-2xl p-2 space-y-1 max-h-60 overflow-y-auto">
                    <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer text-xs font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={selectedSlaGroups.includes("all")}
                        onChange={() => {
                          if (selectedSlaGroups.includes("all")) {
                            setSelectedSlaGroups([]);
                          } else {
                            setSelectedSlaGroups(["all"]);
                          }
                        }}
                        className="rounded border-slate-700 text-blue-600 focus:ring-blue-500 bg-slate-900 w-4 h-4 cursor-pointer"
                      />
                      <span>{isId ? "Semua Grup" : "All Groups"}</span>
                    </label>
                    <div className="border-t border-slate-800 my-1" />
                    {Array.from(new Set(servers.map(s => s.group))).filter(Boolean).map(groupName => {
                      const allAvailableGroups = Array.from(new Set(servers.map(s => s.group))).filter(Boolean);
                      const isAllChecked = selectedSlaGroups.includes("all");
                      const isChecked = isAllChecked || selectedSlaGroups.includes(groupName!);
                      return (
                        <label key={groupName} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/80 cursor-pointer text-xs text-slate-300">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isAllChecked) {
                                const next = allAvailableGroups.filter(g => g !== groupName) as string[];
                                setSelectedSlaGroups(next);
                              } else if (selectedSlaGroups.includes(groupName!)) {
                                const next = selectedSlaGroups.filter(g => g !== groupName);
                                setSelectedSlaGroups(next);
                              } else {
                                const next = [...selectedSlaGroups, groupName!];
                                if (next.length === allAvailableGroups.length) {
                                  setSelectedSlaGroups(["all"]);
                                } else {
                                  setSelectedSlaGroups(next);
                                }
                              }
                            }}
                            className="rounded border-slate-700 text-blue-600 focus:ring-blue-500 bg-slate-900 w-4 h-4 cursor-pointer"
                          />
                          <span className="truncate">{groupName}</span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="text-[10px] text-slate-500 leading-normal bg-black/20 p-3 rounded-2xl border border-slate-800/50 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-400 shrink-0" />
          <span>
            {isId ? (
              <>Klik <strong>Tanggal Mulai / Tanggal Akhir</strong> untuk memilih rentang kalender, atau gunakan pilihan cepat (<em>Bulan Ini, Bulan Lalu, 30 Hari Terakhir, Tahun Ini</em>). Total rentang waktu terpilih: <strong>{Math.max(1, Math.ceil((new Date(selectedSlaEndDate).getTime() - new Date(selectedSlaStartDate).getTime()) / (1000 * 60 * 60 * 24)) + 1)} hari ({formatMinutesToDuration(slaTotalMinutes)})</strong>.</>
            ) : (
              <>Click on <strong>Start Date / End Date</strong> to open interactive calendars, or use quick presets (<em>This Month, Last Month, Last 30 Days, This Year</em>). Total selected timeframe: <strong>{Math.max(1, Math.ceil((new Date(selectedSlaEndDate).getTime() - new Date(selectedSlaStartDate).getTime()) / (1000 * 60 * 60 * 24)) + 1)} days ({formatMinutesToDuration(slaTotalMinutes)})</strong>.</>
            )}
          </span>
        </div>
      </div>

      {/* Print layout mock preview */}
      <div className="bg-slate-900/20 p-4 md:p-8 rounded-3xl border border-slate-800 border-dashed">
        <div id="sla-report-document" className="bg-white text-slate-900 p-8 rounded-2xl max-w-4xl mx-auto shadow-2xl space-y-8">
          {/* Header Report */}
          <div className="border-b-2 border-slate-800 pb-6 flex flex-col sm:flex-row justify-between items-start gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 uppercase tracking-tight">{isId ? "Laporan SLA Ketersediaan Infrastruktur Server" : "Server Infrastructure Availability SLA Report"}</h2>
              <p className="text-xs text-slate-600 mt-1 font-mono">{isId ? "Dihasilkan secara otomatis oleh Sistem ServerGuard Suite" : "Generated automatically by ServerGuard Suite System"}</p>
              <div className="mt-2 space-y-0.5 text-xs text-slate-600 font-medium">
                <p>{isId ? "Periode SLA:" : "SLA Period:"} <span className="font-bold text-slate-800">{new Date(selectedSlaStartDate).toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" })} {isId ? "sampai" : "to"} {new Date(selectedSlaEndDate).toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" })}</span></p>
                <p>{isId ? "Grup Kluster:" : "Cluster Groups:"} <span className="font-bold text-slate-800">{selectedSlaGroups.includes("all") ? (isId ? "Semua Grup" : "All Groups") : selectedSlaGroups.join(", ")}</span></p>
                <p>{isId ? "Tanggal Cetak:" : "Print Date:"} {new Date().toLocaleDateString(isId ? "id-ID" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
              </div>
            </div>
            <div className="text-right font-mono">
              <div className="text-3xl font-bold text-blue-600">{filteredAverageSla}%</div>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">{isId ? "Rata-rata Ketersediaan Sistem (%)" : "Average System Availability (%)"}</p>
            </div>
          </div>

          {/* Data Center SLA Formula Banner */}
          {selectedSlaGroups.includes("all") && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs font-mono text-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900">{isId ? "Rumus Ketersediaan Data Center:" : "Data Center Availability Formula:"}</span>
                <span className="inline-block whitespace-nowrap text-blue-700 font-bold text-sm bg-blue-50 px-2.5 py-1 rounded border border-blue-200">% L_dc = ((x - dt) / x) × 100%</span>
              </div>
              <div className="text-[11px] text-slate-600 leading-snug">
                <strong>{isId ? "Keterangan Rumus:" : "Formula Notes:"}</strong><br />
                • <strong>x</strong> = {Math.max(1, Math.ceil((new Date(selectedSlaEndDate).getTime() - new Date(selectedSlaStartDate).getTime()) / (1000 * 60 * 60 * 24)) + 1) * 24} {isId ? "Jam (Total durasi periode operasional)" : "Hours (Operational period duration)"}<br />
                • <strong>dt</strong> = {isId ? "Total durasi downtime dalam periode (Jam)" : "Total downtime duration in period (Hours)"}
              </div>
            </div>
          )}

          {/* Servers grouped by cluster */}
          <div className="space-y-8">
            {Object.keys(groupedFilteredSlaServers).map((groupName) => {
              const groupServers = groupedFilteredSlaServers[groupName];
              const groupAvgGrossSla = parseFloat((groupServers.reduce((acc, s) => acc + getServerGrossSla(s), 0) / groupServers.length).toFixed(4));
              const groupAvgNetSla = parseFloat((groupServers.reduce((acc, s) => acc + getServerNetSla(s), 0) / groupServers.length).toFixed(4));
              const totalPeriodHours = Math.max(1, Math.ceil((new Date(selectedSlaEndDate).getTime() - new Date(selectedSlaStartDate).getTime()) / (1000 * 60 * 60 * 24)) + 1) * 24;

              return (
                <div key={groupName} className="space-y-3">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end border-b border-slate-300 pb-1">
                    <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-wide">{groupName}</h3>
                    <div className="text-xs space-x-4">
                      <span className="font-semibold text-blue-600">{isId ? "Rata-rata Kotor:" : "Gross Avg:"} {parseFloat(groupAvgGrossSla.toFixed(4))}%</span>
                      <span className="font-bold text-emerald-600">{isId ? "Rata-rata Bersih:" : "Net Avg:"} {parseFloat(groupAvgNetSla.toFixed(4))}%</span>
                    </div>
                  </div>

                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                        <th className="py-2 px-3">{isId ? "Nama Server Node" : "Server Node Name"}</th>
                        <th className="py-2 px-3">{isId ? "Alamat IP" : "IP Address"}</th>
                        <th className="py-2 px-3 text-center">{isId ? "Total Jam (x)" : "Total Hours (x)"}</th>
                        <th className="py-2 px-3 text-center">{isId ? "Downtime (dt)" : "Downtime (dt)"}</th>
                        <th className="py-2 px-3 text-center">{isId ? "SLA Kotor %" : "Gross SLA %"}</th>
                        <th className="py-2 px-3 text-center">{isId ? "Pengecualian Disetujui (Menit)" : "Approved Exclusions (Minutes)"}</th>
                        <th className="py-2 px-3 text-center">{isId ? "Status Pengecualian" : "Exclusion Status"}</th>
                        <th className="py-2 px-3 text-right">{isId ? "SLA Bersih Disesuaikan (%)" : "Adjusted Net SLA (%)"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {groupServers.map((s, index) => {
                        const downtimeMins = getServerGrossDowntimeMinutes(s);
                        const grossPercent = getServerGrossSla(s);
                        const netPercent = getServerNetSla(s);
                        const excludedMins = getServerExcludedDowntimeMinutes(s);
                        const sEx = exclusions.find(ex => ex.serverId === s.id);

                        return (
                          <React.Fragment key={index}>
                            <tr className="text-slate-600 border-b border-slate-200 hover:bg-slate-50/50 transition-colors">
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>{s.name}</span>
                                  {s.status !== "online" && !s.incidentComment && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingServerCommentId(s.id);
                                        setServerCommentText("");
                                      }}
                                      data-html2canvas-ignore="true"
                                      className="print:hidden text-[9px] bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 px-2 py-0.5 rounded font-bold cursor-pointer transition-colors"
                                    >
                                      {isId ? "+ Catatan Insiden" : "+ Incident Note"}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono">{s.ip}</td>
                              <td className="py-2.5 px-3 text-center font-mono text-slate-700 font-semibold">{totalPeriodHours} {isId ? "Jam" : "Hours"}</td>
                              <td className={`py-2.5 px-3 text-center font-medium ${downtimeMins > 0 ? "text-amber-700 font-bold" : "text-slate-400"}`}>
                                {formatMinutesToDuration(downtimeMins)}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-blue-600 font-medium">{grossPercent}%</td>
                              <td className={`py-2.5 px-3 text-center font-mono text-xs font-semibold ${excludedMins > 0 ? "text-emerald-700 font-bold" : "text-slate-400"}`}>
                                {excludedMins > 0 ? `${excludedMins} ${isId ? "menit" : "mins"}` : (isId ? "0 menit" : "0 mins")}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                {sEx ? (
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    sEx.status === "approved" ? "bg-emerald-100 text-emerald-800 border border-emerald-200" :
                                    sEx.status === "pending" ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-rose-100 text-rose-800 border border-rose-200"
                                  }`}>
                                    {sEx.status === "approved" ? (isId ? "DISETUJUI" : "APPROVED") : sEx.status === "pending" ? (isId ? "MENUNGGU" : "PENDING") : (isId ? "DITOLAK" : "REJECTED")}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                                netPercent > 99 ? "text-emerald-600" : "text-amber-600"
                              }`}>{netPercent}%</td>
                            </tr>
                            {s.incidentComment && (
                              <tr className="bg-amber-50/40">
                                <td colSpan={8} className="py-2 px-3 text-[11px] text-amber-800 italic border-b border-slate-200">
                                  <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-1.5 leading-normal">
                                      <span className="font-bold uppercase tracking-wider text-[8px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded shrink-0 not-italic">{isId ? "Catatan Insiden:" : "Incident Note:"}</span>
                                      <span>"{s.incidentComment}"</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingServerCommentId(s.id);
                                        setServerCommentText(s.incidentComment || "");
                                      }}
                                      data-html2canvas-ignore="true"
                                      className="print:hidden text-blue-600 hover:text-blue-800 text-[10px] font-bold cursor-pointer"
                                    >
                                      {isId ? "Ubah" : "Edit"}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}
            {filteredSlaServers.length === 0 && (
              <div className="bg-amber-50/40 border-2 border-dashed border-amber-300/70 rounded-2xl p-10 text-center my-6">
                <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-sm">
                  <AlertCircle className="w-7 h-7" />
                </div>
                <h3 className="text-base font-extrabold text-slate-800 uppercase tracking-wide">{isId ? "Data Tidak Ditemukan" : "No Data Found"}</h3>
                <p className="text-xs text-slate-600 max-w-lg mx-auto mt-1.5 leading-relaxed">
                  {isId 
                    ? <>Node server atau grup kluster yang dipilih belum terdaftar atau belum beroperasi selama periode dari <strong>{new Date(selectedSlaStartDate).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })} sampai {new Date(selectedSlaEndDate).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</strong>.</>
                    : <>The selected server nodes or cluster groups were not registered or operational during the chosen period from <strong>{new Date(selectedSlaStartDate).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })} to {new Date(selectedSlaEndDate).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}</strong>.</>}
                </p>
                <div className="mt-3 inline-block bg-amber-100/80 text-amber-800 text-[11px] font-mono px-3 py-1 rounded-lg border border-amber-300/80 font-semibold">
                  {isId ? "Periode yang dipilih mendahului tanggal pendaftaran node server." : "Selected period precedes registered node setup date."}
                </div>
              </div>
            )}
          </div>

          {/* Summary calculations block */}
          {filteredSlaServers.length > 0 && (
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-sans">{isId ? "Ringkasan Analisis Keandalan Transparan (Perbandingan SLA & KPI)" : "Transparent Reliability Analysis Summary (SLA & KPI Comparison)"}</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block font-medium">{isId ? "SLA Kotor (Aktual Tanpa Penyesuaian)" : "Gross SLA (Unadjusted Actual)"}</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-blue-600 font-mono">
                      {filteredAverageGrossSla.toFixed(2)}%
                    </span>
                    <span className="text-slate-400">{isId ? "Ketersediaan" : "Availability"}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block font-medium">{isId ? "SLA Bersih (Skor KPI Resmi)" : "Net SLA (Official KPI Score)"}</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-emerald-600 font-mono">
                      {filteredAverageNetSla.toFixed(2)}%
                    </span>
                    <span className="text-slate-400">{isId ? "Skor KPI" : "KPI Score"}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block font-medium font-sans">{isId ? "Rata-rata Downtime" : "Average Downtime"}</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-amber-600 font-mono">
                      {filteredAverageDowntimePercent}%
                    </span>
                    <span className="font-bold text-slate-700">
                      {formatMinutesToDuration(filteredAverageDowntimeMinutes)}
                    </span>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
