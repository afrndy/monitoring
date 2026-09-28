import React, { useState } from "react";
import { Server } from "../../types";
import { Lock, X, AlertTriangle, Eye, EyeOff, Play, Download } from "lucide-react";
import { useLanguage } from "../../i18n";

export interface RdpCredentialModalProps {
  isOpen: boolean;
  onClose: () => void;
  server: Server | null;
  rdpUsername: string;
  setRdpUsername: (username: string) => void;
  rdpPassword: string;
  setRdpPassword: (password: string) => void;
  rdpDomain: string;
  setRdpDomain: (domain: string) => void;
  rdpSaveCreds: boolean;
  setRdpSaveCreds: (save: boolean) => void;
  rdpCredError: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onDownloadRdp?: (server: Server) => void;
  currentLanguage?: string;
}

export const RdpCredentialModal: React.FC<RdpCredentialModalProps> = ({
  isOpen,
  onClose,
  server,
  rdpUsername,
  setRdpUsername,
  rdpPassword,
  setRdpPassword,
  rdpDomain,
  setRdpDomain,
  rdpSaveCreds,
  setRdpSaveCreds,
  rdpCredError,
  onSubmit,
  onDownloadRdp,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [showRdpPassword, setShowRdpPassword] = useState<boolean>(false);

  if (!isOpen || !server) return null;

  return (
    <div id="rdp-credentials-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn select-none font-sans text-left">
      <div className="bg-white dark:bg-[#10121a] w-full max-w-lg rounded-3xl border border-slate-200 dark:border-indigo-500/30 overflow-hidden shadow-2xl text-slate-800 dark:text-slate-200">
        {/* Modal Header */}
        <div className="px-6 py-5 bg-slate-50 dark:bg-gradient-to-r dark:from-slate-900 dark:via-indigo-950 dark:to-slate-900 border-b border-slate-200 dark:border-indigo-500/20 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500/10 dark:bg-indigo-600/20 border border-indigo-500/20 dark:border-indigo-500/30 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 shadow-sm">
              <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {isId ? "Gerbang Autentikasi RDP" : "RDP Authentication Gateway"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isId ? "Masukkan kredensial Windows Server untuk " : "Enter Windows Server credentials for "}
                <strong className="text-indigo-600 dark:text-indigo-300">{server.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Content */}
        <form onSubmit={onSubmit} className="p-6 space-y-5">
          {/* Error Alert Box */}
          {rdpCredError && (
            <div className="bg-rose-500/10 border border-rose-500/30 p-3.5 rounded-xl flex items-start gap-3 text-xs text-rose-700 dark:text-rose-300 animate-pulse">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <strong className="block text-rose-800 dark:text-rose-200 font-bold">
                  {isId ? "Autentikasi Gagal:" : "Authentication Failed:"}
                </strong>
                <span>{rdpCredError}</span>
              </div>
            </div>
          )}

          {/* IP Target & Port (Readonly) */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block uppercase tracking-wider">
                {isId ? "IP Server Target" : "Target Server IP"}
              </label>
              <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-xl text-xs font-mono text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-between">
                <span>{server.ip.split(":")[0]}</span>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded font-mono">TCP</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block uppercase tracking-wider">
                {isId ? "Port RDP" : "RDP Port"}
              </label>
              <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-xl text-xs font-mono text-indigo-700 dark:text-indigo-300 font-bold">
                {server.details?.rdpPort || 3389}
              </div>
            </div>
          </div>

          {/* Username Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block uppercase tracking-wider">
              {isId ? "Username Windows" : "Windows Username"}
            </label>
            <input
              type="text"
              required
              value={rdpUsername}
              onChange={(e) => setRdpUsername(e.target.value)}
              placeholder="Username"
              className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:outline-none transition-all shadow-sm"
            />
            <p className="text-[11px] text-blue-600 dark:text-blue-300/80 mt-1 font-mono">
              {isId 
                ? <>Gunakan format <span className="text-slate-900 dark:text-white font-bold">&apos;Administrator&apos;</span> atau <span className="text-slate-900 dark:text-white font-bold">&apos;.\username&apos;</span> untuk akun lokal Windows.</>
                : <>Use format <span className="text-slate-900 dark:text-white font-bold">&apos;Administrator&apos;</span> or <span className="text-slate-900 dark:text-white font-bold">&apos;.\username&apos;</span> when using local Windows accounts.</>}
            </p>
          </div>

          {/* Password Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block uppercase tracking-wider">
              {isId ? "Password Windows" : "Windows Password"}
            </label>
            <div className="relative flex items-center">
              <input
                type={showRdpPassword ? "text" : "password"}
                value={rdpPassword}
                onChange={(e) => setRdpPassword(e.target.value)}
                placeholder={isId ? "Masukkan password akun Windows..." : "Enter Windows account password..."}
                className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:outline-none transition-all shadow-sm"
              />
              <button
                type="button"
                onClick={() => setShowRdpPassword(!showRdpPassword)}
                className="absolute right-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                {showRdpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Domain / Workgroup Input (Optional) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block uppercase tracking-wider">
              {isId ? "Domain / Workgroup" : "Domain / Workgroup"}{" "}
              <span className="text-slate-400 text-[10px] font-normal">{isId ? "(Opsional)" : "(Optional)"}</span>
            </label>
            <input
              type="text"
              value={rdpDomain}
              onChange={(e) => setRdpDomain(e.target.value)}
              placeholder="WORKGROUP or DOMAIN.LOCAL"
              className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:outline-none transition-all shadow-sm"
            />
          </div>

          {/* Save Credentials Checkbox */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="save-rdp-creds"
              checked={rdpSaveCreds}
              onChange={(e) => setRdpSaveCreds(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <label htmlFor="save-rdp-creds" className="text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
              {isId ? "Ingat kredensial RDP untuk server " : "Remember RDP credentials for server "}
              <strong className="text-indigo-600 dark:text-indigo-300">{server.name}</strong>
            </label>
          </div>

          {/* Modal Buttons Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {onDownloadRdp && (
                <button
                  type="button"
                  onClick={() => {
                    onDownloadRdp(server);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-slate-300 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-98"
                  title={isId ? "Unduh file .rdp untuk dibuka langsung dengan Microsoft Remote Desktop (mstsc.exe)" : "Download .rdp file to open directly with Microsoft Remote Desktop (mstsc.exe)"}
                >
                  <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{isId ? "Unduh .RDP (mstsc)" : "Download .RDP (mstsc)"}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-transparent dark:hover:bg-slate-800 text-xs font-bold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-all cursor-pointer"
              >
                {isId ? "Batal" : "Cancel"}
              </button>

              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition-all cursor-pointer flex items-center gap-2 active:scale-98"
              >
                <Play className="w-4 h-4" />
                <span>{isId ? "Hubungkan Web RDP" : "Connect Web RDP"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

