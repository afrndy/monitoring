import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import { AppUser } from "../../types";
import { ShieldCheck, ShieldAlert, KeyRound, CheckCircle2, AlertCircle, Copy, Check, QrCode, Lock, RefreshCw, X } from "lucide-react";
import { generate2faSecret, verifyAndEnable2fa, disable2fa } from "../../lib/api";
import { useLanguage } from "../../i18n";

export interface TwoFactorAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AppUser | null;
  onUserUpdated: (updatedUser: AppUser) => void;
  currentLanguage?: "en" | "id";
  isMandatory?: boolean;
}

export const TwoFactorAuthModal: React.FC<TwoFactorAuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUserUpdated,
  currentLanguage,
  isMandatory = false,
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Setup state
  const [step, setStep] = useState<"initial" | "setup" | "disable">("initial");
  const [secretKey, setSecretKey] = useState<string>("");
  const [otpauthUrl, setOtpauthUrl] = useState<string>("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [otpCode, setOtpCode] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [disablePassword, setDisablePassword] = useState<string>("");

  const generateQrCode = async (url: string) => {
    if (!url) return;
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 240,
        margin: 2,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });
      setQrDataUrl(dataUrl);
    } catch (err: any) {
      console.warn("toDataURL failed, attempting SVG fallback:", err);
      try {
        const svgString = await QRCode.toString(url, {
          type: "svg",
          margin: 2,
          color: {
            dark: "#0f172a",
            light: "#ffffff",
          },
        });
        const svgDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;
        setQrDataUrl(svgDataUrl);
      } catch (fallbackErr) {
        console.error("Failed to generate offline QR code:", fallbackErr);
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessMsg(null);
      setOtpCode("");
      setDisablePassword("");
      setQrDataUrl("");
      if (isMandatory && currentUser && !currentUser.twoFactorEnabled) {
        handleStartSetup();
      } else {
        setStep("initial");
      }
    }
  }, [isOpen, currentUser, isMandatory]);

  // Generate offline QR Code whenever otpauthUrl or secretKey is ready
  useEffect(() => {
    if (otpauthUrl) {
      generateQrCode(otpauthUrl);
    } else if (secretKey && currentUser) {
      const fallbackUrl = `otpauth://totp/ServerGuard:${encodeURIComponent(currentUser.username || currentUser.name || "user")}?secret=${secretKey}&issuer=ServerGuard`;
      setOtpauthUrl(fallbackUrl);
      generateQrCode(fallbackUrl);
    }
  }, [otpauthUrl, secretKey, currentUser]);

  if (!isOpen || !currentUser) return null;

  const is2faActive = Boolean(currentUser.twoFactorEnabled);

  const handleStartSetup = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await generate2faSecret(currentUser.id);
      if (res.success && res.secret) {
        const otpUrl = res.otpauthUrl || res.otpAuthUrl || `otpauth://totp/ServerGuard:${encodeURIComponent(currentUser.username || currentUser.name || "user")}?secret=${res.secret}&issuer=ServerGuard`;
        setSecretKey(res.secret);
        setOtpauthUrl(otpUrl);
        generateQrCode(otpUrl);
        setStep("setup");
      } else {
        setError(res.error || (isId ? "Gagal menginisialisasi 2FA" : "Failed to initialize 2FA"));
      }
    } catch (err: any) {
      setError(err.message || (isId ? "Gagal memproses setup 2FA" : "Failed to process 2FA setup"));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.trim().length !== 6) {
      setError(isId ? "Masukkan 6-digit kode OTP dari aplikasi Google Authenticator" : "Enter the 6-digit OTP code from your Google Authenticator app");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await verifyAndEnable2fa(currentUser.id, otpCode.trim());
      if (res.success) {
        setSuccessMsg(isId ? "Two-Factor Authentication berhasil diaktifkan!" : "Two-Factor Authentication successfully enabled!");
        const updated = { ...currentUser, twoFactorEnabled: true };
        onUserUpdated(updated);
        setStep("initial");
      } else {
        setError(res.error || (isId ? "Kode OTP salah atau kedaluwarsa" : "Invalid or expired OTP code"));
      }
    } catch (err: any) {
      setError(err.message || (isId ? "Gagal verifikasi kode OTP" : "Failed to verify OTP code"));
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
        setSuccessMsg(isId ? "2FA berhasil dinonaktifkan." : "2FA has been disabled.");
        const updated = { ...currentUser, twoFactorEnabled: false };
        onUserUpdated(updated);
        setStep("initial");
      } else {
        setError(res.error || (isId ? "Gagal menonaktifkan 2FA" : "Failed to disable 2FA"));
      }
    } catch (err: any) {
      setError(err.message || (isId ? "Gagal menonaktifkan 2FA" : "Failed to disable 2FA"));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-[#121316] w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl flex flex-col text-slate-800 dark:text-slate-200 transition-colors">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl border ${
              is2faActive 
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                : "bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400"
            }`}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Two-Factor Authentication (2FA)
                {isMandatory && !is2faActive && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono font-bold uppercase">
                    Required
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Google Authenticator / TOTP RFC 6238
              </p>
            </div>
          </div>
          {(!isMandatory || is2faActive) && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition cursor-pointer text-xs font-bold"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {isMandatory && !is2faActive && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 text-amber-500" />
              <span>
                {isId
                  ? "Kebijakan Keamanan: Akun Anda diwajibkan mengaktifkan 2FA sebelum dapat mengakses sistem ServerGuard."
                  : "Security Policy: Your account is required to enable 2FA before accessing ServerGuard."}
              </span>
            </div>
          )}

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
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isId ? "Status Proteksi Akun" : "Account Protection Status"}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {is2faActive 
                      ? (isId ? "Akun Anda dilindungi dengan autentikasi dua faktor." : "Your account is secured with two-factor authentication.") 
                      : (isId ? "2FA belum diaktifkan. Akun Anda rentan terhadap pencurian password." : "2FA is not enabled. Your account is vulnerable to credential theft.")}
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border font-mono ${
                  is2faActive 
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                }`}>
                  {is2faActive ? (isId ? "AKTIF" : "ACTIVE") : (isId ? "NONAKTIF" : "INACTIVE")}
                </span>
              </div>

              {!is2faActive ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isId 
                      ? "Dengan mengaktifkan Two-Factor Authentication (TOTP), Anda akan diminta memasukkan 6-digit kode OTP dari aplikasi Google Authenticator setiap kali login ke ServerGuard." 
                      : "By enabling Two-Factor Authentication (TOTP), you will be prompted for a 6-digit OTP code from Google Authenticator / TOTP app whenever logging into ServerGuard."}
                  </p>
                  <button
                    onClick={handleStartSetup}
                    disabled={loading}
                    className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    <span>{isId ? "Aktifkan 2FA Sekarang" : "Enable 2FA Now"}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-700 dark:text-emerald-400">
                    {isId 
                      ? `Setiap percobaan login akun ${currentUser.username} akan memerlukan kode OTP Google Authenticator.` 
                      : `Every login attempt for user ${currentUser.username} will require a TOTP authentication code.`}
                  </div>
                  <button
                    onClick={() => setStep("disable")}
                    className="w-full py-2.5 px-4 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>{isId ? "Nonaktifkan Two-Factor Authentication" : "Disable Two-Factor Authentication"}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Setup View */}
          {step === "setup" && (
            <form onSubmit={handleVerifyAndEnable} className="space-y-4">
              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {isId 
                  ? "1. Pindai QR Code di bawah ini menggunakan aplikasi Google Authenticator atau Authy di ponsel Anda:" 
                  : "1. Scan the QR code below using Google Authenticator, Authy, or your password manager:"}
              </div>

              {/* QR Code Container */}
              <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="2FA QR Code"
                    className="w-48 h-48 rounded-xl bg-white p-2 border border-slate-200 shadow-sm object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 bg-slate-100 dark:bg-slate-800 rounded-xl flex flex-col items-center justify-center gap-2">
                    <QrCode className="w-10 h-10 text-slate-400 animate-pulse" />
                    <span className="text-[11px] text-slate-400 font-mono">Generating QR...</span>
                  </div>
                )}
                
                <div className="mt-3 text-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
                    {isId ? "Atau masukkan kunci rahasia secara manual:" : "Or enter the secret key manually:"}
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="px-2.5 py-1 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-mono text-xs font-bold rounded-lg tracking-wider border border-slate-200 dark:border-slate-700 select-all">
                      {secretKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(secretKey)}
                      className="p-1.5 hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                      title={isId ? "Salin Secret Key" : "Copy Secret Key"}
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Code Verification Step */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  {isId ? "2. Masukkan 6-digit kode OTP dari aplikasi:" : "2. Enter the 6-digit OTP code from the app:"}
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder={isId ? "Contoh: 123456" : "e.g. 123456"}
                  autoFocus
                  className="w-full text-center tracking-[0.4em] font-mono text-xl py-3 px-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                />
              </div>

              <div className="flex gap-2 pt-2">
                {(!isMandatory || is2faActive) && (
                  <button
                    type="button"
                    onClick={() => setStep("initial")}
                    className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition cursor-pointer"
                  >
                    {isId ? "Batal" : "Cancel"}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={loading || otpCode.length !== 6}
                  className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{isId ? "Verifikasi & Aktifkan" : "Verify & Enable"}</span>
                </button>
              </div>
            </form>
          )}

          {/* Disable View */}
          {step === "disable" && (
            <form onSubmit={handleDisable2fa} className="space-y-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-700 dark:text-amber-400">
                {isId ? "Peringatan: Menonaktifkan 2FA akan mengurangi keamanan akun Anda." : "Warning: Disabling 2FA will lower your account security."}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isId ? "Konfirmasi Password Anda:" : "Confirm Your Password:"}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    placeholder={isId ? "Masukkan password akun" : "Enter account password"}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-medium"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep("initial")}
                  className="flex-1 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
                  <span>{isId ? "Konfirmasi Nonaktifkan" : "Confirm Disable"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
