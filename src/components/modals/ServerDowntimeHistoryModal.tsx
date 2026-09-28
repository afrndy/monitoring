import React from "react";
import { Server } from "../../types";
import { History, Clock, Save, Pencil } from "lucide-react";
import { LiveDowntimeTimer } from "../common/ServerHelpers";
import { useLanguage } from "../../i18n";

export interface ServerDowntimeHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  server: Server | null;
  downtimeHistories: any[];
  editingDowntimeNoteId: string | null;
  setEditingDowntimeNoteId: (id: string | null) => void;
  editingDowntimeNoteText: string;
  setEditingDowntimeNoteText: (text: string) => void;
  handleSaveIncidentReason: (id: string) => void;
  formatDateTimeWIB: (dateStr: string) => string;
  currentLanguage?: string;
}

export const ServerDowntimeHistoryModal: React.FC<ServerDowntimeHistoryModalProps> = ({
  isOpen,
  onClose,
  server,
  downtimeHistories,
  editingDowntimeNoteId,
  setEditingDowntimeNoteId,
  editingDowntimeNoteText,
  setEditingDowntimeNoteText,
  handleSaveIncidentReason,
  formatDateTimeWIB,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  if (!isOpen || !server) return null;

  const safeDowntime = Array.isArray(downtimeHistories) ? downtimeHistories : [];

  const filteredServerDowntimeRecords = safeDowntime.filter(
    (dt) => dt.serverId === server.id || dt.ip === server.ip || dt.serverName === server.name
  );

  const totalSelectedServerDowntimeMinutes = filteredServerDowntimeRecords.reduce((acc, curr) => {
    return acc + (curr.durationMinutes || 0);
  }, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm modal-layer-optimized">
      <div className="bg-white dark:bg-[#141416] w-full max-w-4xl rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl flex flex-col max-h-[90vh] text-slate-800 dark:text-slate-200">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {isId ? "Riwayat Downtime & Insiden Server" : "Server Downtime & Incident History"}
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20">
                  {server.name}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                IP: {server.ip} • Group: {server.group} • SLA: {server.sla}%
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs font-bold"
          >
            ✕
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
          {/* Server Mini KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 block font-semibold">
                {isId ? "Total Insiden Downtime" : "Total Downtime Incidents"}
              </span>
              <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono mt-0.5 block">
                {filteredServerDowntimeRecords.length} {isId ? "Insiden" : "Incidents"}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 block font-semibold">
                {isId ? "Status Monitoring Saat Ini" : "Current Monitoring Status"}
              </span>
              <span className={`text-xs font-bold font-mono mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border ${
                server.status === "online" ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20" :
                server.status === "warning" ? "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20" : "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20"
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  server.status === "online" ? "bg-emerald-500" :
                  server.status === "warning" ? "bg-amber-500" : "bg-rose-500 animate-pulse"
                }`}></span>
                {server.status.toUpperCase()}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 block font-semibold">
                {isId ? "Akumulasi Menit Downtime" : "Accumulated Downtime Minutes"}
              </span>
              <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400 font-mono mt-0.5 block">
                {totalSelectedServerDowntimeMinutes} {isId ? "Menit" : "Minutes"}
              </span>
            </div>
          </div>

          {/* Server Specific History Table */}
          <div className="bg-slate-50/70 dark:bg-slate-900/30 p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{isId ? "Log Insiden Downtime per Node Server" : "Downtime Incident Log per Server Node"}</span>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30">
                {filteredServerDowntimeRecords.length} {isId ? "Insiden" : "Incidents"}
              </span>
            </h4>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3 text-center w-10">#</th>
                    <th className="py-2.5 px-3">{isId ? "Waktu Mulai" : "Start Time"}</th>
                    <th className="py-2.5 px-3">{isId ? "Waktu Pulih" : "Recovery Time"}</th>
                    <th className="py-2.5 px-3 text-center">{isId ? "Durasi" : "Duration"}</th>
                    <th className="py-2.5 px-3 text-center">{isId ? "Status" : "Status"}</th>
                    <th className="py-2.5 px-3">{isId ? "Penyebab Insiden & Catatan" : "Incident Root Cause & Notes"}</th>
                    <th className="py-2.5 px-3 text-right">{isId ? "Protokol" : "Protocol"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-sans">
                  {filteredServerDowntimeRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 font-mono">
                        {isId ? "Tidak ada rekaman insiden downtime untuk server ini (100% Sehat)." : "No downtime incidents recorded for this server (100% Healthy)."}
                      </td>
                    </tr>
                  ) : (
                    filteredServerDowntimeRecords.map((dt, idx) => (
                      <tr key={dt.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-900/60 transition-colors">
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-400 dark:text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-800 dark:text-slate-300">
                          {formatDateTimeWIB(dt.startTime)}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-800 dark:text-slate-300">
                          {dt.endTime ? formatDateTimeWIB(dt.endTime) : <span className="text-rose-600 dark:text-rose-400 italic font-semibold">{isId ? "Mati Aktif (Berlangsung)" : "Active Outage (Ongoing)"}</span>}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-amber-600 dark:text-amber-400">
                          {dt.durationMinutes ? `${dt.durationMinutes} ${isId ? "mnt" : "min"}` : <LiveDowntimeTimer startTime={dt.startTime} />}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {dt.status === "ongoing" ? (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold font-mono bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-500/30 animate-pulse">
                              {isId ? "BERLANGSUNG" : "ONGOING"}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold font-mono bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30">
                              {isId ? "PULIH" : "RESOLVED"}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          {editingDowntimeNoteId === dt.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editingDowntimeNoteText}
                                onChange={(e) => setEditingDowntimeNoteText(e.target.value)}
                                placeholder={isId ? "Masukkan penyebab padam..." : "Enter outage cause..."}
                                className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-[11px] px-2 py-1 rounded border border-indigo-500 focus:outline-none flex-1 font-sans"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveIncidentReason(dt.id)}
                                className="p-1 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded hover:bg-emerald-500/30 cursor-pointer"
                                title={isId ? "Simpan Catatan" : "Save Note"}
                              >
                                <Save className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setEditingDowntimeNoteId(null)}
                                className="p-1 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer text-[10px]"
                                title={isId ? "Batal" : "Cancel"}
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-1 group">
                              <span className="text-slate-700 dark:text-slate-300 italic text-[11px] truncate">
                                {dt.incidentReason || <span className="text-slate-400 dark:text-slate-600">{isId ? "Tidak ada catatan" : "No notes recorded"}</span>}
                              </span>
                              <button
                                onClick={() => {
                                  setEditingDowntimeNoteId(dt.id);
                                  setEditingDowntimeNoteText(dt.incidentReason || "");
                                }}
                                className="p-1 text-slate-400 hover:text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title={isId ? "Edit Catatan Insiden" : "Edit Incident Note"}
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span className="text-[10px] font-mono text-slate-500">
                            {dt.monitoringType}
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
      </div>
    </div>
  );
};
