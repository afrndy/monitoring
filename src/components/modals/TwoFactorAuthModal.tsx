import React, { useState, useEffect } from "react";
import { AppUser } from "../../types";
import { ShieldCheck, ShieldAlert, KeyRound, CheckCircle2, AlertCircle, Copy, Check, QrCode, Lock, RefreshCw, X } from "lucide-react";
import { generate2faSecret, verifyAndEnable2fa, disable2fa } from "../../lib/api";

export interface TwoFactorAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser | null;
  onUserUpdated: (updatedUser: AppUser) => void;
}

export const TwoFactorAuthModal: React.FC<TwoFactorAuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUserUpdated
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Setup state
  const [step, setStep] = useState<"initial" | "setup" | "disable">("initial");
  const [secretKey, setSecretKey] = useState<string>("");
  const [otpauthUrl, setOtpauthUrl] = useState<string>("");
  const [otpCode, setOtpCode] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [disablePassword, setDisablePassword] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessMsg(null);
      setOtpCode("");
      setDisablePassword("");
      setStep("initial");
    }
  }, [isOpen, currentUser]);

  if (!isOpen || !currentUser) return null;

  const is2faActive = Boolean(currentUser.twoFactorEnabled);

  const handleStartSetup = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await generate2faSecret(currentUser.id);
      if (res.success) {
        setSecretKey(res.secret);
        setOtpauthUrl(res.otpauthUrl);
        setStep("setup");
      } else {
        setError(res.error || "Gagal menginisialisasi 2FA");
      }
    } catch (err: any) {
      setError(err.message || "Gagal memproses setup 2FA");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.trim().length !== 6) {
      setError("Masukkan 6-digit kode OTP dari aplikasi Google Authenticator");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await verifyAndEnable2fa(currentUser.id, otpCode.trim());
      if (res.success) {
        setSuccessMsg("Two-Factor Authentication berhasil diaktifkan!");
        const updated = { ...currentUser, twoFactorEnabled: true };
        onUserUpdated(updated);
        setStep("initial");
      } else {
        setError(res.error || "Kode OTP salah atau kedaluwarsa");
      }
    } catch (err: any) {
      setError(err.message || "Gagal verifikasi kode OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const res = await disable2fa(currentUser.id, disablePassword);
      if (res.success) {
        setSuccessMsg("2FA berhasil dinonaktifkan.");
        const updated = { ...currentUser, twoFactorEnabled: false };
        onUserUpdated(updated);
        setStep("initial");
      } else {
        setError(res.error || "Gagal menonaktifkan 2FA");
      }
    } catch (err: any) {
      setError(err.message || "Gagal menonaktifkan 2FA");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const qrImageUrl = otpauthUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(otpauthUrl)}`
    : "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#121316] w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl flex flex-col text-slate-800 dark:text-slate-200">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border ${
              is2faActive 
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                : "bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400"
            }`}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Two-Factor Authentication (2FA)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Google Authenticator / TOTP RFC 6238
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Initial View */}
          {step === "initial" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">Status Proteksi Akun</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {is2faActive 
                      ? "Akun Anda dilindungi dengan autentikasi dua faktor." 
                      : "2FA belum diaktifkan. Akun Anda rentan terhadap pencurian password."}
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  is2faActive 
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                }`}>
                  {is2faActive ? "AKTIF" : "NONAKTIF"}
                </span>
              </div>

              {!is2faActive ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Dengan mengaktifkan Two-Factor Authentication (TOTP), Anda akan diminta memasukkan 6-digit kode OTP dari aplikasi Google Authenticator setiap kali login ke ServerGuard.
                  </p>
                  <button
                    onClick={handleStartSetup}
                    disabled={loading}
                    className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    Aktifkan 2FA Sekarang
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-600 dark:text-emerald-400">
                    Setiap percobaan login akun <strong className="font-mono">{currentUser.username}</strong> akan memerlukan kode OTP Google Authenticator.
                  </div>
                  <button
                    onClick={() => setStep("disable")}
                    className="w-full py-2.5 px-4 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    Nonaktifkan Two-Factor Authentication
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Setup View */}
          {step === "setup" && (
            <form onSubmit={handleVerifyAndEnable} className="space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                1. Pindai QR Code di bawah ini menggunakan aplikasi <strong>Google Authenticator</strong> atau <strong>Authy</strong> di ponsel Anda:
              </div>

              {/* QR Code Container */}
              <div className="flex flex-col items-center justify-center p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt="2FA QR Code"
                    className="w-44 h-44 rounded-lg bg-white p-1 border border-slate-200 shadow-sm"
                  />
                ) : (
                  <div className="w-44 h-44 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center">
                    <QrCode className="w-10 h-10 text-slate-400 animate-pulse" />
                  </div>
                )}
                
                <div className="mt-3 text-center">
                  <span className="text-[11px] text-slate-400 block mb-1">Atau masukkan kunci rahasia secara manual:</span>
                  <div className="flex items-center gap-2">
                    <code className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-mono text-xs font-bold rounded-lg tracking-wider border border-slate-200 dark:border-slate-700">
                      {secretKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(secretKey)}
                      className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition"
                      title="Salin Secret Key"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Code Verification Step */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  2. Masukkan 6-digit kode OTP dari aplikasi:
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Contoh: 123456"
                  autoFocus
                  className="w-full text-center tracking-[0.4em] font-mono text-xl py-3 px-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep("initial")}
                  className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading || otpCode.length !== 6}
                  className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Verifikasi & Aktifkan
                </button>
              </div>
            </form>
          )}

          {/* Disable View */}
          {step === "disable" && (
            <form onSubmit={handleDisable2fa} className="space-y-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-700 dark:text-amber-400">
                Peringatan: Menonaktifkan 2FA akan mengurangi keamanan akun Anda.
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Konfirmasi Password Anda:
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    placeholder="Masukkan password akun"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-medium"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep("initial")}
                  className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
                  Konfirmasi Nonaktifkan
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
