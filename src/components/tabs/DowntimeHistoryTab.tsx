import React, { useState } from "react";
import { 
  History, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Search, 
  Save, 
  Pencil, 
  Trash2 
} from "lucide-react";
import { useLanguage } from "../../i18n";
import { LiveDowntimeTimer } from "../common/ServerHelpers";

export interface DowntimeHistoryItem {
  id: string;
  serverId?: string;
  serverName: string;
  ip: string;
  group: string;
  monitoringType: string;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  status: "ongoing" | "resolved" | string;
  incidentReason?: string;
}

export interface DowntimeHistoryTabProps {
  downtimeHistories: DowntimeHistoryItem[];
  downtimeMetrics: {
    total: number;
    ongoing: number;
    resolved: number;
    totalMinutes: number;
  };
  downtimeCountByServer: Map<string, number>;
  formatDateTimeWIB: (timeStr: string) => string;
  onSaveIncidentReason: (id: string, reason: string) => void;
  onDeleteDowntimeRecord: (id: string) => void;
  currentLanguage?: string;
}

export const DowntimeHistoryTab: React.FC<DowntimeHistoryTabProps> = ({
  downtimeHistories,
  downtimeMetrics,
  downtimeCountByServer,
  formatDateTimeWIB,
  onSaveIncidentReason,
  onDeleteDowntimeRecord,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";
  const [downtimeSearchQuery, setDowntimeSearchQuery] = useState<string>("");
  const [downtimeStatusFilter, setDowntimeStatusFilter] = useState<string>("all");
  const [editingDowntimeNoteId, setEditingDowntimeNoteId] = useState<string | null>(null);
  const [editingDowntimeNoteText, setEditingDowntimeNoteText] = useState<string>("");

  const filteredGlobalDowntimeList = downtimeHistories.filter((dt) => {
    if (downtimeStatusFilter !== "all" && dt.status !== downtimeStatusFilter) {
      return false;
    }
    if (downtimeSearchQuery.trim()) {
      const q = downtimeSearchQuery.toLowerCase();
      return (
        dt.serverName.toLowerCase().includes(q) ||
        dt.ip.toLowerCase().includes(q) ||
        (dt.group || "").toLowerCase().includes(q) ||
        (dt.incidentReason || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div id="tab-downtime-history-content" className="space-y-6">
      {/* Metric Summary Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">{isId ? "Total Insiden Downtime" : "Total Downtime Incidents"}</span>
            <span className="text-2xl font-extrabold text-white mt-1 block font-mono">{downtimeMetrics.total} {isId ? "Insiden" : "Incidents"}</span>
          </div>
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl">
            <History className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">{isId ? "Insiden Aktif (Sedang Berlangsung)" : "Active Incidents (Ongoing)"}</span>
            <span className="text-2xl font-extrabold text-rose-400 mt-1 block font-mono">
              {downtimeMetrics.ongoing} {isId ? "Server" : "Servers"}
            </span>
          </div>
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">{isId ? "Insiden Selesai / Pulih" : "Resolved Incidents"}</span>
            <span className="text-2xl font-extrabold text-emerald-400 mt-1 block font-mono">
              {downtimeMetrics.resolved} {isId ? "Insiden" : "Incidents"}
            </span>
          </div>
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">{isId ? "Total Menit Downtime" : "Total Downtime Minutes"}</span>
            <span className="text-2xl font-extrabold text-blue-400 mt-1 block font-mono">
              {downtimeMetrics.totalMinutes} {isId ? "Menit" : "Mins"}
            </span>
          </div>
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2.5">
              <History className="w-4 h-4 text-amber-400" />
              <span>{isId ? "Log Riwayat Downtime Seluruh Server" : "All Servers Downtime History Log"}</span>
              <span className="text-xs bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded-full font-mono font-bold">
                {downtimeHistories.length} {isId ? "Insiden" : "Incidents"}
              </span>
            </h3>
            <p className="text-xs text-slate-400">{isId ? "Catatan komprehensif insiden pemadaman server, durasi pemulihan, dan penyebab kejadian." : "Comprehensive record of downtime incidents, recovery times, and root cause notes."}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder={isId ? "Cari server, IP, penyebab..." : "Search server, IP, reason..."}
                value={downtimeSearchQuery}
                onChange={(e) => setDowntimeSearchQuery(e.target.value)}
                className="w-full bg-[#1e1e21] text-slate-200 pl-9 pr-3 py-2 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-amber-500/50"
              />
            </div>

            <select
              value={downtimeStatusFilter}
              onChange={(e) => setDowntimeStatusFilter(e.target.value)}
              className="bg-[#1e1e21] text-slate-300 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-amber-500/50 cursor-pointer"
            >
              <option value="all">{isId ? `Semua Status (${downtimeHistories.length})` : `All Statuses (${downtimeHistories.length})`}</option>
              <option value="ongoing">{isId ? `Sedang Berlangsung (${downtimeHistories.filter(d => d.status === "ongoing").length})` : `Ongoing (${downtimeHistories.filter(d => d.status === "ongoing").length})`}</option>
              <option value="resolved">{isId ? `Selesai / Pulih (${downtimeHistories.filter(d => d.status === "resolved").length})` : `Resolved (${downtimeHistories.filter(d => d.status === "resolved").length})`}</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto overflow-y-auto max-h-[550px] custom-scrollbar border border-slate-800/40 rounded-2xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-[#141416] text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-800 z-10 shadow-sm">
              <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3 px-3 text-center w-12">#</th>
                <th className="py-3 px-4">{isId ? "NAMA SERVER & IP" : "Server Name & IP"}</th>
                <th className="py-3 px-4">{isId ? "GRUP / PROTOKOL" : "Group / Protocol"}</th>
                <th className="py-3 px-4">{isId ? "WAKTU MULAI DOWN" : "Downtime Started"}</th>
                <th className="py-3 px-4">{isId ? "WAKTU PEMULIHAN" : "Recovery Time"}</th>
                <th className="py-3 px-4 text-center">{isId ? "DURASI DOWNTIME" : "Downtime Duration"}</th>
                <th className="py-3 px-4 text-center">
                  <span className="inline-flex items-center gap-1">
                    {isId ? "STATUS" : "Status"}
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      {downtimeHistories.length}
                    </span>
                  </span>
                </th>
                <th className="py-3 px-4">{isId ? "PENYEBAB / CATATAN INSIDEN" : "Incident Cause / Notes"}</th>
                <th className="py-3 px-4 text-right">{isId ? "AKSI" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filteredGlobalDowntimeList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-500 font-mono">
                    {isId ? "Tidak ada catatan insiden downtime yang sesuai filter pencarian Anda." : "No downtime incident records matching your search filter."}
                  </td>
                </tr>
              ) : (
                filteredGlobalDowntimeList.map((dt, idx) => (
                  <tr key={dt.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-white">
                      <div className="font-bold text-slate-200 flex items-center gap-2">
                        <span>{dt.serverName}</span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20" title={isId ? "Total kejadian down untuk server ini" : "Total down incidents for this node"}>
                          {(downtimeCountByServer.get(dt.serverId || "") || downtimeCountByServer.get(dt.ip || "") || 1)}x Down
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">{dt.ip}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 text-blue-400 uppercase">
                        {dt.group || (isId ? "Tanpa Grup" : "Unassigned")}
                      </span>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">{dt.monitoringType}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      {formatDateTimeWIB(dt.startTime)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      {dt.endTime ? formatDateTimeWIB(dt.endTime) : <span className="text-rose-400 italic font-semibold">{isId ? "Sedang Berlangsung" : "Active (Ongoing)"}</span>}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-amber-400">
                      {dt.durationMinutes ? `${dt.durationMinutes} ${isId ? "menit" : "mins"}` : <LiveDowntimeTimer startTime={dt.startTime} />}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {dt.status === "ongoing" ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold font-mono bg-rose-500/20 text-rose-400 border border-rose-500/30 animate-pulse inline-flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                          {isId ? "DOWN (AKTIF)" : "ONGOING"}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          {isId ? "PULIH" : "RESOLVED"}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      {editingDowntimeNoteId === dt.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingDowntimeNoteText}
                            onChange={(e) => setEditingDowntimeNoteText(e.target.value)}
                            placeholder={isId ? "Penyebab insiden / catatan..." : "Incident root cause..."}
                            className="bg-slate-900 text-white text-xs px-2.5 py-1 rounded-lg border border-blue-500 focus:outline-none flex-1"
                          />
                          <button
                            onClick={() => {
                              onSaveIncidentReason(dt.id, editingDowntimeNoteText);
                              setEditingDowntimeNoteId(null);
                            }}
                            className="p-1 bg-emerald-500/20 text-emerald-400 rounded-lg hover:bg-emerald-500/30 border border-emerald-500/30 cursor-pointer"
                            title={isId ? "Simpan" : "Save"}
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingDowntimeNoteId(null)}
                            className="p-1 bg-slate-800 text-slate-400 rounded-lg hover:bg-slate-700 cursor-pointer"
                            title={isId ? "Batal" : "Cancel"}
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 group">
                          <span className="text-slate-300 italic text-[11px] truncate">
                            {dt.incidentReason || <span className="text-slate-600">{isId ? "Tidak ada catatan" : "No notes recorded"}</span>}
                          </span>
                          <button
                            onClick={() => {
                              setEditingDowntimeNoteId(dt.id);
                              setEditingDowntimeNoteText(dt.incidentReason || "");
                            }}
                            className="p-1 text-slate-500 hover:text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            title={isId ? "Ubah Catatan Insiden" : "Edit Incident Note"}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => onDeleteDowntimeRecord(dt.id)}
                        className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg border border-rose-500/20 transition-colors cursor-pointer"
                        title={isId ? "Hapus Catatan" : "Delete Record"}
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
