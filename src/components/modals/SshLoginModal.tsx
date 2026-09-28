import React, { useState } from "react";
import { Server } from "../../types";
import { Terminal, Info, RefreshCw, CheckCircle2, XCircle, Save, Eye, EyeOff, KeyRound } from "lucide-react";
import { useLanguage } from "../../i18n";

export interface SshLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  server: Server | null;
  formSshUsername: string;
  setFormSshUsername: (username: string) => void;
  formSshPort: number | string;
  setFormSshPort: (port: number | string) => void;
  formSshPassword: string;
  setFormSshPassword: (password: string) => void;
  sshTestStatus: "idle" | "testing" | "success" | "error";
  setSshTestStatus: (status: "idle" | "testing" | "success" | "error") => void;
  sshTestMessage: string;
  onTestConnection: () => void;
  onSaveCredentials: () => void;
  currentLanguage?: string;
}

export const SshLoginModal: React.FC<SshLoginModalProps> = ({
  isOpen,
  onClose,
  server,
  formSshUsername,
  setFormSshUsername,
  formSshPort,
  setFormSshPort,
  formSshPassword,
  setFormSshPassword,
  sshTestStatus,
  setSshTestStatus,
  sshTestMessage,
  onTestConnection,
  onSaveCredentials,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen || !server) return null;

  return (
    <div id="ssh-login-form-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#141416] w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl space-y-5 p-6 relative text-slate-800 dark:text-slate-200 transition-colors">
        {/* Modal Header */}
        <div className="flex justify-between items-start border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {isId ? "Form Login Server SSH" : "SSH Server Login Form"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {server.name} ({server.ip.split(":")[0]})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
          >
            ✕
          </button>
        </div>

        {/* Form Inputs */}
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 font-mono">
                {isId ? "Username SSH" : "SSH Username"}
              </label>
              <input
                type="text"
                value={formSshUsername}
                onChange={(e) => {
                  setFormSshUsername(e.target.value);
                  setSshTestStatus("idle");
                }}
                placeholder="monitoring or root"
                className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 font-mono">
                {isId ? "Port SSH" : "SSH Port"}
              </label>
              <input
                type="number"
                value={formSshPort}
                onChange={(e) => {
                  setFormSshPort(Number(e.target.value));
                  setSshTestStatus("idle");
                }}
                placeholder="22"
                className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 font-mono">
              {isId ? "Password SSH" : "SSH Password"}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={formSshPassword}
                onChange={(e) => {
                  setFormSshPassword(e.target.value);
                  setSshTestStatus("idle");
                }}
                placeholder={isId ? "Masukkan password SSH..." : "Enter SSH password..."}
                className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl pl-4 pr-10 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Status Test Box & Info Helper */}
          {sshTestStatus === "idle" ? (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 rounded-xl text-[11px] font-mono flex items-center gap-2 leading-relaxed">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {isId 
                  ? <>Harap klik <strong>Test Connection</strong> terlebih dahulu untuk memverifikasi kredensial sebelum menyimpan.</>
                  : <>Please click <strong>Test Connection</strong> first to verify credentials before saving.</>}
              </span>
            </div>
          ) : (
            <div className={`p-3 rounded-xl text-xs font-mono border flex items-center gap-2 ${
              sshTestStatus === "testing"
                ? "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30"
                : sshTestStatus === "success"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold"
                : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30"
            }`}>
              {sshTestStatus === "testing" && <RefreshCw className="w-4 h-4 animate-spin shrink-0 text-blue-500" />}
              {sshTestStatus === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
              {sshTestStatus === "error" && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
              <span>{sshTestMessage}</span>
            </div>
          )}
        </div>

        {/* Modal Actions Footer */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={onTestConnection}
            disabled={sshTestStatus === "testing" || !formSshUsername}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-200 rounded-xl text-xs font-bold font-mono transition-all border border-slate-300 dark:border-slate-700 cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${sshTestStatus === "testing" ? "animate-spin" : ""}`} />
            <span>{sshTestStatus === "testing" ? (isId ? "Menguji..." : "Testing...") : (isId ? "Uji Koneksi" : "Test Connection")}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-400 rounded-xl text-xs font-semibold cursor-pointer border border-slate-200 dark:border-transparent transition-colors"
            >
              {isId ? "Batal" : "Cancel"}
            </button>
            <button
              type="button"
              onClick={onSaveCredentials}
              disabled={sshTestStatus !== "success"}
              title={sshTestStatus === "success" ? (isId ? "Simpan kredensial SSH yang sudah terverifikasi" : "Save verified SSH credentials") : (isId ? "Klik 'Test Connection' terlebih dahulu hingga sukses untuk menyimpan" : "Click 'Test Connection' until successful to save")}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-1.5 shadow-md ${
                sshTestStatus === "success"
                  ? "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20 cursor-pointer active:scale-95"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-300 dark:border-slate-700 shadow-none"
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isId ? "Simpan Login" : "Save Login"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
