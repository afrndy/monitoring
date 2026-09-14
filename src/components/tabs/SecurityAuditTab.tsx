import React, { useState, useEffect } from "react";
import { 
  Shield, 
  ShieldAlert, 
  ShieldCheck, 
  Lock, 
  Unlock, 
  AlertTriangle, 
  RefreshCw, 
  Clock, 
  Search, 
  Filter, 
  UserX, 
  FileText, 
  Send, 
  CheckCircle2, 
  XCircle,
  Laptop
} from "lucide-react";
import { getSecurityAudit, unbanIp, banIp, sendReportDigest } from "../../lib/api";
import { LoginAuditRecord, BannedIpRecord } from "../../types";

export const SecurityAuditTab: React.FC = () => {
  const [auditLogs, setAuditLogs] = useState<LoginAuditRecord[]>([]);
  const [bannedIps, setBannedIps] = useState<BannedIpRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "failed" | "blocked">("all");
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Manual Ban Dialog state
  const [showBanModal, setShowBanModal] = useState(false);
  const [manualBanIp, setManualBanIp] = useState("");
  const [manualBanReason, setManualBanReason] = useState("Manual Administrator Jail");
  const [manualBanDuration, setManualBanDuration] = useState(30);

  // Digest Trigger state
  const [sendingDigest, setSendingDigest] = useState(false);

  const fetchAuditData = async () => {
    try {
      setLoading(true);
      const res = await getSecurityAudit();
      if (res.success) {
        setAuditLogs(res.auditLogs || []);
        setBannedIps(res.bannedIps || []);
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || "Gagal memuat log keamanan" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditData();
    const interval = setInterval(fetchAuditData, 15000); // Auto-refresh every 15s
    return () => clearInterval(interval);
  }, []);

  const handleUnban = async (ip: string) => {
    try {
      const res = await unbanIp(ip);
      if (res.success) {
        setNotification({ type: "success", message: `IP ${ip} berhasil dibebaskan dari pemblokiran.` });
        fetchAuditData();
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || "Gagal membuka blokir IP" });
    }
  };

  const handleManualBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBanIp.trim()) return;

    try {
      const res = await banIp(manualBanIp.trim(), manualBanReason, manualBanDuration);
      if (res.success) {
        setNotification({ type: "success", message: `IP ${manualBanIp} berhasil diblokir selama ${manualBanDuration} menit.` });
        setShowBanModal(false);
        setManualBanIp("");
        fetchAuditData();
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || "Gagal memblokir IP" });
    }
  };

  const handleTriggerDigest = async (period: "on_demand" | "weekly") => {
    try {
      setSendingDigest(true);
      const res = await sendReportDigest(period);
      if (res.success) {
        setNotification({ type: "success", message: `Laporan SLA Digest berhasil dikirim ke Telegram & Email!` });
      } else {
        setNotification({ type: "error", message: "Gagal mengirimkan SLA digest report" });
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || "Gagal mengirim digest report" });
    } finally {
      setSendingDigest(false);
    }
  };

  // Filtered audit logs
  const filteredLogs = auditLogs.filter((log) => {
    const matchesSearch = 
      (log.username || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.ip || "").includes(searchQuery) ||
      (log.reason || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || log.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalLogins = auditLogs.length;
  const successLogins = auditLogs.filter(l => l.status === "success").length;
  const failedLogins = auditLogs.filter(l => l.status === "failed").length;
  const blockedLogins = auditLogs.filter(l => l.status === "blocked").length;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className={`p-4 rounded-2xl border text-sm font-medium flex items-center justify-between shadow-lg transition-all animate-in fade-in ${
          notification.type === "success" 
            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400" 
            : "bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400"
        }`}>
          <div className="flex items-center gap-2.5">
            {notification.type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-xs font-bold underline ml-4 hover:opacity-80">
            Tutup
          </button>
        </div>
      )}

      {/* Top Banner & Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Percobaan Login</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{totalLogins}</div>
            <div className="text-[11px] text-slate-400">Audit session buffer (200 max)</div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Login Berhasil</div>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{successLogins}</div>
            <div className="text-[11px] text-slate-400">
              {totalLogins > 0 ? `${((successLogins / totalLogins) * 100).toFixed(1)}% tingkat keberhasilan` : "0%"}
            </div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Login Gagal (Failed)</div>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">{failedLogins}</div>
            <div className="text-[11px] text-slate-400">Percobaan kredensial salah</div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl">
            <UserX className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">IP Diblokir (Jailed)</div>
            <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">{bannedIps.length}</div>
            <div className="text-[11px] text-slate-400">Fail2Ban Auto-Shield Aktif</div>
          </div>
        </div>
      </div>

      {/* Action Bar & Controls */}
      <div className="p-4 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowBanModal(true)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
          >
            <Lock className="w-4 h-4" />
            Blokir IP Manual
          </button>
          
          <button
            onClick={() => handleTriggerDigest("on_demand")}
            disabled={sendingDigest}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
          >
            {sendingDigest ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Kirim SLA Report Digest Sekarang
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAuditData}
            disabled={loading}
            className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Jailed / Banned IPs Table */}
      {bannedIps.length > 0 && (
        <div className="bg-white dark:bg-[#141416] rounded-2xl border border-rose-500/20 dark:border-rose-500/30 overflow-hidden shadow-sm">
          <div className="px-6 py-4 bg-rose-500/5 dark:bg-rose-500/10 border-b border-rose-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Daftar IP Terisolasi (Fail2Ban Jailed IPs)
              </h3>
            </div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-mono">
              {bannedIps.length} IP Aktif Diblokir
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">IP Address</th>
                  <th className="px-6 py-3">Alasan Pemblokiran</th>
                  <th className="px-6 py-3">Waktu Blokir</th>
                  <th className="px-6 py-3">Kedaluwarsa (Expires)</th>
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {bannedIps.map((b) => {
                  const expireDate = new Date(b.expiresAt);
                  const remainingMin = Math.max(0, Math.ceil((expireDate.getTime() - Date.now()) / 60000));
                  return (
                    <tr key={b.ip} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition">
                      <td className="px-6 py-3.5 font-mono font-bold text-rose-600 dark:text-rose-400">
                        {b.ip}
                      </td>
                      <td className="px-6 py-3.5 text-slate-700 dark:text-slate-300">
                        {b.reason} ({b.failedCount} failed attempts)
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 font-mono">
                        {new Date(b.bannedAt).toLocaleTimeString("id-ID")}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold font-mono">
                          <Clock className="w-3.5 h-3.5" />
                          {remainingMin} menit tersisa
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          onClick={() => handleUnban(b.ip)}
                          className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-lg font-bold transition inline-flex items-center gap-1.5"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          Lepas Blokir (Unban)
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Log Table Section */}
      <div className="bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-500" />
              Log Audit Keamanan & Akses Login
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Riwayat autentikasi real-time dengan pelacakan brute-force & audit trail
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari user, IP, atau keterangan..."
                className="pl-9 pr-4 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 w-56 font-medium"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(["all", "success", "failed", "blocked"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition ${
                    statusFilter === st
                      ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  {st === "all" ? "Semua" : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">Waktu (WIB)</th>
                <th className="px-6 py-3">Username</th>
                <th className="px-6 py-3">IP Address</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Keterangan / Reason</th>
                <th className="px-6 py-3">Device / User Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400 font-medium">
                    Belum ada catatan log audit yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20 transition">
                    <td className="px-6 py-3 font-mono text-slate-500">
                      {new Date(log.timestamp).toLocaleString("id-ID")}
                    </td>
                    <td className="px-6 py-3 font-bold text-slate-900 dark:text-white font-mono">
                      {log.username}
                    </td>
                    <td className="px-6 py-3 font-mono text-slate-600 dark:text-slate-300">
                      {log.ip}
                    </td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        log.status === "success"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : log.status === "failed"
                          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                      }`}>
                        {log.status === "success" && <CheckCircle2 className="w-3 h-3" />}
                        {log.status === "failed" && <AlertTriangle className="w-3 h-3" />}
                        {log.status === "blocked" && <XCircle className="w-3 h-3" />}
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-300">
                      {log.reason || "-"}
                    </td>
                    <td className="px-6 py-3 text-slate-400 font-mono text-[11px] max-w-xs truncate" title={log.userAgent}>
                      <span className="inline-flex items-center gap-1">
                        <Laptop className="w-3.5 h-3.5 shrink-0" />
                        {log.userAgent || "Unknown Client"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Ban Modal */}
      {showBanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#121316] w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl p-6 text-slate-800 dark:text-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Blokir IP Manual
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tambahkan IP ke daftar Fail2Ban jail
                </p>
              </div>
            </div>

            <form onSubmit={handleManualBan} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  IP Address:
                </label>
                <input
                  type="text"
                  value={manualBanIp}
                  onChange={(e) => setManualBanIp(e.target.value)}
                  placeholder="Contoh: 192.168.1.100"
                  required
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Alasan Pemblokiran:
                </label>
                <input
                  type="text"
                  value={manualBanReason}
                  onChange={(e) => setManualBanReason(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Durasi Pemblokiran (Menit):
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={manualBanDuration}
                  onChange={(e) => setManualBanDuration(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-mono"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBanModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  Terapkan Blokir
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
