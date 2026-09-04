import React from "react";
import { Server } from "../../types";
import { Terminal, Info, RefreshCw, CheckCircle2, XCircle, Save } from "lucide-react";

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
  onSaveCredentials
}) => {
  if (!isOpen || !server) return null;

  return (
    <div id="ssh-login-form-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-white dark:bg-[#0e0f14] w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl space-y-5 p-6 relative text-slate-800 dark:text-slate-200">
        {/* Modal Header */}
        <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/10 rounded-2xl text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Terminal className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                SSH Server Login
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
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
                SSH Username
              </label>
              <input
                type="text"
                value={formSshUsername}
                onChange={(e) => {
                  setFormSshUsername(e.target.value);
                  setSshTestStatus("idle");
                }}
                placeholder="e.g. root or admin"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-xl px-4 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 font-mono">
                SSH Port
              </label>
              <input
                type="number"
                value={formSshPort}
                onChange={(e) => {
                  setFormSshPort(Number(e.target.value));
                  setSshTestStatus("idle");
                }}
                placeholder="22"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 font-mono">
              SSH Password
            </label>
            <input
              type="password"
              value={formSshPassword}
              onChange={(e) => {
                setFormSshPassword(e.target.value);
                setSshTestStatus("idle");
              }}
              placeholder="Enter SSH password..."
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-xl px-4 py-2.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900"
            />
          </div>

          {/* Status Test Box & Info Helper */}
          {sshTestStatus === "idle" ? (
            <div className="p-3 bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 rounded-xl text-[11px] font-mono flex items-center gap-2 leading-relaxed">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Perform a <strong>Test Connection</strong> successfully first to enable saving credentials.</span>
            </div>
          ) : (
            <div className={`p-3 rounded-xl text-xs font-mono border flex items-center gap-2 ${
              sshTestStatus === "testing"
                ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/30"
                : sshTestStatus === "success"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30"
            }`}>
              {sshTestStatus === "testing" && <RefreshCw className="w-4 h-4 animate-spin shrink-0" />}
              {sshTestStatus === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
              {sshTestStatus === "error" && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
              <span>{sshTestMessage}</span>
            </div>
          )}
        </div>

        {/* Modal Actions Footer */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
          <button
            type="button"
            onClick={onTestConnection}
            disabled={sshTestStatus === "testing" || !formSshUsername}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-200 rounded-xl text-xs font-bold font-mono transition-all border border-slate-300 dark:border-slate-700 cursor-pointer flex items-center gap-2 disabled:opacity-50 active:scale-98"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${sshTestStatus === "testing" ? "animate-spin" : ""}`} />
            <span>Test Connection</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-400 rounded-xl text-xs font-semibold cursor-pointer border border-slate-200 dark:border-transparent"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSaveCredentials}
              disabled={sshTestStatus !== "success" || !formSshUsername}
              title={sshTestStatus !== "success" ? "Perform a successful Test Connection first before saving" : "Save SSH Credentials"}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-1.5 ${
                sshTestStatus === "success" && formSshUsername
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white border border-emerald-400/30 shadow-lg shadow-emerald-500/20 cursor-pointer active:scale-95"
                  : "bg-slate-200 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700/60 cursor-not-allowed opacity-50"
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
