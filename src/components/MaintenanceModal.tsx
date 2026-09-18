import React, { useState, useEffect } from "react";
import { 
  X, 
  Calendar, 
  Clock, 
  Plus, 
  Trash2, 
  Server as ServerIcon
} from "lucide-react";
import { Server, MaintenanceWindow } from "../types";
import { 
  getMaintenanceWindows, 
  createMaintenanceWindow, 
  deleteMaintenanceWindow 
} from "../lib/api";
import { useLanguage } from "../i18n";

interface MaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  servers: Server[];
}

export const MaintenanceModal: React.FC<MaintenanceModalProps> = ({
  isOpen,
  onClose,
  servers
}) => {
  const { t, language } = useLanguage();
  const [windows, setWindows] = useState<MaintenanceWindow[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedServers, setSelectedServers] = useState<string[]>([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const loadWindows = async () => {
    try {
      setLoading(true);
      const res = await getMaintenanceWindows();
      setWindows(res);
    } catch (err) {
      console.error("Failed to load maintenance windows", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadWindows();
      // Set default start time to now and end time to +2 hours
      const now = new Date();
      const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      
      const formatLocalDatetime = (d: Date) => {
        const pad = (n: number) => n.toString().padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      };

      setStartTime(formatLocalDatetime(now));
      setEndTime(formatLocalDatetime(inTwoHours));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleServer = (id: string) => {
    if (id === "all") {
      if (selectedServers.includes("all")) {
        setSelectedServers([]);
      } else {
        setSelectedServers(["all"]);
      }
      return;
    }

    if (selectedServers.includes("all")) {
      setSelectedServers([id]);
      return;
    }

    if (selectedServers.includes(id)) {
      setSelectedServers(selectedServers.filter((s) => s !== id));
    } else {
      setSelectedServers([...selectedServers, id]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || selectedServers.length === 0 || !startTime || !endTime) {
      alert(language === "id" ? "Harap lengkapi semua isian formulir maintenance." : "Please fill in all required fields.");
      return;
    }

    try {
      setActionLoading(true);
      await createMaintenanceWindow({
        title,
        description,
        serverIds: selectedServers,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString()
      });

      setTitle("");
      setDescription("");
      setSelectedServers([]);
      setCreating(false);
      await loadWindows();
    } catch (err: any) {
      alert(err.message || (language === "id" ? "Gagal membuat jadwal maintenance" : "Failed to create maintenance schedule"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmMsg = language === "id" ? "Hapus jadwal maintenance ini?" : "Delete this maintenance schedule?";
    if (!confirm(confirmMsg)) return;
    try {
      setActionLoading(true);
      await deleteMaintenanceWindow(id);
      await loadWindows();
    } catch (err: any) {
      alert(err.message || (language === "id" ? "Gagal menghapus jadwal" : "Failed to delete schedule"));
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 dark:bg-blue-400 animate-pulse" /> {t("maint_status_active", "In Progress")}
          </span>
        );
      case "scheduled":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {t("maint_status_scheduled", "Scheduled")}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            {t("maint_status_completed", "Completed")}
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] transition-colors">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t("maint_modal_title", "Maintenance Windows Schedule")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("maint_modal_desc", "Alarm notifications & downtime triggers will be paused during active maintenance periods.")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Action Bar */}
          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-bold font-mono">
              {t("maint_modal_list_title", "Schedule List")} ({windows.length})
            </div>
            <button
              onClick={() => setCreating(!creating)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/30 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              {creating ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{creating ? t("cancel", "Cancel") : t("maint_modal_btn_new", "Create New Schedule")}</span>
            </button>
          </div>

          {/* Creation Form */}
          {creating && (
            <form onSubmit={handleCreate} className="p-5 rounded-2xl bg-slate-50 dark:bg-[#18181c] border border-slate-200 dark:border-slate-700/80 space-y-4 animate-in slide-in-from-top duration-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {t("maint_modal_form_title", "Configure Maintenance Schedule")}
              </h4>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400 mb-1">
                    {t("maint_modal_lbl_title", "Maintenance Title")}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t("maint_modal_ph_title", "e.g. Monthly Kernel Upgrade & Database Patching")}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-white dark:bg-[#1e1e24] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-blue-500 font-medium transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400 mb-1">
                    {t("maint_modal_lbl_desc", "Description / Work Notes")}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={t("maint_modal_ph_desc", "Explain scope of work or change management ticket number...")}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full bg-white dark:bg-[#1e1e24] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-blue-500 font-medium transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400 mb-1">
                      {t("maint_modal_lbl_start", "Start Time")}
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full bg-white dark:bg-[#1e1e24] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-blue-500 font-medium transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400 mb-1">
                      {t("maint_modal_lbl_end", "End Time")}
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full bg-white dark:bg-[#1e1e24] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-blue-500 font-medium transition-colors"
                    />
                  </div>
                </div>

                {/* Server Selection */}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
                    {t("maint_modal_lbl_servers", "Select Impacted Servers")}
                  </label>
                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-2 bg-white dark:bg-[#121215] rounded-xl border border-slate-300 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleToggleServer("all")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        selectedServers.includes("all")
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      🌟 {t("maint_modal_all_servers", "All Servers")}
                    </button>
                    {servers.map((s) => {
                      const isSelected = selectedServers.includes(s.id) || selectedServers.includes("all");
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleToggleServer(s.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? "bg-blue-600 text-white font-semibold"
                              : "bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                          }`}
                        >
                          <ServerIcon className="w-3 h-3" />
                          <span>{s.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {t("cancel", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? t("saving", "Saving...") : t("maint_modal_btn_save", "Save Schedule")}
                </button>
              </div>
            </form>
          )}

          {/* List of Maintenance Windows */}
          {loading ? (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs font-mono">
              {t("maint_modal_loading", "Loading maintenance schedule data...")}
            </div>
          ) : windows.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 dark:bg-[#16161a] border border-slate-200 dark:border-slate-800 text-center text-slate-500 dark:text-slate-400 text-xs">
              {t("maint_modal_empty", "No maintenance schedules created yet.")}
            </div>
          ) : (
            <div className="space-y-3">
              {windows.map((w) => (
                <div key={w.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-[#16161a] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-200 text-sm">{w.title}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {w.description || t("maint_modal_no_desc", "No additional notes provided.")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(w.status)}
                      <button
                        onClick={() => handleDelete(w.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 transition-all cursor-pointer"
                        title={t("maint_modal_btn_delete", "Delete Schedule")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/80 gap-2">
                    <div className="font-mono text-blue-600 dark:text-blue-400/90 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(w.startTime).toLocaleString(language === "id" ? "id-ID" : "en-US")} &mdash; {new Date(w.endTime).toLocaleString(language === "id" ? "id-ID" : "en-US")}</span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {t("maint_modal_impacted", "Impacted:")} <span className="font-semibold text-slate-700 dark:text-slate-300">{w.serverIds.includes("all") ? t("maint_modal_all_servers", "All Servers") : `${w.serverIds.length} server`}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
