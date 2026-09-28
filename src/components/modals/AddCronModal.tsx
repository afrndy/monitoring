import React from "react";
import { Server } from "../../types";
import { useLanguage } from "../../i18n";

export interface AddCronModalProps {
  isOpen: boolean;
  onClose: () => void;
  servers: Server[];
  newCronName: string;
  setNewCronName: (name: string) => void;
  newCronServerId: string;
  setNewCronServerId: (id: string) => void;
  newCronSchedule: string;
  setNewCronSchedule: (schedule: string) => void;
  actionLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  currentLanguage?: string;
}

export const AddCronModal: React.FC<AddCronModalProps> = ({
  isOpen,
  onClose,
  servers,
  newCronName,
  setNewCronName,
  newCronServerId,
  setNewCronServerId,
  newCronSchedule,
  setNewCronSchedule,
  actionLoading,
  onSubmit,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  if (!isOpen) return null;

  return (
    <div id="add-cron-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#141416] w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl text-slate-800 dark:text-slate-200">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/60">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? "Daftarkan Penjadwal Cron Job" : "Register Cron Job Scheduler"}
          </h3>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-700 dark:text-slate-300 font-semibold block uppercase tracking-wider">
              {isId ? "Nama Tugas Cron" : "Cron Task Name"}
            </label>
            <input 
              type="text" 
              placeholder={isId ? "cth. Sinkronisasi-Log-Bucket" : "e.g. Sync-Inventory-Log-Bucket"} 
              required
              value={newCronName}
              onChange={(e) => setNewCronName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3 rounded-xl text-sm border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-700 dark:text-slate-300 font-semibold block uppercase tracking-wider">
              {isId ? "Node Server Target Eksekusi" : "Execution Target Server Node"}
            </label>
            <select
              value={newCronServerId}
              onChange={(e) => setNewCronServerId(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3 rounded-xl text-sm border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900"
            >
              <option value="">{isId ? "-- Pilih Server Target --" : "-- Select Target Server --"}</option>
              {servers.filter(s => !s.isInactive).map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.ip})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-700 dark:text-slate-300 font-semibold block uppercase tracking-wider">
              {isId ? "Ekspresi Jadwal Cron" : "Cron Schedule Expression"}
            </label>
            <input 
              type="text" 
              placeholder="e.g. */15 * * * * or 0 1 * * *" 
              required
              value={newCronSchedule}
              onChange={(e) => setNewCronSchedule(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3 rounded-xl text-sm border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 font-mono"
            />
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block leading-normal">
              {isId 
                ? "Sintaks cron 5 kolom standar: menit (0-59), jam (0-23), tgl bulan (1-31), bulan (1-12), dan hari (0-6)."
                : "Standard 5-field cron syntax: minute (0-59), hour (0-23), day of month (1-31), month (1-12), and day of week (0-6)."}
            </span>
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800/60">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer border border-slate-200 dark:border-transparent"
            >
              {isId ? "Batal" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer shadow-md shadow-indigo-600/20 active:scale-98 disabled:opacity-50"
            >
              {actionLoading ? (isId ? "Mendaftarkan..." : "Registering...") : (isId ? "Daftarkan Tugas" : "Register Task")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
