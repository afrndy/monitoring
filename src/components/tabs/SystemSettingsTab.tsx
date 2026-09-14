import React, { useState, useEffect } from "react";
import { 
  Sliders, 
  Building2, 
  Activity, 
  Bell, 
  Thermometer, 
  Database, 
  Save, 
  Download, 
  Upload, 
  Send, 
  Volume2, 
  Clock,
  RotateCcw,
  ShieldCheck,
  Image as ImageIcon,
  Play,
  Zap,
  Radio,
  Flame,
  Disc,
  BellRing
} from "lucide-react";
import { SystemSettings, AppUser } from "../../types";
import { Language, translations, TranslationKey } from "../../i18n";
import { 
  playIncidentAudio, 
  playNotificationChime, 
  SOUND_PRESETS, 
  NOTIFICATION_SOUND_PRESETS,
  AlertSoundType,
  NotificationSoundType 
} from "../../utils/soundAlerts";

interface SystemSettingsTabProps {
  currentUser: AppUser | null;
  onSaveNotification?: (type: "success" | "error" | "info", msg: string) => void;
  onSettingsUpdated?: (newSettings: SystemSettings) => void;
  onLanguageChange?: (lang: Language) => void;
}

export const SystemSettingsTab: React.FC<SystemSettingsTabProps> = ({
  currentUser,
  onSaveNotification,
  onSettingsUpdated,
  onLanguageChange
}) => {
  const [activeSection, setActiveSection] = useState<"general" | "monitoring" | "notifications" | "telemetry" | "maintenance">("general");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [testingTg, setTestingTg] = useState<boolean>(false);
  const [testingDiscord, setTestingDiscord] = useState<boolean>(false);
  const [testingSlack, setTestingSlack] = useState<boolean>(false);
  const [testingWhatsapp, setTestingWhatsapp] = useState<boolean>(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState<boolean>(false);


  // Active language helper
  const currentLang: Language = (settings?.general?.language as Language) || "en";
  const t = (key: TranslationKey, fallback?: string): string => {
    return translations[currentLang]?.[key] || translations.en[key] || fallback || key;
  };

  // Fetch current settings on mount
  useEffect(() => {
    fetchSettings();
  }, []);

  // Live preview: apply accent color & language to <html> whenever local state changes
  useEffect(() => {
    if (!settings) return;

    // Live apply accent color
    const accent = settings.general?.accentColor || "indigo";
    const ALL_ACCENTS = ["accent-indigo","accent-blue","accent-violet","accent-emerald","accent-rose","accent-amber"];
    ALL_ACCENTS.forEach(c => document.documentElement.classList.remove(c));
    document.documentElement.classList.add(`accent-${accent}`);

    // Live apply language
    const lang = (settings.general?.language as Language) || "en";
    document.documentElement.setAttribute("lang", lang);
    try {
      localStorage.setItem("app_language", lang);
    } catch {}
  }, [settings?.general?.accentColor, settings?.general?.language]);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/settings");
      const data = await res.json();
      if (data.success && data.settings) {
        setSettings(data.settings);
        if (onSettingsUpdated) onSettingsUpdated(data.settings);
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", "Failed to load system settings: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!settings) return;
    try {
      setSaving(true);
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { 
          "Content-Type": "application/json",
          "x-user": currentUser?.name || "Administrator"
        },
        body: JSON.stringify(settings)
      });
      const data = await res.json();
      if (data.success) {
        setSettings(data.settings);
        if (onSettingsUpdated) onSettingsUpdated(data.settings);
        // Play gentle confirmation chime if notification sound is enabled
        if (data.settings?.general?.enableNotificationSound !== false) {
          playNotificationChime(data.settings?.general?.notificationSoundType || "soft_chime");
        }
        if (onSaveNotification) onSaveNotification("success", t("settings_saved_msg", "System settings successfully updated."));
      } else {
        if (onSaveNotification) onSaveNotification("error", data.error || "Failed to update settings");
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!settings?.notifications.telegram.botToken || !settings?.notifications.telegram.chatId) {
      if (onSaveNotification) onSaveNotification("error", "Please provide both Telegram Bot Token and Chat ID before testing.");
      return;
    }
    try {
      setTestingTg(true);
      const res = await fetch("/api/settings/test-telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: settings.notifications.telegram.botToken,
          chatId: settings.notifications.telegram.chatId
        })
      });
      const data = await res.json();
      if (data.success) {
        if (onSaveNotification) onSaveNotification("success", "Telegram test alert delivered successfully! Check your channel/chat.");
      } else {
        if (onSaveNotification) onSaveNotification("error", data.error || "Telegram test failed");
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", err.message);
    } finally {
      setTestingTg(false);
    }
  };

  const handleTestDiscord = async () => {
    if (!settings?.notifications?.discord?.webhookUrl) {
      if (onSaveNotification) onSaveNotification("error", "Harap isi Discord Webhook URL terlebih dahulu.");
      return;
    }
    try {
      setTestingDiscord(true);
      const res = await fetch("/api/settings/test-discord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: settings.notifications.discord.webhookUrl })
      });
      const data = await res.json();
      if (data.success) {
        if (onSaveNotification) onSaveNotification("success", "Discord test alert berhasil dikirim! Periksa channel Discord Anda.");
      } else {
        if (onSaveNotification) onSaveNotification("error", data.error || "Discord test failed");
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", err.message);
    } finally {
      setTestingDiscord(false);
    }
  };

  const handleTestSlack = async () => {
    if (!settings?.notifications?.slack?.webhookUrl) {
      if (onSaveNotification) onSaveNotification("error", "Harap isi Slack Webhook URL terlebih dahulu.");
      return;
    }
    try {
      setTestingSlack(true);
      const res = await fetch("/api/settings/test-slack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: settings.notifications.slack.webhookUrl,
          channel: settings.notifications.slack.channel
        })
      });
      const data = await res.json();
      if (data.success) {
        if (onSaveNotification) onSaveNotification("success", "Slack test alert berhasil dikirim! Periksa channel Slack Anda.");
      } else {
        if (onSaveNotification) onSaveNotification("error", data.error || "Slack test failed");
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", err.message);
    } finally {
      setTestingSlack(false);
    }
  };

  const handleTestWhatsapp = async () => {
    if (!settings?.notifications?.whatsapp?.gatewayUrl || !settings?.notifications?.whatsapp?.targetNumber) {
      if (onSaveNotification) onSaveNotification("error", "Harap isi WhatsApp Gateway URL dan Target Number terlebih dahulu.");
      return;
    }
    try {
      setTestingWhatsapp(true);
      const res = await fetch("/api/settings/test-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gatewayUrl: settings.notifications.whatsapp.gatewayUrl,
          apiKey: settings.notifications.whatsapp.apiKey,
          targetNumber: settings.notifications.whatsapp.targetNumber
        })
      });
      const data = await res.json();
      if (data.success) {
        if (onSaveNotification) onSaveNotification("success", "WhatsApp test message berhasil dikirim! Periksa WhatsApp target.");
      } else {
        if (onSaveNotification) onSaveNotification("error", data.error || "WhatsApp test failed");
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", err.message);
    } finally {
      setTestingWhatsapp(false);
    }
  };


  const handleDownloadBackup = () => {
    window.open("/api/system/download-backup", "_blank");
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreFile) {
      if (onSaveNotification) onSaveNotification("error", "Please select a JSON backup file to restore.");
      return;
    }

    if (!window.confirm("WARNING: Restoring a database snapshot will overwrite your current server list and configuration. Do you wish to proceed?")) {
      return;
    }

    try {
      setRestoring(true);
      const fileText = await restoreFile.text();
      const payload = JSON.parse(fileText);

      const res = await fetch("/api/system/restore-backup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user": currentUser?.name || "Administrator"
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        if (onSaveNotification) onSaveNotification("success", "Database restored successfully. Reloading system...");
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        if (onSaveNotification) onSaveNotification("error", data.error || "Failed to restore database");
      }
    } catch (err: any) {
      if (onSaveNotification) onSaveNotification("error", "Invalid JSON format: " + err.message);
    } finally {
      setRestoring(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4">
        <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Loading system configuration...</span>
      </div>
    );
  }

  // Consistent Theme Classes
  const mainCardClass = "settings-card bg-white dark:bg-[#141416] p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 transition-colors";
  const subcardClass = "settings-subcard p-5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800/80 transition-colors";
  const labelClass = "text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1";
  const hintClass = "text-[10px] text-slate-500 dark:text-slate-400 block mt-1";
  const inputClass = "w-full bg-white dark:bg-[#18181b] text-slate-900 dark:text-slate-100 py-2.5 px-3.5 rounded-xl text-xs border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors";

  return (
    <div id="tab-settings-content" className="space-y-6">
      {/* Page Header */}
      <div className={`flex flex-wrap items-center justify-between gap-4 ${mainCardClass}`}>
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner">
            <Sliders className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">{t("settings_title", "System & Application Settings")}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">{t("settings_subtitle", "Enterprise Global Parameters, Alert Routing & Identity Configuration")}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleSaveSettings()}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 !text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/25 cursor-pointer active:scale-95"
        >
          <Save className={`w-4 h-4 !text-white ${saving ? "animate-spin" : ""}`} />
          <span className="!text-white font-bold">{saving ? t("saving", "Saving Changes...") : t("settings_save_btn", "Save Settings")}</span>
        </button>
      </div>

      {/* Main Grid: Left Tabs & Right Content Form */}
      <div className="grid grid-cols-12 gap-6">
        {/* Navigation Sidebar Tabs */}
        <div className="col-span-12 lg:col-span-3 space-y-1.5 bg-white dark:bg-[#141416] p-3 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm h-fit">
          <button
            type="button"
            onClick={() => setActiveSection("general")}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeSection === "general"
                ? "bg-indigo-50 dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent"
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{t("settings_tab_general", "General & Identity")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("monitoring")}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeSection === "monitoring"
                ? "bg-indigo-50 dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent"
            }`}
          >
            <Activity className="w-4 h-4 shrink-0" />
            <span>{t("settings_tab_monitoring", "Monitoring Engine")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("notifications")}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeSection === "notifications"
                ? "bg-indigo-50 dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent"
            }`}
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{t("settings_tab_notifications", "Alerts & Telegram")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("telemetry")}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeSection === "telemetry"
                ? "bg-indigo-50 dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent"
            }`}
          >
            <Thermometer className="w-4 h-4 shrink-0" />
            <span>{t("settings_tab_telemetry", "Sensors & Telemetry")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("maintenance")}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeSection === "maintenance"
                ? "bg-indigo-50 dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent"
            }`}
          >
            <Database className="w-4 h-4 shrink-0" />
            <span>{t("settings_tab_maintenance", "Backup & Retention")}</span>
          </button>
        </div>

        {/* Right Settings Form Body */}
        <div className="col-span-12 lg:col-span-9 bg-white dark:bg-[#141416] p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 transition-colors">
          {/* SECTION 1: GENERAL & IDENTITY */}
          {activeSection === "general" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  {t("settings_tab_general", "General & Identity")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t("settings_subtitle", "Enterprise system name, branding, timezone, interface language, and theme accents.")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1">
                  <label className={labelClass}>{t("st_system_name", "Application System Name")}</label>
                  <input
                    type="text"
                    value={settings.general.systemName}
                    onChange={(e) => setSettings({
                      ...settings,
                      general: { ...settings.general, systemName: e.target.value }
                    })}
                    className={inputClass}
                    placeholder="e.g. ServerGuard Enterprise"
                  />
                  <span className={hintClass}>{t("st_system_name_hint", "Displayed on browser tab title and top header")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_system_tagline", "Application Tagline / Subtitle")}</label>
                  <input
                    type="text"
                    value={settings.general.systemTagline || ""}
                    onChange={(e) => setSettings({
                      ...settings,
                      general: { ...settings.general, systemTagline: e.target.value }
                    })}
                    className={inputClass}
                    placeholder="e.g. Enterprise Monitor"
                  />
                  <span className={hintClass}>{t("st_system_tagline_hint", "Displayed below application name in sidebar and login header")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_org_name", "Organization / Company Name")}</label>
                  <input
                    type="text"
                    value={settings.general.organizationName}
                    onChange={(e) => setSettings({
                      ...settings,
                      general: { ...settings.general, organizationName: e.target.value }
                    })}
                    className={inputClass}
                    placeholder="e.g. LPDB-KUMKM Data Center"
                  />
                  <span className={hintClass}>{t("st_org_name_hint", "Included in official PDF SLA and availability audit sign-offs")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_dept_name", "Department / Division Name")}</label>
                  <input
                    type="text"
                    value={settings.general.departmentName}
                    onChange={(e) => setSettings({
                      ...settings,
                      general: { ...settings.general, departmentName: e.target.value }
                    })}
                    className={inputClass}
                    placeholder="e.g. Infrastructures & DevOps Division"
                  />
                  <span className={hintClass}>{t("st_dept_name_hint", "Appears in footer sign-off of generated reports")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_default_tab", "Default Landing Tab")}</label>
                  <select
                    value={settings.general.defaultLandingTab}
                    onChange={(e) => setSettings({
                      ...settings,
                      general: { ...settings.general, defaultLandingTab: e.target.value }
                    })}
                    className={`${inputClass} font-semibold`}
                  >
                    <option value="overview">Dashboard Overview</option>
                    <option value="servers">Servers Management</option>
                    <option value="sla">SLA Availability Report</option>
                    <option value="nti">NTI Enviromux Telemetry</option>
                    <option value="ups">UPS Power Telemetry</option>
                    <option value="bandwidth">Bandwidth & Speedtest</option>
                  </select>
                  <span className={hintClass}>{t("st_default_tab_hint", "Initial screen shown immediately after logging in")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_timezone", "System Timezone")}</label>
                  <select
                    value={settings.general.timezone}
                    onChange={(e) => setSettings({
                      ...settings,
                      general: { ...settings.general, timezone: e.target.value }
                    })}
                    className={`${inputClass} font-mono`}
                  >
                    <option value="Asia/Jakarta">Asia/Jakarta (WIB - UTC+7)</option>
                    <option value="Asia/Makassar">Asia/Makassar (WITA - UTC+8)</option>
                    <option value="Asia/Jayapura">Asia/Jayapura (WIT - UTC+9)</option>
                    <option value="UTC">UTC (Universal Coordinated Time)</option>
                  </select>
                  <span className={hintClass}>{t("st_timezone_hint", "Default timezone for metrics stamps and reporting intervals")}</span>
                </div>

                {/* Language */}
                <div className="space-y-1">
                  <label className={labelClass}>{t("st_language", "Interface Language")}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { value: "en" as const, label: "English", flag: "🇺🇸", sub: "English (United States)" },
                      { value: "id" as const, label: "Indonesia", flag: "🇮🇩", sub: "Bahasa Indonesia" }
                    ]).map(langItem => (
                      <button
                        key={langItem.value}
                        type="button"
                        onClick={() => {
                          setSettings({ ...settings, general: { ...settings.general, language: langItem.value } });
                          if (onLanguageChange) {
                            onLanguageChange(langItem.value);
                          }
                        }}
                        className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          settings.general.language === langItem.value
                            ? "bg-indigo-50 dark:bg-indigo-600/15 border-indigo-400 dark:border-indigo-500/50 shadow-sm"
                            : "bg-white dark:bg-[#18181b] border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700"
                        }`}
                      >
                        <span className="text-xl leading-none">{langItem.flag}</span>
                        <div>
                          <span className={`text-xs font-bold block ${settings.general.language === langItem.value ? "text-indigo-700 dark:text-indigo-300" : "text-slate-900 dark:text-slate-100"}`}>{langItem.label}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">{langItem.sub}</span>
                        </div>
                        {settings.general.language === langItem.value && (
                          <span className="ml-auto w-4 h-4 rounded-full bg-indigo-500 flex items-center justify-center shrink-0">
                            <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 16 16"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/></svg>
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <span className={hintClass}>{t("st_language_hint", "Affects application labels, date/number formats and UI locale")}</span>
                </div>

                {/* Accent Color — full width */}
                <div className="space-y-2 sm:col-span-2">
                  <label className={labelClass}>{t("st_accent_color", "Dashboard Accent Color")}</label>
                  <div className="flex flex-wrap gap-2">
                    {([
                      { value: "indigo",  label: "Indigo",  bg: "#6366f1", ring: "ring-indigo-400"  },
                      { value: "blue",    label: "Blue",    bg: "#3b82f6", ring: "ring-blue-400"    },
                      { value: "violet",  label: "Violet",  bg: "#8b5cf6", ring: "ring-violet-400"  },
                      { value: "emerald", label: "Emerald", bg: "#10b981", ring: "ring-emerald-400" },
                      { value: "rose",    label: "Rose",    bg: "#f43f5e", ring: "ring-rose-400"    },
                      { value: "amber",   label: "Amber",   bg: "#f59e0b", ring: "ring-amber-400"   },
                    ]).map(color => (
                      <button
                        key={color.value}
                        type="button"
                        title={color.label}
                        onClick={() => setSettings({ ...settings, general: { ...settings.general, accentColor: color.value } })}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 transition-all cursor-pointer ${
                          settings.general.accentColor === color.value
                            ? `border-current ring-2 ${color.ring} ring-offset-2 ring-offset-white dark:ring-offset-[#141416]`
                            : "border-transparent hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                        style={{ color: color.bg }}
                      >
                        <span className="w-5 h-5 rounded-full shadow-md shrink-0" style={{ backgroundColor: color.bg }} />
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{color.label}</span>
                        {settings.general.accentColor === color.value && (
                          <svg className="w-3.5 h-3.5 ml-0.5" fill="currentColor" viewBox="0 0 16 16"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/></svg>
                        )}
                      </button>
                    ))}
                  </div>
                  <span className={hintClass}>{t("st_accent_color_hint", "Changes the primary accent color across buttons, badges, and active nav indicators")}</span>
                </div>

                {/* Sound Alert Card with Sound Preset Selector */}
                <div className={`sm:col-span-2 ${subcardClass} flex flex-col gap-4`}>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
                        <Volume2 className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block">{t("st_sound_alert", "Audible Siren / Chime on Node Incident")}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          {t("st_sound_alert_hint", "Plays an audio alert in the browser when any monitored node becomes DOWN")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => playIncidentAudio(settings.general.alertSoundType || "siren")}
                        className="px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{currentLang === "id" ? "Uji Suara Terpilih" : "Test Selected Audio"}</span>
                      </button>
                      <input
                        type="checkbox"
                        checked={settings.general.enableSoundAlert}
                        onChange={(e) => {
                          const updated = {
                            ...settings,
                            general: { ...settings.general, enableSoundAlert: e.target.checked }
                          };
                          setSettings(updated);
                          if (onSettingsUpdated) onSettingsUpdated(updated);
                        }}
                        className="w-5 h-5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                      />
                    </div>
                  </div>

                  {/* Sound Presets Options Grid */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t("st_sound_theme", "Incident Alert Sound Tone")} ({SOUND_PRESETS.length} {currentLang === "id" ? "Pilihan Suara" : "Presets"})
                      </label>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {t("st_sound_theme_hint", "Select the audio sound effect played when a node becomes DOWN")}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {SOUND_PRESETS.map((preset) => {
                        const isSelected = (settings.general.alertSoundType || "siren") === preset.id;
                        const isSiren = preset.category === "siren";
                        return (
                          <div
                            key={preset.id}
                            onClick={() => {
                              const updated = {
                                ...settings,
                                general: { ...settings.general, alertSoundType: preset.id }
                              };
                              setSettings(updated);
                              if (onSettingsUpdated) onSettingsUpdated(updated);
                              playIncidentAudio(preset.id);
                            }}
                            className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2.5 relative overflow-hidden ${
                              isSelected
                                ? "bg-indigo-500/10 border-indigo-500 dark:border-indigo-400 text-slate-900 dark:text-white shadow-sm ring-1 ring-indigo-500/30"
                                : "bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300"
                            } ${!settings.general.enableSoundAlert ? "opacity-60" : ""}`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? "border-indigo-600 dark:border-indigo-400 bg-indigo-600 dark:bg-indigo-400"
                                  : "border-slate-400 dark:border-slate-600"
                              }`}>
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold block truncate">
                                    {t(preset.labelKey as any, preset.defaultLabel)}
                                  </span>
                                  {isSiren && (
                                    <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-rose-500/15 text-rose-500 shrink-0">
                                      Siren
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                                  {preset.desc}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playIncidentAudio(preset.id);
                              }}
                              className="p-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-500 text-slate-700 dark:text-slate-300 transition-all cursor-pointer shrink-0 active:scale-90"
                              title={`Preview ${preset.defaultLabel}`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Sound 2: System Notification & Recovery Chime Card */}
                <div className={`sm:col-span-2 ${subcardClass} flex flex-col gap-4`}>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
                        <BellRing className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block">
                          {t("st_notif_sound", "System Notification & Recovery Chime")}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          {t("st_notif_sound_hint", "Plays a gentle double-tone chime when a server recovers or upon successful system actions")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => playNotificationChime(settings.general.notificationSoundType || "soft_chime")}
                        className="px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{t("st_test_notif_sound", "Test Selected Chime")}</span>
                      </button>
                      <input
                        type="checkbox"
                        checked={settings.general.enableNotificationSound !== false}
                        onChange={(e) => {
                          const updated = {
                            ...settings,
                            general: { ...settings.general, enableNotificationSound: e.target.checked }
                          };
                          setSettings(updated);
                          if (onSettingsUpdated) onSettingsUpdated(updated);
                          if (e.target.checked) playNotificationChime(settings.general.notificationSoundType || "soft_chime");
                        }}
                        className="w-5 h-5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                      />
                    </div>
                  </div>

                  {/* Notification Sound Presets Options Grid */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {t("st_notif_theme", "Notification & Recovery Chime Tone")} ({SOUND_PRESETS.length} {currentLang === "id" ? "Pilihan Suara" : "Presets"})
                      </label>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {t("st_notif_theme_hint", "Select the audio sound effect played on recovery and notification events")}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {SOUND_PRESETS.map((preset) => {
                        const isSelected = (settings.general.notificationSoundType || "soft_chime") === preset.id;
                        const isSiren = preset.category === "siren";
                        return (
                          <div
                            key={preset.id}
                            onClick={() => {
                              const updated = {
                                ...settings,
                                general: { ...settings.general, notificationSoundType: preset.id }
                              };
                              setSettings(updated);
                              if (onSettingsUpdated) onSettingsUpdated(updated);
                              playIncidentAudio(preset.id);
                            }}
                            className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2.5 relative overflow-hidden ${
                              isSelected
                                ? "bg-indigo-500/10 border-indigo-500 dark:border-indigo-400 text-slate-900 dark:text-white shadow-sm ring-1 ring-indigo-500/30"
                                : "bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300"
                            } ${settings.general.enableNotificationSound === false ? "opacity-60" : ""}`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? "border-indigo-600 dark:border-indigo-400 bg-indigo-600 dark:bg-indigo-400"
                                  : "border-slate-400 dark:border-slate-600"
                              }`}>
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold block truncate">
                                    {t(preset.labelKey as any, preset.defaultLabel)}
                                  </span>
                                  {isSiren && (
                                    <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-rose-500/15 text-rose-500 shrink-0">
                                      Siren
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                                  {preset.desc}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playIncidentAudio(preset.id);
                              }}
                              className="p-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-500 text-slate-700 dark:text-slate-300 transition-all cursor-pointer shrink-0 active:scale-90"
                              title={`Preview ${preset.defaultLabel}`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Logo Setting Card */}
                <div className={`sm:col-span-2 ${subcardClass} flex flex-col md:flex-row items-start md:items-center justify-between gap-5`}>
                  <div className="flex items-start gap-3.5">
                    {/* Live Logo Preview Box */}
                    <div className={`w-24 h-24 rounded-2xl flex items-center justify-center shrink-0 relative group overflow-hidden ${
                      settings.general.logoUrl 
                        ? "bg-transparent border border-slate-700/50 p-1" 
                        : "bg-slate-900 border border-slate-700/80 p-2.5"
                    }`}>
                      {settings.general.logoUrl ? (
                        <img 
                          src={settings.general.logoUrl} 
                          alt="Logo Preview" 
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 rounded-xl flex items-center justify-center shadow-inner">
                          <ShieldCheck className="w-10 h-10 text-white" />
                        </div>
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">{t("st_logo_title", "Application & Organization Logo")}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 max-w-md">
                        {t("st_logo_hint", "Displayed in the sidebar, login screen, and exported PDF reports.")}
                      </span>
                      {settings.general.logoUrl ? (
                        <span className="inline-flex items-center gap-1 mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold font-mono">
                          ✓ {currentLang === "id" ? "Logo Kustom Aktif" : "Custom Logo Active"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 mt-1 text-[10px] text-slate-400 font-semibold font-mono">
                          {currentLang === "id" ? "Menggunakan Logo Default" : "Using Default System Icon"}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                    {/* File Upload Button */}
                    <label className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all cursor-pointer shadow-md shadow-indigo-600/20 active:scale-95 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t("st_logo_upload", "Upload Logo Image")}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (file.size > 2 * 1024 * 1024) {
                              alert("File image too large! Please upload an image under 2MB.");
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = (event) => {
                              const base64 = event.target?.result as string;
                              if (base64) {
                                setSettings({
                                  ...settings,
                                  general: { ...settings.general, logoUrl: base64 }
                                });
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>

                    {/* Reset Button */}
                    {settings.general.logoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setSettings({
                            ...settings,
                            general: { ...settings.general, logoUrl: "" }
                          });
                        }}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold border border-rose-500/25 transition-all cursor-pointer active:scale-95 shrink-0"
                        title={t("st_logo_reset", "Reset to Default Icon")}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t("st_logo_reset", "Reset to Default Icon")}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: MONITORING ENGINE */}
          {activeSection === "monitoring" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  {t("st_monitoring_title", "Monitoring Engine & Sensitivity Tuning")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t("st_monitoring_desc", "Adjust network polling frequencies, latency warning thresholds, and ICMP timeout limits.")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1">
                  <label className={labelClass}>{t("st_polling_interval", "Background Polling Interval")}</label>
                  <select
                    value={settings.monitoring.pollingIntervalSeconds}
                    onChange={(e) => setSettings({
                      ...settings,
                      monitoring: { ...settings.monitoring, pollingIntervalSeconds: parseInt(e.target.value) || 30 }
                    })}
                    className={`${inputClass} font-semibold`}
                  >
                    <option value="15">{t("st_polling_15s", "15 Seconds (Real-time High Sensitivity)")}</option>
                    <option value="30">{t("st_polling_30s", "30 Seconds (Recommended Standard)")}</option>
                    <option value="60">{t("st_polling_60s", "60 Seconds (Low Network Overhead)")}</option>
                    <option value="120">{t("st_polling_120s", "120 Seconds (Periodic Check Only)")}</option>
                  </select>
                  <span className={hintClass}>{t("st_polling_interval_hint", "Frequency of background host availability checks")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_ping_packets", "Default Ping Packet Count")}</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={settings.monitoring.defaultPingPackets}
                    onChange={(e) => setSettings({
                      ...settings,
                      monitoring: { ...settings.monitoring, defaultPingPackets: parseInt(e.target.value) || 4 }
                    })}
                    className={`${inputClass} font-mono`}
                  />
                  <span className={hintClass}>{t("st_ping_packets_hint", "Number of ICMP ECHO packets dispatched per probe (default: 4)")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_warning_latency", "Warning Latency Threshold (ms)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={10}
                      max={1000}
                      value={settings.monitoring.warningLatencyMs}
                      onChange={(e) => setSettings({
                        ...settings,
                        monitoring: { ...settings.monitoring, warningLatencyMs: parseInt(e.target.value) || 150 }
                      })}
                      className={`${inputClass} pr-10 font-mono font-bold`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">ms</span>
                  </div>
                  <span className={hintClass}>{t("st_warning_latency_hint", "Responses exceeding this latency will turn amber (Warning status)")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_critical_latency", "Critical Latency Threshold (ms)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={50}
                      max={5000}
                      value={settings.monitoring.criticalLatencyMs}
                      onChange={(e) => setSettings({
                        ...settings,
                        monitoring: { ...settings.monitoring, criticalLatencyMs: parseInt(e.target.value) || 300 }
                      })}
                      className={`${inputClass} pr-10 font-mono font-bold text-rose-600 dark:text-rose-400`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">ms</span>
                  </div>
                  <span className={hintClass}>{t("st_critical_latency_hint", "Responses exceeding this latency trigger high congestion alert")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_ping_timeout", "Probe Timeout Limit (Seconds)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={settings.monitoring.pingTimeoutSeconds}
                      onChange={(e) => setSettings({
                        ...settings,
                        monitoring: { ...settings.monitoring, pingTimeoutSeconds: parseInt(e.target.value) || 5 }
                      })}
                      className={`${inputClass} pr-10 font-mono`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">sec</span>
                  </div>
                  <span className={hintClass}>{t("st_ping_timeout_hint", "Time to wait before designating node as unreachable")}</span>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: ALERTS & TELEGRAM */}
          {activeSection === "notifications" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Bell className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  {t("st_notif_section_title", "Incident Alerting & Telegram Notifications")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t("st_notif_section_desc", "Connect Telegram bots or external Webhooks to automatically push notifications when nodes experience outages.")}
                </p>
              </div>

              {/* Telegram Card */}
              <div className={`${subcardClass} space-y-4`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold text-xs">
                      TG
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">{t("st_telegram_title", "Telegram Bot Real-time Dispatcher")}</h3>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">{t("st_telegram_sub", "Instant push notifications to your NOC / Telegram channel")}</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>{t("st_telegram_enable", "Enable Telegram Alerts")}</span>
                    <input
                      type="checkbox"
                      checked={settings.notifications.telegram.enabled}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          telegram: { ...settings.notifications.telegram, enabled: e.target.checked }
                        }
                      })}
                      className="w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className={labelClass}>{t("st_telegram_token", "Telegram Bot Token")}</label>
                    <input
                      type="password"
                      value={settings.notifications.telegram.botToken}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          telegram: { ...settings.notifications.telegram, botToken: e.target.value }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="e.g. 123456789:AAFg8Y7z9..."
                    />
                    <span className={hintClass}>{t("st_telegram_token_hint", "Obtained from Telegram @BotFather")}</span>
                  </div>

                  <div className="space-y-1">
                    <label className={labelClass}>{t("st_telegram_chat_id", "Telegram Target Chat / Channel ID")}</label>
                    <input
                      type="text"
                      value={settings.notifications.telegram.chatId}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          telegram: { ...settings.notifications.telegram, chatId: e.target.value }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="e.g. -1001234567890 or @channel"
                    />
                    <span className={hintClass}>{t("st_telegram_chat_id_hint", "Target group ID or channel username (e.g. -1001234567890)")}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-6 text-xs text-slate-700 dark:text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={settings.notifications.telegram.notifyOnDown}
                        onChange={(e) => setSettings({
                          ...settings,
                          notifications: {
                            ...settings.notifications,
                            telegram: { ...settings.notifications.telegram, notifyOnDown: e.target.checked }
                          }
                        })}
                        className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600"
                      />
                      <span>{t("st_telegram_notify_down", "Alert on Server Down")}</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={settings.notifications.telegram.notifyOnRecovery}
                        onChange={(e) => setSettings({
                          ...settings,
                          notifications: {
                            ...settings.notifications,
                            telegram: { ...settings.notifications.telegram, notifyOnRecovery: e.target.checked }
                          }
                        })}
                        className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600"
                      />
                      <span>{t("st_telegram_notify_recovery", "Alert on Server Recovery")}</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleTestTelegram}
                    disabled={testingTg || !settings.notifications.telegram.botToken || !settings.notifications.telegram.chatId}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 active:scale-95 shadow-sm"
                  >
                    <Send className={`w-3.5 h-3.5 ${testingTg ? "animate-spin" : ""}`} />
                    <span>{testingTg ? t("st_telegram_testing", "Sending...") : t("st_telegram_test_btn", "Test Telegram Notification")}</span>
                  </button>
                </div>
              </div>

              {/* Webhook Card */}
              <div className={`${subcardClass} space-y-4`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                      WH
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">{t("st_webhook_title", "Custom Webhook Integration")}</h3>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">{t("st_webhook_sub", "Post generic JSON alert payloads to Discord, Slack, or ticketing APIs")}</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>{t("st_webhook_enable", "Enable Webhook")}</span>
                    <input
                      type="checkbox"
                      checked={settings.notifications.webhook.enabled}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          webhook: { ...settings.notifications.webhook, enabled: e.target.checked }
                        }
                      })}
                      className="w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_webhook_url", "Webhook Target Endpoint URL")}</label>
                  <input
                    type="url"
                    value={settings.notifications.webhook.webhookUrl}
                    onChange={(e) => setSettings({
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        webhook: { ...settings.notifications.webhook, webhookUrl: e.target.value }
                      }
                    })}
                    className={`${inputClass} font-mono`}
                    placeholder="https://your-domain.com/api/webhook-alerts"
                  />
                  <span className={hintClass}>{t("st_webhook_url_hint", "HTTP POST with JSON payload containing node metadata on incident state change")}</span>
                </div>
              </div>

              {/* Discord Webhook Card */}
              <div className={`${subcardClass} space-y-4`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs">
                      DC
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">Discord Webhook Channel Alert</h3>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Kirim notifikasi Rich Embed warna-warni langsung ke server Discord tim</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Aktifkan Discord</span>
                    <input
                      type="checkbox"
                      checked={settings.notifications.discord?.enabled || false}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          discord: {
                            webhookUrl: settings.notifications.discord?.webhookUrl || "",
                            enabled: e.target.checked
                          }
                        }
                      })}
                      className="w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>Discord Webhook URL</label>
                  <input
                    type="url"
                    value={settings.notifications.discord?.webhookUrl || ""}
                    onChange={(e) => setSettings({
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        discord: {
                          enabled: settings.notifications.discord?.enabled || false,
                          webhookUrl: e.target.value
                        }
                      }
                    })}
                    className={`${inputClass} font-mono`}
                    placeholder="https://discord.com/api/webhooks/123456789/abcdef..."
                  />
                  <span className={hintClass}>Didapatkan dari Discord Channel Settings &rarr; Integrations &rarr; Webhooks</span>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleTestDiscord}
                    disabled={testingDiscord || !settings.notifications.discord?.webhookUrl}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 active:scale-95 shadow-sm"
                  >
                    <Send className={`w-3.5 h-3.5 ${testingDiscord ? "animate-spin" : ""}`} />
                    <span>{testingDiscord ? "Mengirim..." : "Test Discord Alert"}</span>
                  </button>
                </div>
              </div>

              {/* Slack Webhook Card */}
              <div className={`${subcardClass} space-y-4`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs">
                      SL
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">Slack Incoming Webhook Integration</h3>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Notifikasi insiden dan anomali dalam format Slack Block Kit</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Aktifkan Slack</span>
                    <input
                      type="checkbox"
                      checked={settings.notifications.slack?.enabled || false}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          slack: {
                            webhookUrl: settings.notifications.slack?.webhookUrl || "",
                            channel: settings.notifications.slack?.channel || "",
                            enabled: e.target.checked
                          }
                        }
                      })}
                      className="w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className={labelClass}>Slack Webhook URL</label>
                    <input
                      type="url"
                      value={settings.notifications.slack?.webhookUrl || ""}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          slack: {
                            enabled: settings.notifications.slack?.enabled || false,
                            channel: settings.notifications.slack?.channel || "",
                            webhookUrl: e.target.value
                          }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="https://hooks.slack.com/services/T00/B00/XXXX"
                    />
                    <span className={hintClass}>Slack App Incoming Webhooks URL</span>
                  </div>

                  <div className="space-y-1">
                    <label className={labelClass}>Target Channel (Opsional)</label>
                    <input
                      type="text"
                      value={settings.notifications.slack?.channel || ""}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          slack: {
                            enabled: settings.notifications.slack?.enabled || false,
                            webhookUrl: settings.notifications.slack?.webhookUrl || "",
                            channel: e.target.value
                          }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="#alerts-infra"
                    />
                    <span className={hintClass}>Nama channel Slack default (misal: #server-alerts)</span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleTestSlack}
                    disabled={testingSlack || !settings.notifications.slack?.webhookUrl}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 active:scale-95 shadow-sm"
                  >
                    <Send className={`w-3.5 h-3.5 ${testingSlack ? "animate-spin" : ""}`} />
                    <span>{testingSlack ? "Mengirim..." : "Test Slack Alert"}</span>
                  </button>
                </div>
              </div>

              {/* WhatsApp Gateway Card */}
              <div className={`${subcardClass} space-y-4`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                      WA
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">WhatsApp Gateway Dispatcher (Fonnte / Waha API)</h3>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Kirim pesan WhatsApp instan ke nomor darurat on-call engineer</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Aktifkan WhatsApp</span>
                    <input
                      type="checkbox"
                      checked={settings.notifications.whatsapp?.enabled || false}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          whatsapp: {
                            gatewayUrl: settings.notifications.whatsapp?.gatewayUrl || "https://api.fonnte.com/send",
                            apiKey: settings.notifications.whatsapp?.apiKey || "",
                            targetNumber: settings.notifications.whatsapp?.targetNumber || "",
                            enabled: e.target.checked
                          }
                        }
                      })}
                      className="w-4.5 h-4.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className={labelClass}>Gateway URL</label>
                    <input
                      type="url"
                      value={settings.notifications.whatsapp?.gatewayUrl || "https://api.fonnte.com/send"}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          whatsapp: {
                            enabled: settings.notifications.whatsapp?.enabled || false,
                            apiKey: settings.notifications.whatsapp?.apiKey || "",
                            targetNumber: settings.notifications.whatsapp?.targetNumber || "",
                            gatewayUrl: e.target.value
                          }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="https://api.fonnte.com/send"
                    />
                    <span className={hintClass}>Endpoint API Gateway WhatsApp</span>
                  </div>

                  <div className="space-y-1">
                    <label className={labelClass}>API Key / Token</label>
                    <input
                      type="password"
                      value={settings.notifications.whatsapp?.apiKey || ""}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          whatsapp: {
                            enabled: settings.notifications.whatsapp?.enabled || false,
                            gatewayUrl: settings.notifications.whatsapp?.gatewayUrl || "https://api.fonnte.com/send",
                            targetNumber: settings.notifications.whatsapp?.targetNumber || "",
                            apiKey: e.target.value
                          }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="Token otorisasi API Gateway"
                    />
                    <span className={hintClass}>Authorization Bearer / API token</span>
                  </div>

                  <div className="space-y-1">
                    <label className={labelClass}>Target Phone / Group</label>
                    <input
                      type="text"
                      value={settings.notifications.whatsapp?.targetNumber || ""}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          whatsapp: {
                            enabled: settings.notifications.whatsapp?.enabled || false,
                            gatewayUrl: settings.notifications.whatsapp?.gatewayUrl || "https://api.fonnte.com/send",
                            apiKey: settings.notifications.whatsapp?.apiKey || "",
                            targetNumber: e.target.value
                          }
                        }
                      })}
                      className={`${inputClass} font-mono`}
                      placeholder="6281234567890"
                    />
                    <span className={hintClass}>Nomor HP dengan kode negara (cth: 62812...)</span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleTestWhatsapp}
                    disabled={testingWhatsapp || !settings.notifications.whatsapp?.gatewayUrl || !settings.notifications.whatsapp?.targetNumber}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 active:scale-95 shadow-sm"
                  >
                    <Send className={`w-3.5 h-3.5 ${testingWhatsapp ? "animate-spin" : ""}`} />
                    <span>{testingWhatsapp ? "Mengirim..." : "Test WhatsApp Alert"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}


          {/* SECTION 4: SENSORS & TELEMETRY */}
          {activeSection === "telemetry" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Thermometer className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  {t("st_telemetry_section_title", "Environmental Sensors & UPS Power Thresholds")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t("st_telemetry_section_desc", "Define safe operational ranges for NTI Enviromux temperature/humidity units and UPS battery levels.")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1">
                  <label className={labelClass}>{t("st_nti_temp_warn", "NTI Max Warning Temperature (°C)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={10}
                      max={45}
                      value={settings.telemetry.ntiTempWarningMax}
                      onChange={(e) => setSettings({
                        ...settings,
                        telemetry: { ...settings.telemetry, ntiTempWarningMax: parseFloat(e.target.value) || 26 }
                      })}
                      className={`${inputClass} pr-10 font-mono font-bold`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">°C</span>
                  </div>
                  <span className={hintClass}>{t("st_nti_temp_warn_hint", "Ambient rack temperatures exceeding this will trigger Warning status")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_nti_temp_crit", "NTI Max Critical Temperature (°C)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={15}
                      max={60}
                      value={settings.telemetry.ntiTempCriticalMax}
                      onChange={(e) => setSettings({
                        ...settings,
                        telemetry: { ...settings.telemetry, ntiTempCriticalMax: parseFloat(e.target.value) || 28 }
                      })}
                      className={`${inputClass} pr-10 font-mono font-bold text-rose-600 dark:text-rose-400`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">°C</span>
                  </div>
                  <span className={hintClass}>{t("st_nti_temp_crit_hint", "Immediate thermal danger threshold for server room hardware")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_nti_hum_warn", "NTI Max Humidity Warning (%)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={30}
                      max={95}
                      value={settings.telemetry.ntiHumidityWarningMax}
                      onChange={(e) => setSettings({
                        ...settings,
                        telemetry: { ...settings.telemetry, ntiHumidityWarningMax: parseFloat(e.target.value) || 70 }
                      })}
                      className={`${inputClass} pr-10 font-mono font-bold`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">%</span>
                  </div>
                  <span className={hintClass}>{t("st_nti_hum_warn_hint", "Condensation risk limit for data center air cooling units")}</span>
                </div>

                <div className="space-y-1">
                  <label className={labelClass}>{t("st_ups_battery_min", "UPS Battery Minimum Warning (%)")}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={settings.telemetry.upsBatteryMinWarning}
                      onChange={(e) => setSettings({
                        ...settings,
                        telemetry: { ...settings.telemetry, upsBatteryMinWarning: parseFloat(e.target.value) || 30 }
                      })}
                      className={`${inputClass} pr-10 font-mono font-bold text-amber-600 dark:text-amber-400`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">%</span>
                  </div>
                  <span className={hintClass}>{t("st_ups_battery_min_hint", "Triggers low-battery power warning if utility mains supply fails")}</span>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: BACKUP & RETENTION */}
          {activeSection === "maintenance" && (
            <div className="space-y-6">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  {t("st_maint_section_title", "Database Snapshots & Retention Maintenance")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t("st_maint_section_desc", "Export backups, restore previous database images, and configure automated log pruning.")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Download Backup */}
                <div className={`${subcardClass} space-y-3 flex flex-col justify-between`}>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      {t("st_dl_backup_title", "Download Database Snapshot")}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {t("st_dl_backup_desc", "Download a complete JSON backup archive containing all server nodes, cluster definitions, cron tasks, users, and SLA logs.")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t("st_dl_backup_btn", "Download Backup File (.json)")}</span>
                  </button>
                </div>

                {/* Restore Backup */}
                <form onSubmit={handleRestoreSubmit} className={`${subcardClass} space-y-3 flex flex-col justify-between`}>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Upload className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      {t("st_restore_backup_title", "Restore Database Backup")}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {t("st_restore_backup_desc", "Upload and restore a previously exported JSON backup file.")}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => setRestoreFile(e.target.files ? e.target.files[0] : null)}
                      className="w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-200 dark:file:bg-slate-800 file:text-slate-800 dark:file:text-slate-200 hover:file:bg-slate-300 dark:hover:file:bg-slate-700 cursor-pointer"
                    />
                    <button
                      type="submit"
                      disabled={restoring || !restoreFile}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-600/20 cursor-pointer"
                    >
                      <Upload className={`w-3.5 h-3.5 ${restoring ? "animate-spin" : ""}`} />
                      <span>{restoring ? t("st_restoring_btn", "Restoring Database...") : t("st_restore_backup_btn", "Upload & Restore")}</span>
                    </button>
                  </div>
                </form>
              </div>

              <div className={`${subcardClass} space-y-4`}>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  {t("st_retention_title", "Automated Data Retention Policy")}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className={labelClass}>{t("st_prune_logs", "Prune Logs Older Than")}</label>
                    <select
                      value={settings.maintenance.autoPruneLogsDays}
                      onChange={(e) => setSettings({
                        ...settings,
                        maintenance: { ...settings.maintenance, autoPruneLogsDays: parseInt(e.target.value) || 90 }
                      })}
                      className={`${inputClass} font-semibold`}
                    >
                      <option value="30">{t("st_retention_30d", "30 Days")}</option>
                      <option value="60">{t("st_retention_60d", "60 Days")}</option>
                      <option value="90">{t("st_retention_90d", "90 Days (Recommended)")}</option>
                      <option value="180">{t("st_retention_180d", "180 Days (Half Year)")}</option>
                      <option value="365">{t("st_retention_365d", "365 Days (1 Year)")}</option>
                    </select>
                    <span className={hintClass}>{t("st_prune_logs_hint", "Stale ping latency probes and audit events will be purged periodically")}</span>
                  </div>

                  <div className="space-y-1">
                    <label className={labelClass}>{t("st_backup_max", "Maximum Auto-Backups to Retain")}</label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={settings.maintenance.autoPruneBackupsMax}
                      onChange={(e) => setSettings({
                        ...settings,
                        maintenance: { ...settings.maintenance, autoPruneBackupsMax: parseInt(e.target.value) || 20 }
                      })}
                      className={`${inputClass} font-mono`}
                    />
                    <span className={hintClass}>{t("st_backup_max_hint", "Oldest snapshot files in backups directory will be cleaned up")}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Save Bar */}
          <div className="mt-8 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t("st_footer_notice", "Settings are persisted to local database storage immediately upon saving.")}
            </span>
            <button
              type="button"
              onClick={() => handleSaveSettings()}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 !text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/25 cursor-pointer active:scale-95"
            >
              <Save className={`w-4 h-4 !text-white ${saving ? "animate-spin" : ""}`} />
              <span className="!text-white font-bold">{saving ? t("saving", "Saving Changes...") : t("settings_save_btn", "Save Settings")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
