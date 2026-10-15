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
  UserX, 
  FileText, 
  Send, 
  CheckCircle2, 
  XCircle,
  Laptop
} from "lucide-react";
import { getSecurityAudit, unbanIp, banIp, sendReportDigest, getSecurityPolicy, updateSecurityPolicy } from "../../lib/api";
import { LoginAuditRecord, BannedIpRecord, SecurityPolicy } from "../../types";
import { useLanguage } from "../../i18n";

export interface SecurityAuditTabProps {
  currentLanguage?: "en" | "id";
  isSuperAdmin?: boolean;
}

export const SecurityAuditTab: React.FC<SecurityAuditTabProps> = ({ currentLanguage, isSuperAdmin = false }) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [auditLogs, setAuditLogs] = useState<LoginAuditRecord[]>([]);
  const [bannedIps, setBannedIps] = useState<BannedIpRecord[]>([]);
  const [stats, setStats] = useState<{ totalAttempts: number; successCount?: number; failedCount?: number; blockedCount?: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "failed" | "blocked">("all");
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // 2FA Security Policy state
  const [securityPolicy, setSecurityPolicy] = useState<SecurityPolicy>({
    enforce2faSuperAdmin: false,
    enforce2faAllUsers: false
  });
  const [policyLoading, setPolicyLoading] = useState(false);

  // Manual Ban Dialog state
  const [showBanModal, setShowBanModal] = useState(false);
  const [manualBanIp, setManualBanIp] = useState("");
  const [manualBanReason, setManualBanReason] = useState(isId ? "Pemblokiran Manual Administrator" : "Manual Administrator Jail");
  const [manualBanDuration, setManualBanDuration] = useState(30);

  // Digest Trigger state
  const [sendingDigest, setSendingDigest] = useState(false);

  const fetchAuditData = async () => {
    try {
      setLoading(true);
      const [auditRes, policyRes] = await Promise.allSettled([
        getSecurityAudit(),
        getSecurityPolicy()
      ]);

      if (auditRes.status === "fulfilled" && auditRes.value.success) {
        const logs = auditRes.value.auditLogs || (auditRes.value as any).recentAttempts || [];
        setAuditLogs(logs);
        setBannedIps(auditRes.value.bannedIps || []);
        if (auditRes.value.stats) {
          setStats(auditRes.value.stats);
        }
      }
      if (policyRes.status === "fulfilled" && policyRes.value.success) {
        setSecurityPolicy(policyRes.value.policy);
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || (isId ? "Gagal memuat log keamanan" : "Failed to load security audit logs") });
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePolicy = async (key: keyof SecurityPolicy) => {
    if (!isSuperAdmin) return;
    const updated = {
      ...securityPolicy,
      [key]: !securityPolicy[key]
    };
    try {
      setPolicyLoading(true);
      setSecurityPolicy(updated);
      const res = await updateSecurityPolicy(updated);
      if (res.success) {
        setNotification({
          type: "success",
          message: isId 
            ? `Kebijakan 2FA berhasil diperbarui: ${key === 'enforce2faSuperAdmin' ? 'Super Admin' : 'Semua Pengguna'} ${updated[key] ? 'diwajibkan 2FA' : 'tidak diwajibkan 2FA'}.`
            : `2FA Policy updated: ${key === 'enforce2faSuperAdmin' ? 'Super Admin' : 'All Users'} ${updated[key] ? 'now enforced' : 'no longer enforced'}.`
        });
      }
    } catch (err: any) {
      setSecurityPolicy(securityPolicy); // revert
      setNotification({ type: "error", message: err.message || (isId ? "Gagal memperbarui kebijakan 2FA" : "Failed to update 2FA policy") });
    } finally {
      setPolicyLoading(false);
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
        setNotification({ 
          type: "success", 
          message: isId ? `IP ${ip} berhasil dibebaskan dari pemblokiran.` : `IP ${ip} successfully released from jail.` 
        });
        fetchAuditData();
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || (isId ? "Gagal membuka blokir IP" : "Failed to unban IP") });
    }
  };

  const handleManualBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBanIp.trim()) return;

    try {
      const res = await banIp(manualBanIp.trim(), manualBanReason, manualBanDuration);
      if (res.success) {
        setNotification({ 
          type: "success", 
          message: isId 
            ? `IP ${manualBanIp} berhasil diblokir selama ${manualBanDuration} menit.` 
            : `IP ${manualBanIp} successfully banned for ${manualBanDuration} minutes.` 
        });
        setShowBanModal(false);
        setManualBanIp("");
        fetchAuditData();
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || (isId ? "Gagal memblokir IP" : "Failed to ban IP") });
    }
  };

  const handleTriggerDigest = async (period: "on_demand" | "weekly") => {
    try {
      setSendingDigest(true);
      const res = await sendReportDigest(period);
      if (res.success) {
        setNotification({ 
          type: "success", 
          message: isId 
            ? "Laporan SLA Digest berhasil dikirim ke Telegram & Email!" 
            : "SLA Digest Report successfully dispatched to Telegram & Email!" 
        });
      } else {
        setNotification({ type: "error", message: isId ? "Gagal mengirimkan SLA digest report" : "Failed to send SLA digest report" });
      }
    } catch (err: any) {
      setNotification({ type: "error", message: err.message || (isId ? "Gagal mengirim digest report" : "Failed to send digest report") });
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

  const totalLogins = stats ? Math.max(stats.totalAttempts, auditLogs.length) : auditLogs.length;
  const successLogins = stats && typeof stats.successCount === "number"
    ? Math.max(stats.successCount, auditLogs.filter(l => l.status === "success").length)
    : auditLogs.filter(l => l.status === "success").length;
  const failedLogins = stats && typeof stats.failedCount === "number"
    ? Math.max(stats.failedCount, auditLogs.filter(l => l.status === "failed").length)
    : auditLogs.filter(l => l.status === "failed").length;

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
          <button onClick={() => setNotification(null)} className="text-xs font-bold underline ml-4 hover:opacity-80 cursor-pointer">
            {isId ? "Tutup" : "Dismiss"}
          </button>
        </div>
      )}

      {/* Top Banner & Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="text-indigo-600 dark:text-indigo-400 shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isId ? "Total Percobaan Login" : "Total Login Attempts"}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-0.5">{totalLogins}</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              {isId ? "Akumulatif (Buffer audit: 500 riwayat)" : "Cumulative (Audit buffer: 500 history)"}
            </div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="text-emerald-600 dark:text-emerald-400 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isId ? "Login Berhasil" : "Successful Logins"}
            </div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">{successLogins}</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              {totalLogins > 0 
                ? (isId ? `${((successLogins / totalLogins) * 100).toFixed(1)}% tingkat keberhasilan` : `${((successLogins / totalLogins) * 100).toFixed(1)}% success rate`) 
                : "0%"}
            </div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="text-amber-600 dark:text-amber-400 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isId ? "Login Gagal (Failed)" : "Failed Logins"}
            </div>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono mt-0.5">{failedLogins}</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              {isId ? "Percobaan kredensial salah" : "Invalid credential attempts"}
            </div>
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="text-rose-600 dark:text-rose-400 shrink-0">
            <UserX className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isId ? "IP Diblokir (Jailed)" : "Jailed IPs (Banned)"}
            </div>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono mt-0.5">{bannedIps.length}</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              {isId ? "Fail2Ban Auto-Shield Aktif" : "Fail2Ban Auto-Shield Active"}
            </div>
          </div>
        </div>
      </div>

      {/* Global 2FA Policy Card (Super Admin Only) */}
      <div className="p-5 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="text-indigo-600 dark:text-indigo-400 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isId ? "Kebijakan Keamanan Otentikasi 2FA (Super Admin)" : "2FA Authentication Security Policy (Super Admin)"}
                </h3>
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Global Policy
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isId 
                  ? "Atur kewajiban Two-Factor Authentication untuk akun Super Admin atau seluruh pengguna sistem." 
                  : "Configure Two-Factor Authentication mandatory enforcement for Super Admin accounts or all system users."}
              </p>
            </div>
          </div>
          {!isSuperAdmin && (
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-xl flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              {isId ? "Khusus Super Admin" : "Super Admin Only"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {/* Toggle Super Admin 2FA */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1a1a1e] border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{isId ? "Wajibkan 2FA untuk Super Admin" : "Enforce 2FA for Super Admin"}</span>
                {securityPolicy.enforce2faSuperAdmin && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    ACTIVE
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isId 
                  ? "Super Admin wajib memasang Google Authenticator saat login pertama kali." 
                  : "Super Admin must configure Google Authenticator upon next login."}
              </div>
            </div>
            <label className={`relative inline-flex items-center ${isSuperAdmin ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}>
              <input
                type="checkbox"
                disabled={!isSuperAdmin || policyLoading}
                checked={securityPolicy.enforce2faSuperAdmin}
                onChange={() => handleTogglePolicy("enforce2faSuperAdmin")}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>

          {/* Toggle All Users 2FA */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1a1a1e] border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{isId ? "Wajibkan 2FA untuk Seluruh Pengguna" : "Enforce 2FA for All Users"}</span>
                {securityPolicy.enforce2faAllUsers && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                    ENFORCED
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isId 
                  ? "Setiap user yang login tanpa 2FA aktif akan diarahkan ke setup 2FA secara paksa." 
                  : "Every user logging in without active 2FA will be forced to setup 2FA."}
              </div>
            </div>
            <label className={`relative inline-flex items-center ${isSuperAdmin ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}>
              <input
                type="checkbox"
                disabled={!isSuperAdmin || policyLoading}
                checked={securityPolicy.enforce2faAllUsers}
                onChange={() => handleTogglePolicy("enforce2faAllUsers")}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </div>
      </div>

      {/* Action Bar & Controls */}
      <div className="p-4 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4 transition-colors">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowBanModal(true)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md shadow-rose-600/20 cursor-pointer active:scale-95"
          >
            <Lock className="w-4 h-4" />
            <span>{isId ? "Blokir IP Manual" : "Manual IP Jail"}</span>
          </button>
          
          <button
            onClick={() => handleTriggerDigest("on_demand")}
            disabled={sendingDigest}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md shadow-indigo-600/20 cursor-pointer active:scale-95"
          >
            {sendingDigest ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{isId ? "Kirim SLA Report Digest Sekarang" : "Send SLA Report Digest Now"}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAuditData}
            disabled={loading}
            className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title={isId ? "Segarkan Data" : "Refresh Data"}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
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
                {isId ? "Daftar IP Terisolasi (Fail2Ban Jailed IPs)" : "Isolated IP List (Fail2Ban Jailed IPs)"}
              </h3>
            </div>
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400 font-mono">
              {isId ? `${bannedIps.length} IP Aktif Diblokir` : `${bannedIps.length} Active Jailed IPs`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3">IP Address</th>
                  <th className="px-6 py-3">{isId ? "Alasan Pemblokiran" : "Ban Reason"}</th>
                  <th className="px-6 py-3">{isId ? "Waktu Blokir" : "Banned At"}</th>
                  <th className="px-6 py-3">{isId ? "Kedaluwarsa (Expires)" : "Expires"}</th>
                  <th className="px-6 py-3 text-right">{isId ? "Aksi" : "Action"}</th>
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
                        {b.reason} ({b.failedCount} {isId ? "percobaan gagal" : "failed attempts"})
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400 font-mono">
                        {new Date(b.bannedAt).toLocaleTimeString(isId ? "id-ID" : "en-US")}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold font-mono text-[11px]">
                          <Clock className="w-3.5 h-3.5" />
                          {isId ? `${remainingMin} menit tersisa` : `${remainingMin} min remaining`}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          onClick={() => handleUnban(b.ip)}
                          className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-lg font-bold transition inline-flex items-center gap-1.5 cursor-pointer text-xs"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>{isId ? "Lepas Blokir (Unban)" : "Unban IP"}</span>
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
      <div className="bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition-colors">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-500" />
              {isId ? "Log Audit Keamanan & Akses Login" : "Security & Authentication Audit Log"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isId 
                ? "Riwayat autentikasi real-time dengan pelacakan brute-force & audit trail" 
                : "Real-time authentication history with brute-force tracking & audit trail"}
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
                placeholder={isId ? "Cari user, IP, atau keterangan..." : "Search user, IP, or reason..."}
                className="pl-9 pr-4 py-1.5 bg-slate-100 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-60 font-medium font-mono"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              {(["all", "success", "failed", "blocked"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
                    statusFilter === st
                      ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  {st === "all" ? (isId ? "Semua" : "All") : st === "success" ? (isId ? "Success" : "Success") : st === "failed" ? (isId ? "Failed" : "Failed") : (isId ? "Blocked" : "Blocked")}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">{isId ? "Waktu (WIB)" : "Timestamp"}</th>
                <th className="px-6 py-3">Username</th>
                <th className="px-6 py-3">IP Address</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">{isId ? "Keterangan / Reason" : "Reason / Details"}</th>
                <th className="px-6 py-3">{isId ? "Device / User Agent" : "Device / User Agent"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500 dark:text-slate-400 font-medium">
                    {isId ? "Belum ada catatan log audit yang sesuai." : "No matching security audit log records found."}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20 transition">
                    <td className="px-6 py-3 font-mono text-slate-500 dark:text-slate-400">
                      {new Date(log.timestamp).toLocaleString(isId ? "id-ID" : "en-US")}
                    </td>
                    <td className="px-6 py-3 font-bold text-slate-900 dark:text-white font-mono">
                      {log.username}
                    </td>
                    <td className="px-6 py-3 font-mono text-slate-600 dark:text-slate-300">
                      {log.ip}
                    </td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                        log.status === "success"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : log.status === "failed"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}>
                        {log.status === "success" && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {log.status === "failed" && <AlertTriangle className="w-3.5 h-3.5" />}
                        {log.status === "blocked" && <XCircle className="w-3.5 h-3.5" />}
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-300">
                      {log.reason || "-"}
                    </td>
                    <td className="px-6 py-3 text-slate-400 dark:text-slate-500 font-mono text-[11px] max-w-xs truncate" title={log.userAgent}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#141416] w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl p-6 text-slate-800 dark:text-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {isId ? "Blokir IP Manual" : "Manual IP Jail"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isId ? "Tambahkan IP ke daftar Fail2Ban jail" : "Add IP to Fail2Ban jail list"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBanModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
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
                  placeholder={isId ? "Contoh: 192.168.1.100" : "e.g. 192.168.1.100"}
                  required
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  {isId ? "Alasan Pemblokiran:" : "Ban Reason:"}
                </label>
                <input
                  type="text"
                  value={manualBanReason}
                  onChange={(e) => setManualBanReason(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  {isId ? "Durasi Pemblokiran (Menit):" : "Ban Duration (Minutes):"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={manualBanDuration}
                  onChange={(e) => setManualBanDuration(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-mono"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBanModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <Lock className="w-4 h-4" />
                  <span>{isId ? "Terapkan Blokir" : "Apply Jail Ban"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
