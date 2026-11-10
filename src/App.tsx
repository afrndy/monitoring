import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Terminal as XTerminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import Guacamole from "guacamole-common-js";
import { Language, translate, TranslationKey, translations } from "./i18n";
import { playIncidentAudio, playNotificationChime, AlertSoundType } from "./utils/soundAlerts";
import { 
  Server as ServerIcon, 
  Terminal, 
  RefreshCw, 
  Clock, 
  Printer, 
  Database, 
  Activity, 
  PanelLeftClose,
  PanelLeftOpen,
  PanelLeft,
  Menu,
  Plus, 
  Trash2, 
  CheckCircle2,
  Check, 
  XCircle, 
  X,
  AlertTriangle,
  AlertCircle, 
  Pencil,
  Settings,
  Search, 
  Filter, 
  Play, 
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown, 
  ToggleLeft, 
  ToggleRight, 
  Layers, 
  Cpu, 
  HardDrive, 
  Signal,
  Monitor,
  HelpCircle,
  FileText,
  Calendar,
  Info,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  ShieldCheck,
  History,
  Users,
  Download,
  LogOut,
  FileCode,
  Save,
  Thermometer,
  Droplets,
  Radio,
  Lock,
  Zap,
  BatteryCharging,
  Plug,
  Gauge,
  Bell,
  CheckCircle,
  Folder,
  FolderOpen,
  Shield,
  Maximize2,
  Minus,
  Globe,
  Power,
  Eye,
  EyeOff,
  Key,
  PieChart as PieChartIcon,
  LayoutGrid,
  List,
  Copy,
  Sun,
  Moon,
  BarChart3
} from "lucide-react";
import { 
  getServers, 
  addServer, 
  deleteServer, 
  getLogs, 
  getCrons,
  getServices, 
  addCron, 
  triggerCron, 
  getSLAReport,
  updateServerComment,
  updateServer,
  getExclusions,
  submitExclusion,
  decideExclusion,
  updateExclusion,
  deleteExclusion,
  getAuditLogs,
  getUsers,
  addUser,
  updateAppUser,
  deleteAppUser,
  updateServerStatus,
  loginUser,
  changePassword,
  getGroups,
  addGroup,
  updateGroup,
  deleteGroup,
  loginTerminal,
  runTerminalCommand,
  getOSList,
  addOS,
  updateOS,
  deleteOS,
  getLocations,
  addLocation,
  updateLocation,
  deleteLocation,
  readRemoteFile,
  writeRemoteFile,
  listRemoteDir,
  testConnectionAPI,
  getDowntimeHistory,
  updateDowntimeIncidentReason,
  deleteDowntimeHistory,
  getBandwidthInterfaces,
  getBandwidthHistory,
  runInternetSpeedtest,
  runLocalSpeedtest,
  getAnomalies,
  resetUser2fa
} from "./lib/api";


import { 
  LiveDowntimeTimer, 
  isServerInactive, 
  isUpsServer, 
  isNtiServer, 
  isServerDown, 
  isServerWarning, 
  hasServerPortDown,
  getServerWarningDetails,
  checkServerOrServiceIssue, 
  matchServerSearch, 
  getServerStatusPriorityScore, 
  formatServiceText,
  getServerServiceBadges
} from "./components/common/ServerHelpers";
import { LatencySparkline } from "./components/common/LatencySparkline";
import { PingUptimeBars } from "./components/common/PingUptimeBars";
import { MultipleRadialBarChart } from "./components/common/MultipleRadialBarChart";
import { CustomAngleCircleChart } from "./components/common/CustomAngleCircleChart";

export { 
  LiveDowntimeTimer, 
  isServerInactive, 
  isUpsServer, 
  isNtiServer, 
  isServerDown, 
  isServerWarning, 
  hasServerPortDown,
  getServerWarningDetails,
  checkServerOrServiceIssue, 
  matchServerSearch, 
  getServerStatusPriorityScore, 
  formatServiceText,
  getServerServiceBadges
};

import { Server, ServerLog, CronJob, SLAData, MonitoringType, ServerStatus, ExclusionRequest, AuditLog, AppUser, CustomGroup, OperatingSystem, ServerLocation, SystemNotification, DowntimeHistory, BandwidthTestResult, InterfaceStat, SystemSettings } from "./types";
import { motion, AnimatePresence } from "motion/react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  LineChart,
  Line,
  ReferenceArea,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LabelList
} from "recharts";

const getLatencyTrendData = (serverId: string, baseLatency: number) => {
  const data = [];
  const now = new Date();
  
  let hash = 0;
  for (let i = 0; i < serverId.length; i++) {
    hash = serverId.charCodeAt(i) + ((hash << 5) - hash);
  }

  const roundedBase = Math.max(1, Math.round(baseLatency || 1));

  for (let i = 11; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 5 * 60 * 1000);
    const label = time.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    
    const wave = Math.sin((hash + i) * 0.4) * 0.2;
    const randomFuzz = ((Math.abs(hash * (i + 1)) % 100) - 50) / 1000;
    const variationPercent = wave + randomFuzz;
    
    const latency = Math.max(1, Math.round(roundedBase * (1 + variationPercent)));
    data.push({
      time: label,
      latency: latency,
    });
  }
  return data;
};

const getDailySLATrendData = (slaReport: SLAData[], averageSla: number) => {
  const data = [];
  const now = new Date();
  
  const dbAvg = slaReport.find(r => r.groupName === "Database Cluster")?.averageSla || 99.93;
  const webAvg = slaReport.find(r => r.groupName === "Web Gateway")?.averageSla || 98.78;
  const devAvg = slaReport.find(r => r.groupName === "Development")?.averageSla || 99.99;
  const globalAvg = averageSla || 99.57;

  // Let's create 30 days of data
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const label = d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
    
    // Seeded random variation per day to make it look realistic
    const daySeed = d.getDate() + d.getMonth() * 30;
    const dbFuzz = (Math.sin(daySeed * 0.55) * 0.1) - (daySeed % 3 === 0 ? 0.05 : 0);
    const webFuzz = (Math.cos(daySeed * 0.4) * 0.35) - (daySeed % 4 === 0 ? 0.15 : 0);
    const devFuzz = (Math.sin(daySeed * 0.7) * 0.05) - (daySeed % 5 === 0 ? 0.02 : 0);

    const dbVal = Math.min(100, Math.max(90, Number((dbAvg + dbFuzz).toFixed(2))));
    const webVal = Math.min(100, Math.max(90, Number((webAvg + webFuzz).toFixed(2))));
    const devVal = Math.min(100, Math.max(90, Number((devAvg + devFuzz).toFixed(2))));
    const globVal = Math.min(100, Math.max(90, Number(((dbVal + webVal + devVal) / 3).toFixed(2))));

    data.push({
      name: label,
      "Database Cluster": dbVal,
      "Web Gateway": webVal,
      "Development": devVal,
      "Global Avg": globVal
    });
  }
  return data;
};



import { CustomSelectDropdown } from "./components/common/CustomSelectDropdown";

const mockEventLogs: Record<string, any[]> = {
  system: [
    { id: "SYS-1001", time: "07:11:45", event_id: 7036, source: "Service Control Manager", type: "Information", description: "The Windows Update service entered the running state." },
    { id: "SYS-1002", time: "07:09:12", event_id: 1074, source: "User32", type: "Information", description: "The process explorer.exe has initiated the restart of computer on behalf of user admin." },
    { id: "SYS-1003", time: "07:04:30", event_id: 6005, source: "EventLog", type: "Information", description: "The Event log service was started." },
    { id: "SYS-1004", time: "06:58:15", event_id: 5012, source: "WAS", type: "Warning", description: "A process serving application pool 'DefaultAppPool' suffered a connection timeout." },
    { id: "SYS-1005", time: "06:12:00", event_id: 4104, source: "Power-Troubleshooter", type: "Information", description: "The system has returned from a low power state." }
  ],
  security: [
    { id: "SEC-2001", time: "07:12:01", event_id: 4624, source: "Microsoft-Windows-Security-Auditing", type: "Success Audit", description: "An account was successfully logged on. Account Name: admin. Logon Type: 10 (RDP)." },
    { id: "SEC-2002", time: "07:10:45", event_id: 4625, source: "Microsoft-Windows-Security-Auditing", type: "Failure Audit", description: "An account failed to log on. Account Name: root. Failure Reason: Unknown user name or bad password." },
    { id: "SEC-2003", time: "07:08:15", event_id: 4624, source: "Microsoft-Windows-Security-Auditing", type: "Success Audit", description: "An account was successfully logged on. Account Name: db_sync_agent. Logon Type: 3 (Network)." },
    { id: "SEC-2004", time: "06:45:10", event_id: 4724, source: "Microsoft-Windows-Security-Auditing", type: "Success Audit", description: "An attempt was made to reset an account's password. Target Account: dev_user1." },
    { id: "SEC-2005", time: "05:12:30", event_id: 4648, source: "Microsoft-Windows-Security-Auditing", type: "Success Audit", description: "A logon was attempted using explicit credentials." }
  ],
  application: [
    { id: "APP-3001", time: "07:11:55", event_id: 1000, source: "Application Error", type: "Error", description: "Faulting application name: node.exe, version: 18.16.0.0, faulting module name: ntdll.dll." },
    { id: "APP-3002", time: "07:10:20", event_id: 1026, source: ".NET Runtime", type: "Error", description: "Application: SyncService.exe. Framework Version: v4.0.30319. Description: The process was terminated due to an unhandled exception." },
    { id: "APP-3003", time: "07:05:00", event_id: 2001, source: "MySQL", type: "Information", description: "Database engine initialized and listening for TCP connections on port 3306." },
    { id: "APP-3004", time: "06:12:35", event_id: 104, source: "Nginx", type: "Warning", description: "Could not open logs file: permission denied. Falling back to stdout." },
    { id: "APP-3005", time: "05:30:12", event_id: 902, source: "Zabbix Agent", type: "Information", description: "Zabbix Agent active checks configured and connected successfully." }
  ]
};

interface ToastNotification {
  id: string;
  serverId: string;
  serverName: string;
  oldStatus: ServerStatus;
  newStatus: ServerStatus;
  timestamp: string;
}

import { XTermView } from "./components/modals/XTermView";
import { GuacamoleRdpViewport } from "./components/modals/GuacamoleRdpViewport";
import { ZabbixLogo } from "./components/common/ZabbixLogo";

import { ZabbixAgentDashboard } from "./components/tabs/ZabbixAgentDashboard";
import { SnmpDashboard } from "./components/tabs/SnmpDashboard";

import { SlaDatePickerInput } from "./components/common/SlaDatePickerInput";
import { SpeedometerGauge } from "./components/common/SpeedometerGauge";
import { NtiEnviromuxDashboard } from "./components/tabs/NtiEnviromuxDashboard";
import { UpsPowerDashboard, getUpsDefaultTelemetry } from "./components/tabs/UpsPowerDashboard";
import { SystemLogsTab } from "./components/tabs/SystemLogsTab";
import { CronTasksTab } from "./components/tabs/CronTasksTab";
import { SlaReportTab } from "./components/tabs/SlaReportTab";
import { ResourceReportTab } from "./components/tabs/ResourceReportTab";
import { ExclusionsTab } from "./components/tabs/ExclusionsTab";
import { AuditLogsTab } from "./components/tabs/AuditLogsTab";
import { UsersManagementTab } from "./components/tabs/UsersManagementTab";
import { GroupsManagementTab } from "./components/tabs/GroupsManagementTab";
import { DowntimeHistoryTab } from "./components/tabs/DowntimeHistoryTab";
import { BandwidthTab } from "./components/tabs/BandwidthTab";
import { ServicesTab } from "./components/tabs/ServicesTab";
import { DatabaseQueryMonitorTab } from "./components/tabs/DatabaseQueryMonitorTab";
import { MonitorServiceTab } from "./components/tabs/MonitorServiceTab";
import { ListServerTab } from "./components/tabs/ListServerTab";
import { SystemSettingsTab } from "./components/tabs/SystemSettingsTab";
import { SecurityAuditTab } from "./components/tabs/SecurityAuditTab";
import { HttpSyntheticTab } from "./components/tabs/HttpSyntheticTab";
import { MaintenanceModal } from "./components/MaintenanceModal";
import { ServerDowntimeHistoryModal } from "./components/modals/ServerDowntimeHistoryModal";
import { TwoFactorAuthModal } from "./components/modals/TwoFactorAuthModal";

import { SshLoginModal } from "./components/modals/SshLoginModal";
import { SftpFileManagerModal } from "./components/modals/SftpFileManagerModal";
import { RdpCredentialModal } from "./components/modals/RdpCredentialModal";
import { AddCronModal } from "./components/modals/AddCronModal";
import { setAppFavicon } from "./utils/favicon";

function formatDowntimeDuration(downSince?: string, fallbackTime?: string): string {
  const targetIso = downSince || fallbackTime;
  if (!targetIso) return "00m 00s";
  const startTime = new Date(targetIso).getTime();
  if (isNaN(startTime)) return "00m 00s";
  const diffSec = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}

function formatDateTimeWIB(dateStr?: string): string {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).replace(/\./g, ":") + " UTC+7";
  } catch (e) {
    return dateStr;
  }
}

import { GuestDashboardView } from "./components/views/GuestDashboardView";

export default function App() {
  // Dark & Light Mode Theme State
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = localStorage.getItem("app_theme");
      if (saved === "light" || saved === "dark") return saved;
      return "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("app_theme", theme);
      if (theme === "light") {
        document.documentElement.classList.add("light");
        document.documentElement.classList.remove("dark");
      } else {
        document.documentElement.classList.add("dark");
        document.documentElement.classList.remove("light");
      }
    } catch (e) {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === "light" ? "dark" : "light"));
  };

  // Language State
  const [currentLanguage, setCurrentLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem("app_language") as Language;
      if (saved === "en" || saved === "id") return saved;
    } catch {}
    return "id";
  });

  useEffect(() => {
    try {
      localStorage.setItem("app_language", currentLanguage);
      document.documentElement.setAttribute("lang", currentLanguage);
      window.dispatchEvent(new CustomEvent("app_language_change", { detail: currentLanguage }));
    } catch (e) {}
  }, [currentLanguage]);

  const t = useCallback((key: TranslationKey, fallback?: string): string => {
    return translate(currentLanguage, key, fallback);
  }, [currentLanguage]);

  const isId = currentLanguage === "id";

  const handleToggleLanguage = async () => {
    const nextLang: Language = currentLanguage === "id" ? "en" : "id";
    setCurrentLanguage(nextLang);
    try {
      localStorage.setItem("app_language", nextLang);
      document.documentElement.setAttribute("lang", nextLang);
      window.dispatchEvent(new CustomEvent("app_language_change", { detail: nextLang }));
    } catch (_) {}
    if (systemSettings) {
      const updated = {
        ...systemSettings,
        general: {
          ...systemSettings.general,
          language: nextLang
        }
      };
      setSystemSettings(updated);
      try {
        await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updated)
        });
      } catch (_) {}
    }
  };

  // Realtime Live Ticker state (updates every 1s for live downtime timer)
  const [, setLiveNow] = useState<number>(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setLiveNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Authentication State with Active Timestamp Expiry (Ensures session auto-terminates even if browser restores tabs)
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    try {
      // Clear legacy localStorage auth keys
      localStorage.removeItem("serverguard_user");
      localStorage.removeItem("serverguard_token");

      const saved = sessionStorage.getItem("serverguard_user");
      const lastActiveStr = sessionStorage.getItem("serverguard_last_active");

      if (!saved) return null;

      const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
      if (lastActiveStr) {
        const lastActive = parseInt(lastActiveStr, 10);
        if (isNaN(lastActive) || (Date.now() - lastActive > INACTIVITY_TIMEOUT_MS)) {
          // Session expired while browser was closed or tab was inactive
          sessionStorage.removeItem("serverguard_user");
          sessionStorage.removeItem("serverguard_token");
          sessionStorage.removeItem("serverguard_last_active");
          return null;
        }
      }

      sessionStorage.setItem("serverguard_last_active", String(Date.now()));
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  // Auto-Logout Session Security: 10 minutes inactivity timeout with tab focus & visibility verification
  useEffect(() => {
    if (!currentUser || currentUser.role === "guest") return;

    const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
    let timeoutId: NodeJS.Timeout;
    let lastStampUpdate = Date.now();

    const terminateSession = (reason: string) => {
      triggerNotification("error", reason);
      setCurrentUser(null);
      sessionStorage.removeItem("serverguard_user");
      sessionStorage.removeItem("serverguard_token");
      sessionStorage.removeItem("serverguard_last_active");
      localStorage.removeItem("serverguard_user");
      localStorage.removeItem("serverguard_token");
    };

    const checkTimestampExpiry = () => {
      const lastActiveStr = sessionStorage.getItem("serverguard_last_active");
      if (lastActiveStr) {
        const lastActive = parseInt(lastActiveStr, 10);
        if (!isNaN(lastActive) && (Date.now() - lastActive > INACTIVITY_TIMEOUT_MS)) {
          terminateSession("Sesi Anda telah berakhir otomatis demi keamanan karena tidak ada aktivitas selama 10 menit.");
          return true;
        }
      }
      return false;
    };

    const resetInactivityTimer = () => {
      if (checkTimestampExpiry()) return;

      clearTimeout(timeoutId);
      const now = Date.now();
      if (now - lastStampUpdate > 5000) {
        sessionStorage.setItem("serverguard_last_active", String(now));
        lastStampUpdate = now;
      }

      timeoutId = setTimeout(() => {
        terminateSession("Sesi Anda telah berakhir otomatis demi keamanan karena tidak ada aktivitas selama 10 menit.");
      }, INACTIVITY_TIMEOUT_MS);
    };

    // Check expiry when user switches back to tab or reopens browser
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (!checkTimestampExpiry()) {
          resetInactivityTimer();
        }
      }
    };

    const handleWindowFocus = () => {
      if (!checkTimestampExpiry()) {
        resetInactivityTimer();
      }
    };

    // Catch 401 unauthorized from API interceptor
    const handleUnauthorized = (e: any) => {
      const msg = e?.detail?.message || "Sesi Anda telah berakhir. Silakan login kembali.";
      terminateSession(msg);
    };

    const activityEvents = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetInactivityTimer, { passive: true }));
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("serverguard:unauthorized", handleUnauthorized);

    resetInactivityTimer();

    return () => {
      clearTimeout(timeoutId);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetInactivityTimer));
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("serverguard:unauthorized", handleUnauthorized);
    };
  }, [currentUser]);
  const [loginUsernameInput, setLoginUsernameInput] = useState("");
  const [loginPasswordInput, setLoginPasswordInput] = useState("");
  const [is2faRequired, setIs2faRequired] = useState(false);
  const [login2faTokenInput, setLogin2faTokenInput] = useState("");
  const [is2faModalOpen, setIs2faModalOpen] = useState(false);
  const [is2faMandatory, setIs2faMandatory] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Navigation
  const [activeTab, setActiveTab] = useState<"overview" | "servers" | "nti" | "ups" | "logs" | "crons" | "downtime_history" | "sla" | "resource_report" | "exclusions" | "audit" | "security_audit" | "synthetic_http" | "users" | "groups" | "bandwidth" | "list_server" | "monitor_service" | "services" | "db_queries" | "guest_mode" | "settings">((): any => {
    try {
      const saved = localStorage.getItem("app_active_tab");
      const validTabs = ["overview", "servers", "nti", "ups", "logs", "crons", "downtime_history", "sla", "resource_report", "exclusions", "audit", "security_audit", "synthetic_http", "users", "groups", "bandwidth", "list_server", "monitor_service", "services", "db_queries", "guest_mode", "settings"];
      if (saved && validTabs.includes(saved)) {
        return saved as any;
      }
    } catch (e) {}
    return "overview";
  });

  useEffect(() => {
    try {
      localStorage.setItem("app_active_tab", activeTab);
    } catch (e) {}
  }, [activeTab]);

  // Immediate smooth menu tab navigation
  const navigateTab = (tab: any, protocolFilter?: "all" | "ping" | "snmp" | "zabbix" | "peringatan" | "bermasalah" | "inactive") => {
    setActiveTab(tab);
    try {
      sessionStorage.setItem("app_tab_navigated", "true");
    } catch (_) {}
    if (tab === "servers") {
      setNodeProtocolFilter(protocolFilter || "all");
    }
  };

  // Enterprise Enhancements States
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState<boolean>(false);
  const [anomalies, setAnomalies] = useState<any[]>([]);

  // Periodic Anomaly Detection Poller
  useEffect(() => {
    const fetchAnomalies = async () => {
      try {
        const res = await getAnomalies();
        setAnomalies(res || []);
      } catch (_) {}
    };
    fetchAnomalies();
    const timer = setInterval(fetchAnomalies, 45000);
    return () => clearInterval(timer);
  }, []);

  // State Management
  const [servers, setServers] = useState<Server[]>([]);
  const serversRef = useRef(servers);

  const prevServerStatusMapRef = useRef<Map<string, string>>(new Map());
  const isInitialServerLoadRef = useRef<boolean>(true);
  useEffect(() => {
    serversRef.current = servers;
  }, [servers]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [groups, setGroups] = useState<CustomGroup[]>([]);
  const [logs, setLogs] = useState<ServerLog[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const systemSettingsRef = useRef<SystemSettings | null>(null);
  useEffect(() => {
    systemSettingsRef.current = systemSettings;
  }, [systemSettings]);

  useEffect(() => {
    fetch("/api/settings")
      .then(res => res.json())
      .then(data => {
        if (data.success && data.settings) {
          setSystemSettings(data.settings);
          systemSettingsRef.current = data.settings;
          // Apply accent color
          const accent = data.settings.general?.accentColor || "indigo";
          const accentClasses = ["accent-indigo","accent-blue","accent-violet","accent-emerald","accent-rose","accent-amber"];
          accentClasses.forEach(c => document.documentElement.classList.remove(c));
          document.documentElement.classList.add(`accent-${accent}`);
          // Apply language
          const lang = (data.settings.general?.language as Language) || "id";
          setCurrentLanguage(lang);
          try {
            localStorage.setItem("app_language", lang);
            document.documentElement.setAttribute("lang", lang);
            window.dispatchEvent(new CustomEvent("app_language_change", { detail: lang }));
          } catch (_) {}
          // Apply favicon
          setAppFavicon(data.settings.general?.logoUrl);

          // Apply default landing tab if no tab was actively chosen in this session
          const defaultTab = data.settings.general?.defaultLandingTab;
          const validTabs = ["overview", "servers", "nti", "ups", "logs", "crons", "downtime_history", "sla", "exclusions", "audit", "security_audit", "synthetic_http", "users", "groups", "bandwidth", "list_server", "monitor_service", "services", "db_queries", "guest_mode", "settings"];
          if (defaultTab && validTabs.includes(defaultTab)) {
            try {
              if (!sessionStorage.getItem("app_tab_navigated")) {
                setActiveTab(defaultTab as any);
                localStorage.setItem("app_active_tab", defaultTab);
              }
            } catch (_) {}
          }
        }
      })
      .catch(() => {});
  }, []);

  // Systemctl Service Monitoring States (systemctl list-units --type=service --state=active)
  const [systemdServices, setSystemdServices] = useState<Array<{
    id: string;
    unit: string;
    name: string;
    load: string;
    active: string;
    subState: string;
    description: string;
    category: string;
    serverId: string;
    serverName: string;
    serverIp: string;
  }>>([]);
  const [isScanningSystemd, setIsScanningSystemd] = useState(false);
  const [systemdLastScan, setSystemdLastScan] = useState<string | null>(null);
  const [systemdSearchQuery, setSystemdSearchQuery] = useState("");
  const [systemdCategoryFilter, setSystemdCategoryFilter] = useState("all");
  const [systemdServerFilter, setSystemdServerFilter] = useState("all");
  const [systemdPage, setSystemdPage] = useState(1);
  const [systemdCommandCopied, setSystemdCommandCopied] = useState(false);

  const connectedSshServers = useMemo(() => {
    return servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
  }, [servers]);

  const handleScanSystemdServices = async (targetServerId?: string) => {
    setIsScanningSystemd(true);
    try {
      const res = await fetch("/api/services/systemctl/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId: targetServerId })
      });
      const data = await res.json();
      if (data.services && data.services.length > 0) {
        setSystemdServices(data.services);
        setSystemdLastScan(data.lastScanTime || new Date().toISOString());
      }
    } catch (err) {
      console.error("Systemd scan error:", err);
    } finally {
      setIsScanningSystemd(false);
    }
  };

  useEffect(() => {
    if (activeTab === "monitor_service" && systemdServices.length === 0 && !isScanningSystemd) {
      handleScanSystemdServices();
    }
  }, [activeTab]);
  const [crons, setCrons] = useState<CronJob[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [selectedServiceFilterServer, setSelectedServiceFilterServer] = useState<string>("all");
  const [isScanningServices, setIsScanningServices] = useState<boolean>(false);
  const [slaReport, setSlaReport] = useState<SLAData[]>([]);
  const [exclusions, setExclusions] = useState<ExclusionRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Bandwidth Monitor States
  const [bandwidthTab, setBandwidthTab] = useState<"internet" | "local">("internet");
  const [interfaceStats, setInterfaceStats] = useState<InterfaceStat[]>([]);
  const [bandwidthHistory, setBandwidthHistory] = useState<BandwidthTestResult[]>([]);
  const [isRunningInternetTest, setIsRunningInternetTest] = useState(false);
  const [isRunningLocalTest, setIsRunningLocalTest] = useState(false);
  const [selectedLocalSourceIp, setSelectedLocalSourceIp] = useState<string>("192.168.6.91");
  const [selectedLocalTargetIp, setSelectedLocalTargetIp] = useState<string>("192.168.6.56");

  // Downtime History States
  const [downtimeHistories, setDowntimeHistories] = useState<DowntimeHistory[]>([]);
  const [isDowntimeHistoryModalOpen, setIsDowntimeHistoryModalOpen] = useState<boolean>(false);
  const [selectedServerForHistory, setSelectedServerForHistory] = useState<Server | null>(null);
  const [editingDowntimeNoteId, setEditingDowntimeNoteId] = useState<string | null>(null);
  const [editingDowntimeNoteText, setEditingDowntimeNoteText] = useState<string>("");
  const [downtimeSearchQuery, setDowntimeSearchQuery] = useState<string>("");
  const [downtimeStatusFilter, setDowntimeStatusFilter] = useState<string>("all");

  const downtimeCountByServer = useMemo(() => {
    const map = new Map<string, number>();
    const safeList = Array.isArray(downtimeHistories) ? downtimeHistories : [];
    for (const h of safeList) {
      const k1 = h.serverId;
      const k2 = h.ip;
      if (k1) map.set(k1, (map.get(k1) || 0) + 1);
      if (k2 && k2 !== k1) map.set(k2, (map.get(k2) || 0) + 1);
    }
    return map;
  }, [downtimeHistories]);

  const filteredGlobalDowntimeList = useMemo(() => {
    const q = downtimeSearchQuery.trim().toLowerCase();
    const safeList = Array.isArray(downtimeHistories) ? downtimeHistories : [];
    return safeList.filter(dt => {
      if (downtimeStatusFilter !== "all" && dt.status !== downtimeStatusFilter) return false;
      if (!q) return true;
      return (
        (dt.serverName || "").toLowerCase().includes(q) ||
        (dt.ip || "").toLowerCase().includes(q) ||
        (dt.incidentReason || "").toLowerCase().includes(q)
      );
    });
  }, [downtimeHistories, downtimeStatusFilter, downtimeSearchQuery]);

  const filteredServerDowntimeRecords = useMemo(() => {
    if (!selectedServerForHistory) return [];
    const safeList = Array.isArray(downtimeHistories) ? downtimeHistories : [];
    return safeList.filter(d => d.serverId === selectedServerForHistory.id || (selectedServerForHistory.ip && d.ip === selectedServerForHistory.ip));
  }, [downtimeHistories, selectedServerForHistory?.id, selectedServerForHistory?.ip]);

  const totalSelectedServerDowntimeMinutes = useMemo(() => {
    return filteredServerDowntimeRecords.reduce((acc, curr) => acc + (curr.durationMinutes || 0), 0);
  }, [filteredServerDowntimeRecords]);

  const downtimeMetrics = useMemo(() => {
    let ongoing = 0;
    let resolved = 0;
    let totalMinutes = 0;
    const safeList = Array.isArray(downtimeHistories) ? downtimeHistories : [];
    for (const d of safeList) {
      if (d.status === 'ongoing') ongoing++;
      else if (d.status === 'resolved') resolved++;
      totalMinutes += (d.durationMinutes || 0);
    }
    return {
      total: safeList.length,
      ongoing,
      resolved,
      totalMinutes
    };
  }, [downtimeHistories]);

  // Group Form States
  const [groupNameInput, setGroupNameInput] = useState("");
  const [groupDescInput, setGroupDescInput] = useState("");
  const [editingGroup, setEditingGroup] = useState<CustomGroup | null>(null);

  // Location Form States
  const [locations, setLocations] = useState<ServerLocation[]>([]);
  const [locationNameInput, setLocationNameInput] = useState("");
  const [locationDescInput, setLocationDescInput] = useState("");
  const [editingLocation, setEditingLocation] = useState<ServerLocation | null>(null);

  // Operating System Form States
  const [osList, setOsList] = useState<OperatingSystem[]>([]);
  const [osNameInput, setOsNameInput] = useState("");
  const [osDescInput, setOsDescInput] = useState("");
  const [editingOs, setEditingOs] = useState<OperatingSystem | null>(null);

  // Protocol Connection Test States
  const [testStatus, setTestStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [testMessage, setTestMessage] = useState<string>("");
  const [editTestStatus, setEditTestStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [editTestMessage, setEditTestMessage] = useState<string>("");

  // Loading & Action states
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals & Form States
  const [isAddServerOpen, setIsAddServerOpen] = useState<boolean>(false);
  const [isEditServerOpen, setIsEditServerOpen] = useState<boolean>(false);
  const [editingServer, setEditingServer] = useState<Server | null>(null);
  const [isAddCronOpen, setIsAddCronOpen] = useState<boolean>(false);

  // Premium Visual Code Editor States
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editorFilePath, setEditorFilePath] = useState<string>("");
  const [editorContent, setEditorContent] = useState<string>("");
  const [editorLoading, setEditorLoading] = useState<boolean>(false);


  // SFTP / FTP Remote File Manager States
  const [isSftpOpen, setIsSftpOpen] = useState<boolean>(false);
  const [sftpServer, setSftpServer] = useState<Server | null>(null);
  const [sftpPath, setSftpPath] = useState<string>("/");
  const [sftpItems, setSftpItems] = useState<Array<{ name: string; isDirectory: boolean; size: number; permissions?: string; date?: string; path: string }>>([]);
  const [sftpLoading, setSftpLoading] = useState<boolean>(false);

  // SLA Governance Form States
  const [userRole, setUserRole] = useState<"staff" | "manager">("staff");
  const [exGroupName, setExGroupName] = useState<string>("");
  const [exServerId, setExServerId] = useState<string>("");
  const [exMinutes, setExMinutes] = useState<number>(60);
  const [exReason, setExReason] = useState<string>("");
  const [auditStartDate, setAuditStartDate] = useState<string>("");
  const [auditEndDate, setAuditEndDate] = useState<string>("");

  // SLA Chart Drag-to-zoom & Period state
  const [slaChartPeriod, setSlaChartPeriod] = useState<"monthly" | "daily">("monthly");
  const [refAreaLeft, setRefAreaLeft] = useState<string | null>(null);
  const [refAreaRight, setRefAreaRight] = useState<string | null>(null);
  const [zoomLeft, setZoomLeft] = useState<string | null>(null);
  const [zoomRight, setZoomRight] = useState<string | null>(null);

  // User Management Form states
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [userFormName, setUserFormName] = useState("");
  const [userFormUsername, setUserFormUsername] = useState("");
  const [userFormEmail, setUserFormEmail] = useState("");
  const [userFormRole, setUserFormRole] = useState<'super_admin' | 'admin' | 'user' | 'guest'>("user");
  const [userFormJabatan, setUserFormJabatan] = useState<'staf' | 'kasub'>("staf");
  const [userFormPassword, setUserFormPassword] = useState("");
  const [userFormTwoFactorEnforced, setUserFormTwoFactorEnforced] = useState(false);

  // Change Password Modal States
  const [isChangePassOpen, setIsChangePassOpen] = useState<boolean>(false);
  const [changePassCurrent, setChangePassCurrent] = useState<string>("");
  const [changePassNew, setChangePassNew] = useState<string>("");
  const [changePassConfirm, setChangePassConfirm] = useState<string>("");

  // SSH Credentials Form Modal States
  const [isSshModalOpen, setIsSshModalOpen] = useState<boolean>(false);
  const [sshModalServer, setSshModalServer] = useState<Server | null>(null);
  const [formSshUsername, setFormSshUsername] = useState<string>("root");
  const [formSshPassword, setFormSshPassword] = useState<string>("");
  const [formSshPort, setFormSshPort] = useState<number | string>(22);
  const [sshTestStatus, setSshTestStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [sshTestMessage, setSshTestMessage] = useState<string>("");
  const [showCurrentPass, setShowCurrentPass] = useState<boolean>(false);
  const [showNewPass, setShowNewPass] = useState<boolean>(false);
  const [showConfirmPass, setShowConfirmPass] = useState<boolean>(false);

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!changePassNew) {
      triggerNotification("error", "Please enter a new password.");
      return;
    }
    if (changePassNew.length < 4) {
      triggerNotification("error", "New password must be at least 4 characters.");
      return;
    }
    if (changePassNew !== changePassConfirm) {
      triggerNotification("error", "Password confirmation does not match.");
      return;
    }

    setActionLoading(true);
    try {
      await changePassword({
        userId: currentUser.id,
        newPassword: changePassNew
      });
      triggerNotification("success", "Your password has been updated successfully!");
      setIsChangePassOpen(false);
      setChangePassNew("");
      setChangePassConfirm("");
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Edit & Delete Exclusion States (Super Admin)
  const [editingExclusion, setEditingExclusion] = useState<ExclusionRequest | null>(null);
  const [editExMinutes, setEditExMinutes] = useState<number>(0);
  const [editExReason, setEditExReason] = useState<string>("");
  const [editExStatus, setEditExStatus] = useState<'pending' | 'approved' | 'rejected'>("approved");

  const handleOpenEditExclusion = (ex: ExclusionRequest) => {
    setEditingExclusion(ex);
    setEditExMinutes(ex.excludedMinutes || 0);
    setEditExReason(ex.reason || "");
    setEditExStatus(ex.status || "approved");
  };

  const handleUpdateExclusionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExclusion) return;
    setActionLoading(true);
    try {
      const updaterName = currentUser
        ? `${currentUser.name} (${currentUser.role === 'super_admin' ? 'Super Admin' : currentUser.jabatan === 'kasub' ? 'Sub-Division Head' : 'Admin'})`
        : "superadmin (Super Admin)";
      await updateExclusion(editingExclusion.id, {
        excludedMinutes: editExMinutes,
        reason: editExReason,
        status: editExStatus,
        approvedBy: updaterName,
      });
      triggerNotification("success", "SLA exclusion record updated successfully!");
      setEditingExclusion(null);
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteExclusionClick = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this SLA exclusion entry?")) return;
    setActionLoading(true);
    try {
      await deleteExclusion(id);
      triggerNotification("success", "SLA exclusion record deleted successfully.");
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Overview Protocol Sub-Menu Filter state
  const [overviewProtocolFilter, setOverviewProtocolFilter] = useState<"all" | "zabbix" | "snmp" | "ping" | "bermasalah" | "inactive">(() => {
    try {
      const saved = localStorage.getItem("app_overview_protocol_filter");
      const validFilters = ["all", "zabbix", "snmp", "ping", "bermasalah", "inactive"];
      if (saved && validFilters.includes(saved)) {
        return saved as any;
      }
    } catch (e) {}
    return "all";
  });

  useEffect(() => {
    try {
      localStorage.setItem("app_overview_protocol_filter", overviewProtocolFilter);
    } catch (e) {}
  }, [overviewProtocolFilter]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("app_sidebar_collapsed") === "true";
    } catch (_) {
      return false;
    }
  });

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem("app_sidebar_collapsed", String(next));
      } catch (_) {}
      return next;
    });
  };

  const [isOverviewSubMenuOpen, setIsOverviewSubMenuOpen] = useState<boolean>(false);
  const [isNtiUpsSubMenuOpen, setIsNtiUpsSubMenuOpen] = useState<boolean>(false);
  const [isLogsCronSubMenuOpen, setIsLogsCronSubMenuOpen] = useState<boolean>(() => activeTab === "logs" || activeTab === "crons" || activeTab === "list_server" || activeTab === "monitor_service");
  const [isSlaSubMenuOpen, setIsSlaSubMenuOpen] = useState<boolean>(() => activeTab === "sla" || activeTab === "resource_report" || activeTab === "exclusions" || (activeTab === "audit" && currentUser?.role === "super_admin"));
  const [listServerSearchQuery, setListServerSearchQuery] = useState<string>("");
  const [listServerStatusFilter, setListServerStatusFilter] = useState<"all" | "online" | "warning" | "offline">("all");
  const [listServerProtocolFilter, setListServerProtocolFilter] = useState<"all" | "ping" | "snmp" | "zabbix">("all");
  const [listServerSortField, setListServerSortField] = useState<"name" | "group" | "os" | "status">("group");
  const [listServerSortOrder, setListServerSortOrder] = useState<"asc" | "desc">("asc");
  const [nodeProtocolFilter, setNodeProtocolFilter] = useState<"all" | "ping" | "snmp" | "zabbix" | "peringatan" | "bermasalah" | "inactive">("all");
  const [nodeDisplayMode, setNodeDisplayMode] = useState<"cards" | "table">("table");
  const [nodeTableSearchQuery, setNodeTableSearchQuery] = useState<string>("");
  const [nodeGroupFilter, setNodeGroupFilter] = useState<string>("all");
  const [isNodeGroupDropdownOpen, setIsNodeGroupDropdownOpen] = useState<boolean>(false);
  const nodeGroupDropdownRef = useRef<HTMLDivElement>(null);
  const [isNodeProtocolDropdownOpen, setIsNodeProtocolDropdownOpen] = useState<boolean>(false);
  const nodeProtocolDropdownRef = useRef<HTMLDivElement>(null);
  const [isNodeStatusDropdownOpen, setIsNodeStatusDropdownOpen] = useState<boolean>(false);
  const nodeStatusDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (nodeGroupDropdownRef.current && !nodeGroupDropdownRef.current.contains(e.target as Node)) {
        setIsNodeGroupDropdownOpen(false);
      }
      if (nodeProtocolDropdownRef.current && !nodeProtocolDropdownRef.current.contains(e.target as Node)) {
        setIsNodeProtocolDropdownOpen(false);
      }
      if (nodeStatusDropdownRef.current && !nodeStatusDropdownRef.current.contains(e.target as Node)) {
        setIsNodeStatusDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const [selectedGroupManagementFilter, setSelectedGroupManagementFilter] = useState<string>("all");
  const [isGroupManagementDropdownOpen, setIsGroupManagementDropdownOpen] = useState(false);
  const groupManagementDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (groupManagementDropdownRef.current && !groupManagementDropdownRef.current.contains(e.target as Node)) {
        setIsGroupManagementDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const [groupManagementSearchQuery, setGroupManagementSearchQuery] = useState<string>("");
  const [tableSortField, setTableSortField] = useState<"name" | "status" | null>(null);
  const [tableSortDirection, setTableSortDirection] = useState<"asc" | "desc">("asc");

  const newServerNameRef = useRef("");
  const [newServerName, setNewServerName] = useState("");
  const [newServerIp, setNewServerIp] = useState("");
  const [newServerGroup, setNewServerGroup] = useState("Database Cluster");
  const [newServerType, setNewServerType] = useState<MonitoringType>("ping");
  const [zabbixPort, setZabbixPort] = useState(10050);
  const [zabbixVersion, setZabbixVersion] = useState("6.0 LTS");
  const [snmpPort, setSnmpPort] = useState(161);
  const [snmpCommunity, setSnmpCommunity] = useState("public");
  const [snmpVersion, setSnmpVersion] = useState("v2c");
  const [pingPackets, setPingPackets] = useState(4);
  const [newServerCrons, setNewServerCrons] = useState<{ name: string; schedule: string }[]>([]);
  const [newServerOs, setNewServerOs] = useState("");
  const [newServerLocation, setNewServerLocation] = useState("");
  const [newServerHasSsl, setNewServerHasSsl] = useState(false);
  const [newServerSslExpiry, setNewServerSslExpiry] = useState("");

  // Edit Server Form state
  const [editServerName, setEditServerName] = useState("");
  const [editServerIp, setEditServerIp] = useState("");
  const [editServerGroup, setEditServerGroup] = useState("Database Cluster");
  const [editServerType, setEditServerType] = useState<MonitoringType>("ping");
  const [editZabbixPort, setEditZabbixPort] = useState(10050);
  const [editZabbixVersion, setEditZabbixVersion] = useState("6.0 LTS");
  const [editSnmpPort, setEditSnmpPort] = useState(161);
  const [editSnmpCommunity, setEditSnmpCommunity] = useState("public");
  const [editSnmpVersion, setEditSnmpVersion] = useState("v2c");
  const [editPingPackets, setEditPingPackets] = useState(4);
  const [editServerOs, setEditServerOs] = useState("");
  const [editServerLocation, setEditServerLocation] = useState("");
  const [editServerIsInactive, setEditServerIsInactive] = useState<boolean>(false);
  const [newServerIsInactive, setNewServerIsInactive] = useState<boolean>(false);

  const uniqueGroups = useMemo(() => {
    const customGroupNames = (groups || []).map(g => g.name);
    const serverGroupNames = (servers || []).map(s => s.group);
    const defaultGroups = [
      "Database Cluster",
      "Web Gateway",
      "Application Server",
      "Infrastructure",
      "Development",
      "Production",
      "Server-Development-Production",
      "NTI Environmental Sensor",
      "UPS Power Grid"
    ];
    return Array.from(new Set([...customGroupNames, ...serverGroupNames, ...defaultGroups])).filter(Boolean);
  }, [groups, servers]);

  const allOsOptions = useMemo(() => {
    const fromDb = (osList || []).map(os => os.name).filter(Boolean);
    const currentEdit = (editingServer?.operatingSystem ? [editingServer.operatingSystem] : []);
    const combined = Array.from(new Set([...fromDb, ...currentEdit])).filter(Boolean);
    return [
      { label: isId ? "Pilih Sistem Operasi" : "Select Operating System", value: "" },
      ...combined.map(osName => ({ label: osName, value: osName }))
    ];
  }, [osList, editingServer, isId]);

  const allLocationOptions = useMemo(() => {
    const fromDb = (locations || []).map(l => l.name).filter(Boolean);
    const currentEdit = (editingServer?.location ? [editingServer.location] : []);
    const combined = Array.from(new Set([...fromDb, ...currentEdit])).filter(Boolean);
    return [
      { label: isId ? "Pilih Lokasi" : "Select Location", value: "" },
      ...combined.map(locName => ({ label: locName, value: locName }))
    ];
  }, [locations, editingServer, isId]);

  const fallbackCopyText = (text: string) => {
    try {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.top = "-9999px";
      textArea.style.left = "-9999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
    } catch (err) {
      console.error("Fallback copy failed", err);
    }
  };

  const copyTextToClipboard = (text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(() => {
          triggerNotification("success", "SSH setup script copied to clipboard!");
        }).catch(() => {
          fallbackCopyText(text);
          triggerNotification("success", "SSH setup script copied to clipboard!");
        });
      } else {
        fallbackCopyText(text);
        triggerNotification("success", "SSH setup script copied to clipboard!");
      }
    } catch (e) {
      fallbackCopyText(text);
      triggerNotification("success", "SSH setup script copied to clipboard!");
    }
  };



  // Check Duplicate Server Name / IP
  const isNewNameDuplicate = useMemo(() => {
    if (!newServerName || !newServerName.trim()) return false;
    const nameLower = newServerName.trim().toLowerCase();
    return servers.some(s => (s.name || "").trim().toLowerCase() === nameLower);
  }, [newServerName, servers]);

  const isNewIpDuplicate = useMemo(() => {
    if (!newServerIp || !newServerIp.trim()) return false;
    const ipClean = newServerIp.trim().split(":")[0].toLowerCase();
    return servers.some(s => {
      const serverIpClean = (s.ip || "").trim().split(":")[0].toLowerCase();
      return serverIpClean === ipClean;
    });
  }, [newServerIp, servers]);

  const isEditNameDuplicate = useMemo(() => {
    if (!editServerName || !editServerName.trim() || !editingServer) return false;
    const nameLower = editServerName.trim().toLowerCase();
    return servers.some(s => s.id !== editingServer.id && (s.name || "").trim().toLowerCase() === nameLower);
  }, [editServerName, editingServer, servers]);

  const isEditIpDuplicate = useMemo(() => {
    if (!editServerIp || !editServerIp.trim() || !editingServer) return false;
    const ipClean = editServerIp.trim().split(":")[0].toLowerCase();
    return servers.some(s => {
      if (s.id === editingServer.id) return false;
      const serverIpClean = (s.ip || "").trim().split(":")[0].toLowerCase();
      return serverIpClean === ipClean;
    });
  }, [editServerIp, editingServer, servers]);

  // Custom Groups inputs state
  const [customNewGroupName, setCustomNewGroupName] = useState("");
  const [customEditGroupName, setCustomEditGroupName] = useState("");

  // Remote RDP states & credentials
  const [isRdpOpen, setIsRdpOpen] = useState<boolean>(false);
  const [isRdpCredModalOpen, setIsRdpCredModalOpen] = useState<boolean>(false);
  const [rdpServer, setRdpServer] = useState<Server | null>(null);
  const [rdpUsername, setRdpUsername] = useState<string>("Administrator");
  const [rdpPassword, setRdpPassword] = useState<string>("");
  const [rdpDomain, setRdpDomain] = useState<string>("");
  const [rdpSaveCreds, setRdpSaveCreds] = useState<boolean>(true);
  const [rdpCredError, setRdpCredError] = useState<string | null>(null);
  const [showRdpPassword, setShowRdpPassword] = useState<boolean>(false);
  const [rdpLoading, setRdpLoading] = useState<boolean>(false);
  const [rdpLoadingText, setRdpLoadingText] = useState<string>("");
  const [rdpActiveApp, setRdpActiveApp] = useState<string | null>(null);
  const [rdpCmdInput, setRdpCmdInput] = useState<string>("");
  const [rdpCmdLogs, setRdpCmdLogs] = useState<string[]>([]);
  const [rdpDbQuery, setRdpDbQuery] = useState<string>("SELECT * FROM system_performance LIMIT 5;");
  const [rdpDbOutput, setRdpDbOutput] = useState<{ message: string; data: any[] | null } | null>(null);
  const [rdpSelectedTable, setRdpSelectedTable] = useState<string>("users");
  const [rdpLogCategory, setRdpLogCategory] = useState<string>("system");
  const [rdpSelectedLogId, setRdpSelectedLogId] = useState<string | null>(null);
  const [rdpStartMenuOpen, setRdpStartMenuOpen] = useState<boolean>(false);
  const [rdpRamCleaned, setRdpRamCleaned] = useState<boolean>(false);
  const [rdpFirewallActive, setRdpFirewallActive] = useState<boolean>(true);
  const [rdpMode, setRdpMode] = useState<"web" | "native">("web");

  // New Cron Form state
  const [newCronServerId, setNewCronServerId] = useState("");
  const [newCronName, setNewCronName] = useState("");
  const [newCronSchedule, setNewCronSchedule] = useState("*/15 * * * *");

  const [expandedServerId, setExpandedServerId] = useState<string | null>(null);

  // Log filter options
  const [logSearchQuery, setLogSearchQuery] = useState("");
  const [logFilterLevel, setLogFilterLevel] = useState<string>("all");
  const [logFilterServer, setLogFilterServer] = useState<string>("all");
  const [selectedCronFilterServer, setSelectedCronFilterServer] = useState<string>("all");
  const [isScanningCrons, setIsScanningCrons] = useState<boolean>(false);
  const [logFilterSource, setLogFilterSource] = useState<string>("all");
  const [logViewMode, setLogViewMode] = useState<"grouped" | "terminal">("grouped");
  const [sshFetchLoading, setSshFetchLoading] = useState<Record<string, boolean>>({});
  const [sshCategoryState, setSshCategoryState] = useState<Record<string, string>>({});

  const handleFetchSshLogs = async (serverId: string, category: string = "all") => {
    setSshFetchLoading(prev => ({ ...prev, [serverId]: true }));
    try {
      const res = await fetch("/api/logs/fetch-ssh-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId, category, lines: 50 })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await loadAllData(true);
        triggerNotification("success", `Fetched ${data.count || data.logs?.length || 0} SSH log entries (${category.toUpperCase()}) successfully!`);
      } else {
        const errMsg = data.error || "Failed to fetch logs over SSH";
        triggerNotification("error", errMsg);
      }
    } catch (err: any) {
      triggerNotification("error", `SSH Log Connection Failed: ${err.message}`);
    } finally {
      setSshFetchLoading(prev => ({ ...prev, [serverId]: false }));
    }
  };

  // Agent installation modal state
  const [showAgentInstallModal, setShowAgentInstallModal] = useState(false);
  const [agentApiKey, setAgentApiKey] = useState("your-secure-api-key-change-in-production");
  const [copied, setCopied] = useState(false);

  // Service Discovery modal state
  const [serviceDiscoveryServer, setServiceDiscoveryServer] = useState<Server | null>(null);
  const [isRescanningServices, setIsRescanningServices] = useState(false);

  const handleOpenServiceDiscovery = (srv: Server) => {
    setServiceDiscoveryServer(srv);
  };

  const handleRescanServices = async (srvId: string) => {
    setIsRescanningServices(true);
    try {
      const res = await fetch(`/api/servers/${srvId}/rescan-services`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setServers(prev => prev.map(s => s.id === srvId ? data.server : s));
        setServiceDiscoveryServer(data.server);
        triggerNotification("success", "Services and active ports re-scanned successfully!");
      } else {
        triggerNotification("error", data.error || "Failed to rescan services");
      }
    } catch (err) {
      triggerNotification("error", "A network error occurred");
    } finally {
      setIsRescanningServices(false);
    }
  };

  // Connection Test States
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // NTI SSH Connection States
  const [ntiSshUser, setNtiSshUser] = useState<string>("root");
  const [ntiSshPass, setNtiSshPass] = useState<string>("");
  const [ntiSshPort, setNtiSshPort] = useState<number>(22);

  // Independent Database Server Dedicated SSH Terminal states
  const [isDbSshModalOpen, setIsDbSshModalOpen] = useState<boolean>(false);
  const [dbSshServer, setDbSshServer] = useState<Server | null>(null);
  const [dbSshInput, setDbSshInput] = useState<string>("");
  const [dbSshLogs, setDbSshLogs] = useState<{ text: string; type: "input" | "output" | "error" | "system" }[]>([]);
  const [dbSshState, setDbSshState] = useState<'username' | 'password' | 'ready'>('username');
  const [dbSshUser, setDbSshUser] = useState<string>("");
  const [dbSshPass, setDbSshPass] = useState<string>("");
  const [dbSshDir, setDbSshDir] = useState<string>("~");

  // Incident Comments state
  const [editingServerCommentId, setEditingServerCommentId] = useState<string | null>(null);
  const [serverCommentText, setServerCommentText] = useState<string>("");

  // Remote SSH Terminal Simulation states
  const [isTerminalOpen, setIsTerminalOpen] = useState<boolean>(false);
  const [terminalServer, setTerminalServer] = useState<Server | null>(null);
  const [terminalInput, setTerminalInput] = useState<string>("");
  const [terminalLogs, setTerminalLogs] = useState<{ text: string; type: "input" | "output" | "error" | "system" }[]>([]);
  const [terminalSshState, setTerminalSshState] = useState<'username' | 'password' | 'ready'>('username');
  const [sshUsername, setSshUsername] = useState<string>("");
  const [sshPassword, setSshPassword] = useState<string>("");
  const [terminalDir, setTerminalDir] = useState<string>("~");

  const terminalContainerRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll terminal to bottom only when new log items are appended (prevents scroll-jumping when typing)
  useEffect(() => {
    if (terminalContainerRef.current && isTerminalOpen) {
      terminalContainerRef.current.scrollTop = terminalContainerRef.current.scrollHeight;
    }
  }, [terminalLogs.length, isTerminalOpen]);

  // SLA Report Filter States (Year, Month, Date range, and Server Group)
  const [selectedSlaYear, setSelectedSlaYear] = useState<string>(() => String(new Date().getFullYear()));
  const [selectedSlaMonth, setSelectedSlaMonth] = useState<string>(() => String(new Date().getMonth() + 1).padStart(2, "0"));
  const [selectedSlaStartDate, setSelectedSlaStartDate] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}-01`;
  });
  const [selectedSlaEndDate, setSelectedSlaEndDate] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [selectedSlaGroups, setSelectedSlaGroups] = useState<string[]>(["all"]);
  const [isGroupDropdownOpen, setIsGroupDropdownOpen] = useState<boolean>(false);

  const [isMonthYearModalOpen, setIsMonthYearModalOpen] = useState<boolean>(false);
  const [tempSlaYear, setTempSlaYear] = useState<string>("2026");
  const [tempSlaMonth, setTempSlaMonth] = useState<string>("07");

  const handleApplyMonthYear = () => {
    setSelectedSlaYear(tempSlaYear);
    setSelectedSlaMonth(tempSlaMonth);
    const year = parseInt(tempSlaYear);
    const monthIndex = parseInt(tempSlaMonth) - 1;
    const now = new Date();
    const isCurrentMonth = (now.getFullYear() === year && now.getMonth() === monthIndex);
    const lastDate = isCurrentMonth ? now.getDate() : new Date(year, monthIndex + 1, 0).getDate();
    const lastDayStr = lastDate < 10 ? `0${lastDate}` : `${lastDate}`;
    setSelectedSlaStartDate(`${tempSlaYear}-${tempSlaMonth}-01`);
    setSelectedSlaEndDate(`${tempSlaYear}-${tempSlaMonth}-${lastDayStr}`);
    setIsMonthYearModalOpen(false);
  };

  // Automatically sync Start and End Dates when Year or Month selection changes
  useEffect(() => {
    if (selectedSlaYear && selectedSlaMonth) {
      const year = parseInt(selectedSlaYear);
      const monthIndex = parseInt(selectedSlaMonth) - 1;
      const firstDay = "01";
      const lastDate = new Date(year, monthIndex + 1, 0).getDate();
      const lastDay = lastDate < 10 ? `0${lastDate}` : `${lastDate}`;
      
      setSelectedSlaStartDate(`${selectedSlaYear}-${selectedSlaMonth}-${firstDay}`);
      
      const now = new Date();
      const isCurrentMonth = (now.getFullYear() === year && now.getMonth() === monthIndex);
      
      if (isCurrentMonth) {
        const todayDay = now.getDate() < 10 ? `0${now.getDate()}` : `${now.getDate()}`;
        setSelectedSlaEndDate(`${selectedSlaYear}-${selectedSlaMonth}-${todayDay}`);
      } else {
        setSelectedSlaEndDate(`${selectedSlaYear}-${selectedSlaMonth}-${lastDay}`);
      }
    }
  }, [selectedSlaYear, selectedSlaMonth]);

  // Synchronize userRole strictly based on currentUser.jabatan ('kasub' vs 'staf')
  useEffect(() => {
    if (currentUser) {
      if (currentUser.jabatan === "kasub") {
        setUserRole("manager");
      } else {
        setUserRole("staff");
      }
      if (currentUser.role !== "super_admin" && (activeTab === "users" || activeTab === "audit")) {
        navigateTab("overview");
      }
    }
  }, [currentUser, activeTab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUsernameInput.trim()) {
      setLoginError("Please enter your username.");
      return;
    }
    if (is2faRequired && (!login2faTokenInput || login2faTokenInput.trim().length !== 6)) {
      setLoginError("Masukkan 6-digit kode OTP dari Google Authenticator.");
      return;
    }

    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const res = await loginUser(
        loginUsernameInput.trim(),
        loginPasswordInput,
        is2faRequired ? login2faTokenInput.trim() : undefined
      );

      if (res.require2fa) {
        setIs2faRequired(true);
        setIsLoggingIn(false);
        return;
      }

      const userObj: AppUser = res.user || (res as any);
      setCurrentUser(userObj);
      sessionStorage.setItem("serverguard_user", JSON.stringify(userObj));
      sessionStorage.setItem("serverguard_last_active", String(Date.now()));
      if (res.token) {
        sessionStorage.setItem("serverguard_token", res.token);
      }
      localStorage.removeItem("serverguard_user");
      localStorage.removeItem("serverguard_token");

      if (res.require2faSetup) {
        setIs2faMandatory(true);
        setIs2faModalOpen(true);
        triggerNotification("success", "Akun Anda diwajibkan mengaktifkan 2FA. Silakan scan QR code dan masukkan OTP untuk melanjutkan.");
      } else {
        triggerNotification("success", `Welcome back, ${userObj.name}!`);
      }

      // Sync Language upon successful login
      const currentSettings = systemSettingsRef.current || systemSettings;
      const configuredLang = (res.language || currentSettings?.general?.language || "id") as Language;
      if (configuredLang === "id" || configuredLang === "en") {
        setCurrentLanguage(configuredLang);
        try {
          localStorage.setItem("app_language", configuredLang);
          document.documentElement.setAttribute("lang", configuredLang);
          window.dispatchEvent(new CustomEvent("app_language_change", { detail: configuredLang }));
        } catch (_) {}
      }

      // Direct user to Default Landing Tab upon successful login
      const landingTab = (res.defaultLandingTab || currentSettings?.general?.defaultLandingTab || "overview") as any;
      const validTabs = ["overview", "servers", "nti", "ups", "logs", "crons", "downtime_history", "sla", "exclusions", "audit", "security_audit", "synthetic_http", "users", "groups", "bandwidth", "list_server", "monitor_service", "services", "db_queries", "guest_mode", "settings"];
      if (validTabs.includes(landingTab)) {
        setActiveTab(landingTab);
        try {
          localStorage.setItem("app_active_tab", landingTab);
          sessionStorage.setItem("app_tab_navigated", "true");
        } catch (_) {}
      }

      // Reset inputs
      setLoginUsernameInput("");
      setLoginPasswordInput("");
      setIs2faRequired(false);
      setLogin2faTokenInput("");
    } catch (err: any) {
      setLoginError(err.message || "Failed to sign in.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    if (currentUser) {
      triggerNotification("success", `Signed out, goodbye ${currentUser.name}.`);
    }
    setCurrentUser(null);
    sessionStorage.removeItem("serverguard_user");
    sessionStorage.removeItem("serverguard_token");
    sessionStorage.removeItem("serverguard_last_active");
    sessionStorage.removeItem("app_tab_navigated");
    localStorage.removeItem("serverguard_user");
    localStorage.removeItem("serverguard_token");
    try {
      localStorage.removeItem("app_active_tab");
    } catch (_) {}
    const currentSettings = systemSettingsRef.current || systemSettings;
    const landingTab = (currentSettings?.general?.defaultLandingTab || "overview") as any;
    setActiveTab(landingTab);
  };

  const handleGuestLogin = () => {
    const guestUser: AppUser = {
      id: "guest-user",
      name: "Public Guest",
      username: "guest",
      email: "guest@public.monitoring",
      role: "guest",
      jabatan: "staf",
      createdAt: new Date().toISOString()
    };
    setCurrentUser(guestUser);
    sessionStorage.setItem("serverguard_user", JSON.stringify(guestUser));
    sessionStorage.setItem("serverguard_last_active", String(Date.now()));
    triggerNotification("success", "Switched to Public Guest Mode. Condensed view for general observation.");
  };

  // Fetch initial data
  const loadAllData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [serversData, logsData, cronsData, servicesData, slaData, exclusionsData, auditLogsData, usersData, groupsData, osData, locationsData, downtimeData] = await Promise.all([
        getServers(),
        getLogs(),
        getCrons(),
        getServices(),
        getSLAReport(),
        getExclusions(),
        getAuditLogs(),
        getUsers(),
        getGroups(),
        getOSList(),
        getLocations(),
        getDowntimeHistory()
      ]);
      // Check server status transitions cleanly using prevServerStatusMapRef
      if (!isInitialServerLoadRef.current && prevServerStatusMapRef.current.size > 0) {
        const newToasts: ToastNotification[] = [];
        const newEvents: SystemNotification[] = [];
        const isId = currentLanguage === "id";

        serversData.forEach((newSrv) => {
          const oldStatus = prevServerStatusMapRef.current.get(newSrv.id);
          if (oldStatus && oldStatus !== newSrv.status) {
            // Check if status changed from 'online' to 'offline' or 'warning'
            if (oldStatus === "online" && (newSrv.status === "offline" || newSrv.status === "warning")) {
              if (newSrv.status === "offline") {
                playNotifChime("error");
              } else if (newSrv.status === "warning") {
                playNotifChime("warning");
              }
              const toastId = "toast-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5);
              newToasts.push({
                id: toastId,
                serverId: newSrv.id,
                serverName: newSrv.name,
                oldStatus: oldStatus,
                newStatus: newSrv.status,
                timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
              });

              newEvents.push({
                id: "evt-" + Date.now() + "-" + newSrv.id + "-" + newSrv.status,
                type: newSrv.status === "offline" ? "error" : "warning",
                category: "server",
                title: isId 
                  ? `Peringatan Server ${newSrv.status === "offline" ? "OFFLINE / DOWN" : "STATUS BERMASALAH"}` 
                  : `Server Alert ${newSrv.status === "offline" ? "OFFLINE / DOWN" : "DEGRADED STATE"}`,
                message: isId
                  ? `Status server ${newSrv.name} (${newSrv.ip}) berubah dari ${oldStatus} menjadi ${newSrv.status.toUpperCase()}. Latensi: ${newSrv.latency ?? 0}ms.`
                  : `Server ${newSrv.name} (${newSrv.ip}) status changed from ${oldStatus} to ${newSrv.status.toUpperCase()}. Latency: ${newSrv.latency ?? 0}ms.`,
                timestamp: new Date().toISOString(),
                read: false,
              });
            } else if ((oldStatus === "offline" || oldStatus === "warning") && newSrv.status === "online") {
              // Node has recovered and returned ONLINE!
              playNotifChime("success");
              const toastId = "toast-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5);
              newToasts.push({
                id: toastId,
                serverId: newSrv.id,
                serverName: newSrv.name,
                oldStatus: oldStatus,
                newStatus: "online",
                timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
              });

              newEvents.push({
                id: "evt-" + Date.now() + "-" + newSrv.id + "-online",
                type: "success",
                category: "server",
                title: isId ? "Pemulihan Node (ONLINE)" : "Node Recovery (ONLINE)",
                message: isId
                  ? `Server ${newSrv.name} (${newSrv.ip}) telah PULIH dan kembali ONLINE dari status sebelumnya (${oldStatus}).`
                  : `Server ${newSrv.name} (${newSrv.ip}) has RECOVERED back ONLINE from previous status (${oldStatus}).`,
                timestamp: new Date().toISOString(),
                read: false,
              });
            }
          }
        });

        if (newEvents.length > 0) {
          setEventNotifications((prev) => [...newEvents, ...prev].slice(0, 50));
        }

        if (newToasts.length > 0) {
          const toastIds = newToasts.map((t) => t.id);
          setToasts((prev) => [...prev, ...newToasts]);
          setTimeout(() => {
            setToasts((prev) => prev.filter((item) => !toastIds.includes(item.id)));
          }, 8000);
        }
      }

      // Update baseline map
      const updatedStatusMap = new Map<string, string>();
      serversData.forEach((s) => {
        updatedStatusMap.set(s.id, s.status);
      });
      prevServerStatusMapRef.current = updatedStatusMap;
      isInitialServerLoadRef.current = false;

      setServers(serversData);
      setLogs((prevLogs) => {
        const mergedMap = new Map<string, ServerLog>();
        logsData.forEach(l => {
          const key = `${l.message}-${l.timestamp || l.displayTimestamp}`;
          mergedMap.set(key, l);
        });
        prevLogs.forEach(l => {
          const key = `${l.message}-${l.timestamp || l.displayTimestamp}`;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, l);
          }
        });
        const parseLogTime = (logItem: ServerLog) => {
          const t = new Date(logItem.timestamp || logItem.displayTimestamp || "").getTime();
          return isNaN(t) ? 0 : t;
        };
        return Array.from(mergedMap.values())
          .sort((a, b) => parseLogTime(b) - parseLogTime(a))
          ;
        const byServer = new Map<string, ServerLog[]>();
        const unmapped: ServerLog[] = [];
        for (const l of Array.from(mergedMap.values())) {
          const k = l.serverId || l.ipAddress || l.serverName || "general";
          if (k === "general") unmapped.push(l);
          else {
            let arr = byServer.get(k);
            if (!arr) { arr = []; byServer.set(k, arr); }
            arr.push(l);
          }
        }
        const res: ServerLog[] = [];
        for (const [, list] of byServer) {
          res.push(...list.slice(0, 1000));
        }
        res.push(...unmapped.slice(0, 500));
        return res.sort((a, b) => parseLogTime(b) - parseLogTime(a));
      });
      setCrons(cronsData);
      setServices(servicesData || []);
      setSlaReport(slaData);
      setExclusions(exclusionsData);
      setAuditLogs(auditLogsData);
      setUsers(usersData);
      setGroups(groupsData);
      setOsList(osData || []);
      setLocations(locationsData || []);
      setDowntimeHistories(downtimeData || []);

      // Default first server for cron creation
      if (serversData.length > 0 && !newCronServerId) {
        setNewCronServerId(serversData[0].id);
      }
    } catch (err: any) {
      setErrorMsg("Gagal memuat data dari monitor server: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateStatusChange = async (serverId: string, status: ServerStatus) => {
    try {
      await updateServerStatus(serverId, status);
      await loadAllData(true);
    } catch (err: any) {
      setErrorMsg("Gagal melakukan simulasi perubahan status: " + err.message);
      setTimeout(() => setErrorMsg(null), 5000);
    }
  };

  const handleDownloadPdf = async () => {
    const reportElement = document.getElementById("sla-report-document");
    if (!reportElement) {
      window.print();
      return;
    }

    setIsGeneratingPdf(true);
    try {
      const canvas = await html2canvas(reportElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: "#ffffff",
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          const el = clonedDoc.getElementById("sla-report-document");
          if (el) {
            el.style.margin = "0";
            el.style.boxShadow = "none";
          }
        }
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = imgWidth / (imgHeight || 1);
      
      const printWidth = pdfWidth - 20; // 10mm margin
      const printHeight = printWidth / ratio;

      let heightLeft = printHeight;
      let position = 10; // 10mm margin
      
      pdf.addImage(imgData, "JPEG", 10, position, printWidth, printHeight);
      heightLeft -= (pdfHeight - 20);

      while (heightLeft > 0) {
        position = heightLeft - printHeight + 10;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 10, position, printWidth, printHeight);
        heightLeft -= (pdfHeight - 20);
      }

      const groupLabel = selectedSlaGroups.includes("all") ? "Semua_Grup" : selectedSlaGroups.join("_").replace(/\s+/g, "");
      const fileName = `Laporan_SLA_Server_${selectedSlaYear}_${selectedSlaMonth}_${groupLabel}.pdf`;
      pdf.save(fileName);
    } catch (error: any) {
      console.warn("Direct PDF render fallback to native print dialog:", error);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintSlaReport = () => {
    const originalTitle = document.title;
    const startDateObj = new Date(selectedSlaStartDate);
    const monthName = !isNaN(startDateObj.getTime())
      ? startDateObj.toLocaleDateString("en-US", { month: "long" })
      : "July";
    const yearName = !isNaN(startDateObj.getTime())
      ? startDateObj.getFullYear()
      : selectedSlaYear || "2026";
    const groupSuffix = selectedSlaGroups.includes("all") || selectedSlaGroups.length === 0
      ? ""
      : ` - ${selectedSlaGroups.join(" ")}`;

    document.title = `Server SLA Report ${monthName} ${yearName}${groupSuffix}`;
    window.print();

    setTimeout(() => {
      document.title = originalTitle;
    }, 1500);
  };

  // Sync document.title before browser print preview triggers (Ctrl+P or Print button)
  useEffect(() => {
    const handleBeforePrint = () => {
      if (activeTab === "sla") {
        const startDateObj = new Date(selectedSlaStartDate);
        const monthName = !isNaN(startDateObj.getTime())
          ? startDateObj.toLocaleDateString("en-US", { month: "long" })
          : "July";
        const yearName = !isNaN(startDateObj.getTime())
          ? startDateObj.getFullYear()
          : selectedSlaYear || "2026";
        const groupSuffix = selectedSlaGroups.includes("all") || selectedSlaGroups.length === 0
          ? ""
          : ` - ${selectedSlaGroups.join(" ")}`;
          
        document.title = `Server SLA Report ${monthName} ${yearName}${groupSuffix}`;
      } else if (activeTab === "resource_report") {
        document.title = `Laporan_Resource_Monitoring_${new Date().toISOString().split("T")[0]}`;
      }
    };

    const handleAfterPrint = () => {
      document.title = "Server Monitoring & DB Sync";
    };

    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [activeTab, selectedSlaStartDate, selectedSlaYear, selectedSlaGroups]);

  useEffect(() => {
    loadAllData();
    // Poll data silently every 5 seconds for smooth live updates
    const timer = setInterval(() => {
      loadAllData(true);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Real-time SSE System Log Stream Listener
  useEffect(() => {
    let eventSource: EventSource | null = null;

    const connectSse = () => {
      try {
        eventSource = new EventSource("/api/logs/stream");

        eventSource.onmessage = (event) => {
          console.log("LOG SSE RECEIVED:", event.data);
          if (!event.data) return;
          try {
            const rawLog = JSON.parse(event.data);
            if (!rawLog || !rawLog.message) return;

            const mapLevel = (lvl: string): 'info' | 'warning' | 'error' => {
              const lower = (lvl || '').toLowerCase();
              if (lower === 'error' || lower === 'critical') return 'error';
              if (lower === 'warn' || lower === 'warning') return 'warning';
              return 'info';
            };

            const cleanIp = rawLog.ip_address || "127.0.0.1";
            const targetSrv = serversRef.current.find(s => String(s.id) === String(rawLog.server_id) || (s.ip && s.ip.startsWith(cleanIp)));

            const newLogItem: ServerLog = {
              id: `stream-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              serverId: rawLog.server_id || targetSrv?.id || "",
              serverName: rawLog.server_name || targetSrv?.name || "System Host",
              ipAddress: cleanIp,
              timestamp: rawLog.raw_iso || new Date().toISOString(),
              displayTimestamp: rawLog.timestamp,
              level: mapLevel(rawLog.level),
              rawLevel: rawLog.level || "INFO",
              message: rawLog.message,
              logSource: rawLog.protocol || "SSH JOURNAL REMOTE",
              service: "journald",
              server_name: rawLog.server_name,
              ip_address: cleanIp,
              protocol: rawLog.protocol
            };

            setLogs((prevLogs) => {
              const filtered = prevLogs.filter(l => !(l.message === newLogItem.message && l.timestamp === newLogItem.timestamp));
              const combined = [newLogItem, ...filtered];
            const byServer = new Map<string, ServerLog[]>();
            const unmapped: ServerLog[] = [];
            for (const l of combined) {
              const k = l.serverId || l.ipAddress || l.serverName || "general";
              if (k === "general") unmapped.push(l);
              else {
                let arr = byServer.get(k);
                if (!arr) { arr = []; byServer.set(k, arr); }
                arr.push(l);
              }
            }
            const res: ServerLog[] = [];
            for (const [, list] of byServer) {
              res.push(...list.slice(0, 1000));
            }
            res.push(...unmapped.slice(0, 500));
            const parseT = (item: ServerLog) => {
              const t = new Date(item.timestamp || item.displayTimestamp || "").getTime();
              return isNaN(t) ? 0 : t;
            };
            return res.sort((a, b) => parseT(b) - parseT(a));
            });
          } catch (err) {
            console.error("SSE Payload Parse Error:", err);
          }
        };

        eventSource.onerror = (err) => {
          console.error("SSE Connection Error:", err);
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          setTimeout(connectSse, 5000);
        };
      } catch (err) {
        console.error("SSE Setup Error:", err);
      }
    };

    connectSse();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, []);

  // Bandwidth Data Polling & Speedtest Handlers
  useEffect(() => {
    if (activeTab === "bandwidth") {
      const fetchBandwidthData = async () => {
        try {
          const ifaces = await getBandwidthInterfaces();
          setInterfaceStats(ifaces.interfaces || []);
          const history = await getBandwidthHistory();
          setBandwidthHistory(history || []);
        } catch (e) {}
      };
      fetchBandwidthData();
      const interval = setInterval(fetchBandwidthData, 3000);
      return () => clearInterval(interval);
    }
  }, [activeTab]);

  const handleRunInternetSpeedtest = async () => {
    setIsRunningInternetTest(true);
    try {
      const res = await runInternetSpeedtest();
      setBandwidthHistory(prev => [res.result, ...prev]);
      triggerNotification("success", "Internet WAN bandwidth speedtest completed successfully.");
    } catch (e: any) {
      triggerNotification("error", e.message || "Failed to run internet speedtest.");
    } finally {
      setIsRunningInternetTest(false);
    }
  };

  const handleRunLocalSpeedtest = async () => {
    if (!selectedLocalTargetIp) return;
    setIsRunningLocalTest(true);

    const sourceSrv = servers.find(s => s.ip.includes(selectedLocalSourceIp) || s.ip === selectedLocalSourceIp);
    const sourceName = sourceSrv ? sourceSrv.name : (selectedLocalSourceIp === "192.168.6.91" ? "Monitoring Host (192.168.6.91)" : selectedLocalSourceIp);

    const targetSrv = servers.find(s => s.ip.includes(selectedLocalTargetIp) || s.ip === selectedLocalTargetIp);
    const targetName = targetSrv ? targetSrv.name : selectedLocalTargetIp;

    try {
      const res = await runLocalSpeedtest(selectedLocalSourceIp, sourceName, selectedLocalTargetIp, targetName, targetSrv?.id);
      setBandwidthHistory(prev => [res.result, ...prev]);
      triggerNotification("success", `LAN throughput test: ${sourceName} ➔ ${targetName} completed successfully.`);
    } catch (e: any) {
      triggerNotification("error", e.message || "Failed to run local LAN speedtest.");
    } finally {
      setIsRunningLocalTest(false);
    }
  };



  // Show status notification helper
  const triggerNotification = (type: "success" | "error", message: string) => {
    if (type === "success") {
      setSuccessMsg(message);
      setTimeout(() => setSuccessMsg(null), 5000);
    } else {
      setErrorMsg(message);
      setTimeout(() => setErrorMsg(null), 5000);
    }
  };

  // Real System Notification Center State & Persistence
  const [eventNotifications, setEventNotifications] = useState<SystemNotification[]>(() => {
    try {
      const saved = localStorage.getItem("app_event_notifications_v2");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("app_read_notif_ids");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [clearedNotifIds, setClearedNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("app_cleared_notif_ids");
      if (saved && saved.includes("srv-alert-")) {
        // Clear legacy poisoned static IDs
        localStorage.removeItem("app_cleared_notif_ids");
        return [];
      }
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'server' | 'sla' | 'sync' | 'system'>('all');
  const notifRef = useRef<HTMLDivElement>(null);

  // Save eventNotifications to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("app_event_notifications_v2", JSON.stringify(eventNotifications));
    } catch (e) {}
  }, [eventNotifications]);

  // Save readNotifIds to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("app_read_notif_ids", JSON.stringify(readNotifIds));
    } catch (e) {}
  }, [readNotifIds]);

  // Save clearedNotifIds to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("app_cleared_notif_ids", JSON.stringify(clearedNotifIds));
    } catch (e) {}
  }, [clearedNotifIds]);

  // Derived real-time notifications from live events, active server health, and SLA governance
  const notifications: SystemNotification[] = useMemo(() => {
    const list: SystemNotification[] = [...eventNotifications];
    const isId = currentLanguage === "id";

    // 1. Live Server Health Alerts (offline / warning / service issue / high temperature)
    servers.forEach((s) => {
      const hasIssue = checkServerOrServiceIssue(s);
      if (s.status === "offline" || s.status === "warning" || hasIssue) {
        const id = `srv-alert-${s.id}-${s.status}`;
        if (!list.some(item => item.id === id)) {
          list.push({
            id,
            type: s.status === "offline" ? "error" : "warning",
            category: "server",
            title: isId 
              ? `Peringatan Server ${s.status === "offline" ? "OFFLINE / DOWN" : "STATUS BERMASALAH"}` 
              : `Server Alert ${s.status === "offline" ? "OFFLINE / DOWN" : "DEGRADED STATE"}`,
            message: isId
              ? `Server ${s.name} (${s.ip}) terdeteksi ${s.status === "offline" ? "OFFLINE" : "BERMASALAH / KENDALA SERVICE"}. Latensi: ${s.latency ?? 0}ms. Grup: ${s.group}`
              : `Server ${s.name} (${s.ip}) detected as ${s.status === "offline" ? "OFFLINE" : "EXPERIENCING SERVICE ISSUES"}. Latency: ${s.latency ?? 0}ms. Group: ${s.group}`,
            timestamp: s.lastChecked || new Date().toISOString(),
            read: readNotifIds.includes(id),
          });
        }
      }
      if (s.temperature && s.temperature > 32) {
        const id = `srv-temp-alert-${s.id}`;
        if (!list.some(item => item.id === id)) {
          list.push({
            id,
            type: "warning",
            category: "server",
            title: isId ? "Peringatan Suhu Ruang Server Tinggi" : "High Server Room Temperature Alert",
            message: isId
              ? `Sensor NTI pada ${s.name} (${s.ip}) mendeteksi suhu ${s.temperature}°C (di atas ambang batas 32°C).`
              : `NTI sensor on ${s.name} (${s.ip}) detected temperature ${s.temperature}°C (exceeding 32°C threshold).`,
            timestamp: s.lastChecked || new Date().toISOString(),
            read: readNotifIds.includes(id),
          });
        }
      }
    });

    // 2. SLA Exclusion Governance Events (Pending, Approved, Rejected)
    exclusions.forEach((ex) => {
      const id = `ex-notif-${ex.id}-${ex.status}`;
      if (!list.some(item => item.id === id)) {
        const targetDisplay = ex.groupName ? (ex.groupName === "all" ? (isId ? "Semua Grup Server" : "All Server Groups") : (isId ? `Grup ${ex.groupName}` : `Group ${ex.groupName}`)) : (ex.serverName || "Server");
        const minutesDisplay = ex.excludedMinutes ? (isId ? `${ex.excludedMinutes} Menit` : `${ex.excludedMinutes} Minutes`) : `${ex.requestedSla}%`;

        if (ex.status === "pending") {
          list.push({
            id,
            type: "info",
            category: "sla",
            title: isId ? "Pengajuan Eksklusi SLA (PENDING)" : "SLA Exclusion Request (PENDING)",
            message: isId
              ? `${ex.requestedBy || "Staff IT"} mengajukan eksklusi ${minutesDisplay} untuk ${targetDisplay}. Alasan: "${ex.reason}"`
              : `${ex.requestedBy || "IT Staff"} requested ${minutesDisplay} exclusion for ${targetDisplay}. Reason: "${ex.reason}"`,
            timestamp: ex.createdAt || new Date().toISOString(),
            read: readNotifIds.includes(id),
          });
        } else {
          const statusLabel = ex.status === "approved" ? (isId ? "DISETUJUI" : "APPROVED") : (isId ? "DITOLAK" : "REJECTED");
          list.push({
            id,
            type: ex.status === "approved" ? "success" : "error",
            category: "sla",
            title: isId ? `Eksklusi SLA ${statusLabel}` : `SLA Exclusion ${statusLabel}`,
            message: isId
              ? `Usulan eksklusi ${minutesDisplay} untuk ${targetDisplay} telah ${statusLabel} oleh ${ex.approvedBy || "Manajer IT"}.`
              : `Exclusion proposal of ${minutesDisplay} for ${targetDisplay} was ${statusLabel} by ${ex.approvedBy || "IT Manager"}.`,
            timestamp: ex.decidedAt || ex.createdAt || new Date().toISOString(),
            read: readNotifIds.includes(id),
          });
        }
      }
    });

    // 3. Downtime History Events
    downtimeHistories.forEach((dt) => {
      const id = `dt-notif-${dt.id}-${dt.status}`;
      if (!list.some(item => item.id === id)) {
        if (dt.status === "ongoing") {
          list.push({
            id,
            type: "error",
            category: "server",
            title: isId ? "Insiden Server Down (SEDANG BERJALAN)" : "Server Down Incident (ONGOING)",
            message: isId
              ? `Server ${dt.serverName} (${dt.ip}) sedang DOWN. Mulai: ${formatDateTimeWIB(dt.startTime)}`
              : `Server ${dt.serverName} (${dt.ip}) is currently DOWN. Started: ${formatDateTimeWIB(dt.startTime)}`,
            timestamp: dt.startTime || new Date().toISOString(),
            read: readNotifIds.includes(id),
          });
        } else if (dt.status === "resolved") {
          list.push({
            id,
            type: "success",
            category: "server",
            title: isId ? "Pemulihan Node (ONLINE)" : "Node Recovery (ONLINE)",
            message: isId
              ? `Server ${dt.serverName} (${dt.ip}) telah PULIH dan kembali ONLINE. Durasi: ${dt.durationMinutes ? `${dt.durationMinutes} menit` : '-'}`
              : `Server ${dt.serverName} (${dt.ip}) has RECOVERED and returned ONLINE. Duration: ${dt.durationMinutes ? `${dt.durationMinutes} mins` : '-'}`,
            timestamp: dt.endTime || dt.startTime || new Date().toISOString(),
            read: readNotifIds.includes(id),
          });
        }
      }
    });

    // Sort by timestamp descending and filter out cleared notifications
    return list
      .filter(n => !clearedNotifIds.includes(n.id))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [eventNotifications, servers, exclusions, downtimeHistories, readNotifIds, clearedNotifIds, currentLanguage]);

  // Play subtle Web Audio chime / siren for notifications (respects enableSoundAlert and enableNotificationSound setting)
  const playNotifChime = useCallback((type: 'success' | 'error' | 'warning' | 'info') => {
    try {
      const currentSettings = systemSettingsRef.current || systemSettings;

      if (type === 'error') {
        if (currentSettings?.general?.enableSoundAlert === false) return;
        // Play the user-selected incident sound effect preset
        const soundType = currentSettings?.general?.alertSoundType || 'siren';
        playIncidentAudio(soundType);
        return;
      }

      if (currentSettings?.general?.enableNotificationSound === false) return;
      // Play user-selected notification chime tone
      const notifTone = currentSettings?.general?.notificationSoundType || 'soft_chime';
      playNotificationChime(notifTone);
    } catch (e) {
      console.warn("Could not play audio notification:", e);
    }
  }, [systemSettings]);

  // Sync document title and favicon with system settings
  useEffect(() => {
    if (systemSettings?.general?.systemName) {
      document.title = systemSettings.general.systemName;
    }
    setAppFavicon(systemSettings?.general?.logoUrl);
  }, [systemSettings?.general?.systemName, systemSettings?.general?.logoUrl]);

  const addSystemNotification = useCallback((
    type: 'info' | 'warning' | 'error' | 'success',
    category: 'server' | 'sla' | 'sync' | 'system' | 'user',
    title: string,
    message: string
  ) => {
    const id = "sys-notif-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5);
    const newNotif: SystemNotification = {
      id,
      type,
      category,
      title,
      message,
      timestamp: new Date().toISOString(),
      read: false,
    };
    setEventNotifications(prev => [newNotif, ...prev].slice(0, 50));
    // For system settings saves, the SystemSettingsTab plays the selected sound directly.
    if (category === 'system' && type === 'success') return;
    playNotifChime(type);
  }, [playNotifChime]);

  // Click outside to close notification popover
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 1. Server management actions
  const handleAddServer = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNtiMode = activeTab === "nti";
    const isUpsMode = activeTab === "ups";

    if (!newServerName.trim() || !newServerIp.trim() || (!isNtiMode && !isUpsMode && !newServerGroup)) {
      triggerNotification("error", "All primary fields (Server Name, IP/Host, and Group) are required.");
      return;
    }

    if (isNewNameDuplicate) {
      triggerNotification("error", `Save Failed: Server name '${newServerName.trim()}' is already registered.`);
      return;
    }

    if (isNewIpDuplicate) {
      triggerNotification("error", `Save Failed: IP address / Domain '${newServerIp.trim()}' is already registered.`);
      return;
    }

    if (!testResult || !testResult.success) {
      triggerNotification("error", isId ? "Harap lakukan uji koneksi (Test Connection) dan pastikan berhasil sebelum menyimpan node." : "Please test the connection and ensure it succeeds before saving the node.");
      return;
    }

    setActionLoading(true);
    try {
      const details: any = {};
      const resolvedType = isNtiMode ? "nti" : isUpsMode ? "ups" : newServerType;

      if (isNtiMode || isUpsMode) {
        details.sshUser = ntiSshUser;
        details.sshPass = ntiSshPass;
        details.sshPort = ntiSshPort;
      } else if (resolvedType === "snmp") {
        details.snmpCommunity = snmpCommunity || "public";
        details.snmpVersion = snmpVersion || "v2c";
        details.snmpPort = Number(snmpPort) || 161;
      } else if (resolvedType === "zabbix" || resolvedType === "zabbix_agent") {
        details.zabbixPort = zabbixPort;
        details.zabbixVersion = zabbixVersion;
      } else if (resolvedType === "ping") {
        details.pingPackets = pingPackets;
      }

      const resolvedGroup = isNtiMode
        ? "NTI Environmental Sensor"
        : isUpsMode
        ? (newServerGroup || "UPS Power Grid")
        : (newServerGroup || (groups.length > 0 ? groups[0].name : "Database"));
      const resolvedOs = isNtiMode
        ? "NTI Enviromux E-16D"
        : isUpsMode
        ? (newServerOs || "UPS Power System")
        : newServerOs;

      const createdServer = await addServer({
        name: newServerName.trim(),
        ip: newServerIp.trim(),
        group: resolvedGroup,
        monitoringType: resolvedType,
        details,
        crons: [],
        operatingSystem: resolvedOs,
        location: newServerLocation.trim() || undefined,
        hasSsl: newServerHasSsl,
        sslExpiryDate: newServerSslExpiry || undefined,
        isInactive: newServerIsInactive
      });

      if (createdServer && createdServer.id) {
        setServers((prev) => {
          const filtered = prev.filter(s => s.id !== createdServer.id);
          return [createdServer, ...filtered];
        });
      }

      triggerNotification(
        "success",
        isUpsMode
          ? `UPS Unit '${newServerName.trim()}' added to UPS Power Monitor successfully.`
          : isNtiMode
          ? `NTI Device '${newServerName.trim()}' added to NTI Monitor successfully.`
          : `Server '${newServerName.trim()}' added to monitoring successfully.`
      );
      setIsAddServerOpen(false);
      // Reset
      setNewServerName("");
      setNewServerIp("");
      setNewServerCrons([]);
      setNewServerOs("");
      setNewServerLocation("");
      setNewServerHasSsl(false);
      setNewServerSslExpiry("");
      setTestResult(null);

      // Switch to matching protocol filter so the new server is immediately visible
      const targetProtocol = resolvedType === "zabbix" || resolvedType === "zabbix_agent" ? "zabbix" : resolvedType === "snmp" ? "snmp" : "ping";
      setNodeProtocolFilter(targetProtocol);
      setNodeGroupFilter("all");
      setListServerStatusFilter("all");
      setListServerSearchQuery("");
      try {
        await loadAllData(true);
      } catch (loadErr) {
        console.warn("Background data reload non-critical error:", loadErr);
      }
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to save server node.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExclusionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exServerId) {
      triggerNotification("error", "Please select a registered server node first.");
      return;
    }
    if (exMinutes <= 0) {
      triggerNotification("error", "Exclusion duration in minutes must be greater than 0.");
      return;
    }
    if (!exReason.trim()) {
      triggerNotification("error", "Please provide a reason / justification for the exclusion request.");
      return;
    }

    const selectedServer = exServerId === "all" ? null : servers.find(s => s.id === exServerId);

    setActionLoading(true);
    try {
      await submitExclusion({
        groupName: exServerId === "all" ? "all" : (selectedServer?.group || "all"),
        serverId: exServerId === "all" ? undefined : exServerId,
        excludedMinutes: Number(exMinutes),
        reason: exReason,
        requestedBy: currentUser?.name || "Staff IT Operations"
      });
      triggerNotification("success", "SLA exclusion request submitted successfully with PENDING status.");
      setExGroupName("");
      setExServerId("");
      setExMinutes(60);
      setExReason("");
      loadAllData();
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleExclusionDecide = async (id: string, decision: "approved" | "rejected") => {
    if (currentUser?.jabatan !== "kasub" && currentUser?.role !== "super_admin") {
      triggerNotification("error", "Access Denied: Only IT Sub-Division Head or Super Admin can approve or reject SLA exclusions.");
      return;
    }
    setActionLoading(true);
    try {
      await decideExclusion(id, {
        action: decision === "approved" ? "approve" : "reject",
        decidedBy: `${currentUser?.name} (${currentUser?.role === "super_admin" ? "Super Admin" : "Sub-Division Head"})`
      });
      triggerNotification("success", `SLA exclusion request has been ${decision.toUpperCase()}.`);
      loadAllData();
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteServer = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete server '${name}' from monitoring? All associated crons and synchronizations will be removed.`)) {
      return;
    }

    setActionLoading(true);
    try {
      await deleteServer(id);
      triggerNotification("success", `Server '${name}' was deleted successfully.`);
      loadAllData();
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // USER MANAGEMENT HANDLERS
  // ==========================================
  const handleAddOrEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userFormName || !userFormUsername || !userFormEmail || !userFormRole || !userFormJabatan) {
      triggerNotification("error", "All user information fields are required.");
      return;
    }

    setActionLoading(true);
    try {
      if (editingUser) {
        const updated = await updateAppUser(editingUser.id, {
          name: userFormName,
          username: userFormUsername,
          email: userFormEmail,
          role: userFormRole,
          jabatan: userFormJabatan,
          password: userFormPassword || undefined,
          twoFactorEnforced: userFormTwoFactorEnforced
        });
        triggerNotification("success", `User '${updated.name}' was updated successfully.`);
        setEditingUser(null);
      } else {
        const added = await addUser({
          name: userFormName,
          username: userFormUsername,
          email: userFormEmail,
          role: userFormRole,
          jabatan: userFormJabatan,
          password: userFormPassword || undefined,
          twoFactorEnforced: userFormTwoFactorEnforced
        });
        triggerNotification("success", `New user '${added.name}' was added successfully.`);
      }
      
      // Reset form
      setUserFormName("");
      setUserFormUsername("");
      setUserFormEmail("");
      setUserFormRole("user");
      setUserFormJabatan("staf");
      setUserFormPassword("");
      setUserFormTwoFactorEnforced(false);

      // Reload
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to process user data.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartEditUser = (user: AppUser) => {
    setEditingUser(user);
    setUserFormName(user.name);
    setUserFormUsername(user.username);
    setUserFormEmail(user.email);
    setUserFormRole(user.role);
    setUserFormJabatan(user.jabatan);
    setUserFormPassword(user.password || "");
    setUserFormTwoFactorEnforced(Boolean(user.twoFactorEnforced));
  };

  const handleCancelEditUser = () => {
    setEditingUser(null);
    setUserFormName("");
    setUserFormUsername("");
    setUserFormEmail("");
    setUserFormRole("user");
    setUserFormJabatan("staf");
    setUserFormPassword("");
    setUserFormTwoFactorEnforced(false);
  };

  const handleResetUser2fa = async (targetUserId: string, targetUsername: string) => {
    if (!confirm(`Reset Two-Factor Authentication (2FA) untuk user '${targetUsername}'? User akan dapat login tanpa kode OTP dan dapat memasang kembali 2FA.`)) return;
    setActionLoading(true);
    try {
      const res = await resetUser2fa(targetUserId, currentUser?.username);
      if (res.success) {
        triggerNotification("success", `2FA untuk akun '${targetUsername}' berhasil di-reset.`);
        await loadAllData(true);
      }
    } catch (err: any) {
      triggerNotification("error", err.message || "Gagal mereset 2FA pengguna.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete user '${name}'?`)) return;
    setActionLoading(true);
    try {
      await deleteAppUser(id);
      triggerNotification("success", `User '${name}' was deleted successfully.`);
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to delete user.");
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // GROUP MANAGEMENT HANDLERS
  // ==========================================
  const handleAddOrEditGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupNameInput) {
      triggerNotification("error", "Group name is required.");
      return;
    }

    setActionLoading(true);
    try {
      if (editingGroup) {
        const updated = await updateGroup(editingGroup.id, {
          name: groupNameInput,
          description: groupDescInput
        });
        triggerNotification("success", `Group '${updated.name}' was updated successfully.`);
        setEditingGroup(null);
      } else {
        const added = await addGroup({
          name: groupNameInput,
          description: groupDescInput
        });
        triggerNotification("success", `New group '${added.name}' was added successfully.`);
      }
      
      // Reset form
      setGroupNameInput("");
      setGroupDescInput("");

      // Reload
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to process group data.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartEditGroup = (group: CustomGroup) => {
    setEditingGroup(group);
    setGroupNameInput(group.name);
    setGroupDescInput(group.description || "");
  };

  const handleCancelEditGroup = () => {
    setEditingGroup(null);
    setGroupNameInput("");
    setGroupDescInput("");
  };

  const handleDeleteGroup = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete group '${name}'?`)) return;
    setActionLoading(true);
    try {
      await deleteGroup(id);
      triggerNotification("success", `Group '${name}' was deleted successfully.`);
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to delete group.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveServerFromGroup = async (srv: Server) => {
    const currentGroup = srv.group || "Unassigned";
    if (currentGroup === "Unassigned" || currentGroup === "No Group") {
      triggerNotification("error", `Node '${srv.name}' does not have an assigned cluster group.`);
      return;
    }

    if (!confirm(`Are you sure you want to remove node '${srv.name}' from group '${currentGroup}'?`)) {
      return;
    }
    setActionLoading(true);
    try {
      await updateServer(srv.id, {
        ...srv,
        group: "Unassigned"
      });
      triggerNotification("success", `Node '${srv.name}' was removed from group '${currentGroup}'.`);
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to remove node from group.");
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // OPERATING SYSTEM HANDLERS
  // ==========================================
  const handleAddOrEditOS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!osNameInput) {
      triggerNotification("error", "Operating System name is required.");
      return;
    }

    setActionLoading(true);
    try {
      if (editingOs) {
        const updated = await updateOS(editingOs.id, {
          name: osNameInput,
          description: osDescInput
        });
        triggerNotification("success", `Operating System '${updated.name}' was updated successfully.`);
        setEditingOs(null);
      } else {
        const added = await addOS({
          name: osNameInput,
          description: osDescInput
        });
        triggerNotification("success", `New Operating System '${added.name}' was added successfully.`);
      }
      
      // Reset form
      setOsNameInput("");
      setOsDescInput("");

      // Reload
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to process Operating System data.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartEditOS = (os: OperatingSystem) => {
    setEditingOs(os);
    setOsNameInput(os.name);
    setOsDescInput(os.description || "");
  };

  const handleCancelEditOS = () => {
    setEditingOs(null);
    setOsNameInput("");
    setOsDescInput("");
  };

  const handleDeleteOS = async (id: string, name: string) => {
    const targetId = id || name;
    if (!confirm(`Are you sure you want to delete Operating System '${name}'?`)) return;
    setActionLoading(true);
    try {
      await deleteOS(targetId);
      triggerNotification("success", `Operating System '${name}' was deleted successfully.`);
      setOsList((prev) => prev.filter(o => o.id !== targetId && o.name !== name && o.id !== id));
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to delete Operating System.");
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // LOCATION HANDLERS
  // ==========================================
  const handleAddOrEditLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationNameInput.trim()) {
      triggerNotification("error", "Location name is required.");
      return;
    }

    setActionLoading(true);
    try {
      if (editingLocation) {
        const updated = await updateLocation(editingLocation.id, {
          name: locationNameInput.trim(),
          description: locationDescInput.trim()
        });
        triggerNotification("success", `Location '${updated.name}' was updated successfully.`);
        setEditingLocation(null);
      } else {
        const added = await addLocation({
          name: locationNameInput.trim(),
          description: locationDescInput.trim()
        });
        triggerNotification("success", `New location '${added.name}' was added successfully.`);
      }
      
      setLocationNameInput("");
      setLocationDescInput("");

      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to process location data.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartEditLocation = (loc: ServerLocation) => {
    setEditingLocation(loc);
    setLocationNameInput(loc.name);
    setLocationDescInput(loc.description || "");
  };

  const handleCancelEditLocation = () => {
    setEditingLocation(null);
    setLocationNameInput("");
    setLocationDescInput("");
  };

  const handleDeleteLocation = async (id: string, name: string) => {
    const targetId = id || name;
    if (!confirm(`Are you sure you want to delete location '${name}'?`)) return;
    setActionLoading(true);
    try {
      await deleteLocation(targetId);
      triggerNotification("success", `Location '${name}' was deleted successfully.`);
      setLocations((prev) => prev.filter(l => l.id !== targetId && l.name !== name && l.id !== id));
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to delete location.");
    } finally {
      setActionLoading(false);
    }
  };

  const isValidIPv4 = (ip: string): boolean => {
    if (!ip) return false;
    const cleanIp = ip.split(":")[0].trim();
    if (!cleanIp) return false;
    if (cleanIp === "localhost" || cleanIp === "127.0.0.1" || cleanIp === "::1") return true;
    
    // If it contains only digits and dots, it MUST strictly be a 4-octet IPv4 (0-255)
    if (/^[0-9.]+$/.test(cleanIp)) {
      const parts = cleanIp.split(".");
      if (parts.length !== 4) return false;
      return parts.every(part => {
        if (!part || part.length > 3) return false;
        const num = parseInt(part, 10);
        return !isNaN(num) && num >= 0 && num <= 255 && String(num) === part;
      });
    }
    
    // Allow domain names, hostnames (e.g. srv-01, web.prod.local, my-cluster-node)
    return /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*$/.test(cleanIp);
  };

  // ==========================================
  // PROTOCOL TEST CONNECTION HANDLERS
  // ==========================================
  const testPing = async (ipAddress: string, packets: number) => {
    return new Promise<{ success: boolean; message: string }>((resolve) => {
      setTimeout(() => {
        const isSuccess = ipAddress.trim() !== "" && !ipAddress.includes("error");
        resolve({
          success: isSuccess,
          message: isSuccess 
            ? `Connected: Received replies from ${ipAddress}` 
            : `Failed/Timeout: Host ${ipAddress} unreachable`
        });
      }, 1500);
    });
  };

  const testZabbixAgent = async (ipAddress: string, port: number) => {
    return new Promise<{ success: boolean; message: string }>((resolve) => {
      setTimeout(() => {
        const isSuccess = ipAddress.trim() !== "" && port > 0 && port < 65536;
        resolve({
          success: isSuccess,
          message: isSuccess 
            ? `Connected: TCP socket established on ${ipAddress}:${port}` 
            : `Failed/Timeout: Connection refused on ${ipAddress}:${port}`
        });
      }, 1500);
    });
  };

  const testSnmp = async (ipAddress: string, community: string) => {
    return new Promise<{ success: boolean; message: string }>((resolve) => {
      setTimeout(() => {
        const isSuccess = ipAddress.trim() !== "" && community === "public";
        resolve({
          success: isSuccess,
          message: isSuccess 
            ? `Connected: SNMP query response successful (community: ${community})` 
            : `Failed/Timeout: No response (incorrect community string '${community}')`
        });
      }, 1500);
    });
  };

  const handleTestConnection = async (isEdit: boolean): Promise<{ success: boolean; message: string }> => {
    const type = isEdit ? editServerType : newServerType;
    const ip = isEdit ? editServerIp : newServerIp;
    const port = isEdit ? editZabbixPort : zabbixPort;
    
    if (!ip || !ip.trim()) {
      triggerNotification("error", isId ? "IP Address / Host wajib diisi sebelum menguji koneksi." : "IP Address / Host is required before running connection test.");
      return { success: false, message: "IP Address / Host is required" };
    }

    if (!isValidIPv4(ip)) {
      triggerNotification("error", isId ? "Format IP Address / Host tidak valid (Gunakan format IPv4 x.x.x.x atau nama domain)." : "Invalid IP Address / Host format (Use valid IPv4 x.x.x.x or domain name).");
      return { success: false, message: "Invalid IP format" };
    }

    if (!isEdit && isNewIpDuplicate) {
      triggerNotification("error", isId ? `IP Address "${ip}" sudah terdaftar dalam sistem.` : `IP Address "${ip}" is already registered in the system.`);
      return { success: false, message: "Duplicate IP address" };
    }

    if (isEdit && isEditIpDuplicate) {
      triggerNotification("error", isId ? `IP Address "${ip}" sudah digunakan oleh node server lain.` : `IP Address "${ip}" is already in use by another server.`);
      return { success: false, message: "Duplicate IP address" };
    }

    if (isEdit) {
      setEditTestStatus("loading");
      setEditTestMessage("Testing connection to host " + ip + "...");
    } else {
      setIsTesting(true);
      setTestResult(null);
    }

    try {
      const details: any = {};
      const isNtiOrUps = isEdit 
        ? (editServerType === "nti" || editServerType === "ups" || editingServer?.monitoringType === "nti" || editingServer?.monitoringType === "ups")
        : (activeTab === "nti" || activeTab === "ups");

      if (isNtiOrUps) {
        details.sshUser = ntiSshUser;
        details.sshPass = ntiSshPass;
        details.sshPort = ntiSshPort;
      } else if (type === "ping") {
        details.pingPackets = isEdit ? editPingPackets : pingPackets;
      } else if (type === "zabbix" || type === "zabbix_agent") {
        details.zabbixPort = isEdit ? editZabbixPort : zabbixPort;
        details.zabbixVersion = isEdit ? editZabbixVersion : zabbixVersion;
      } else if (type === "snmp") {
        details.snmpCommunity = isEdit ? editSnmpCommunity : snmpCommunity;
        details.snmpVersion = isEdit ? editSnmpVersion : snmpVersion;
        details.snmpPort = isEdit ? Number(editSnmpPort) || 161 : Number(snmpPort) || 161;
      } else {
        details.snmpCommunity = isEdit ? editSnmpCommunity : snmpCommunity;
      }

      const targetPort = (type === "snmp")
        ? (isEdit ? Number(editSnmpPort) || 161 : Number(snmpPort) || 161)
        : (type === "zabbix" || type === "zabbix_agent")
        ? (isEdit ? editZabbixPort : zabbixPort)
        : (isNtiOrUps)
        ? (isEdit ? ntiSshPort : ntiSshPort)
        : undefined;

      // Fetch POST to backend test-connection
      const res = await fetch("/api/servers/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip, type, monitoringType: type, port: targetPort, details }),
      });
      const data = await res.json();
      
      if (isEdit) {
        setEditTestStatus(data.success ? "success" : "error");
        setEditTestMessage(data.message);
      } else {
        setTestResult({
          success: data.success,
          message: data.message
        });
      }

      triggerNotification(
        data.success ? "success" : "error",
        data.message
      );
      return { success: data.success, message: data.message };
    } catch (err: any) {
      const errorMsg = `Failed/Timeout: ${err.message || "An unexpected error occurred."}`;
      if (isEdit) {
        setEditTestStatus("error");
        setEditTestMessage(errorMsg);
      } else {
        setTestResult({
          success: false,
          message: errorMsg
        });
      }
      triggerNotification("error", errorMsg);
      return { success: false, message: errorMsg };
    } finally {
      if (!isEdit) {
        setIsTesting(false);
      }
    }
  };

  // ==========================================
  // SLA CHART DRAG-TO-ZOOM HANDLERS
  // ==========================================
  const handleSlaChartZoom = () => {
    if (refAreaLeft && refAreaRight && refAreaLeft !== refAreaRight) {
      setZoomLeft(refAreaLeft);
      setZoomRight(refAreaRight);
    }
    setRefAreaLeft(null);
    setRefAreaRight(null);
  };

  const handleResetSlaZoom = () => {
    setZoomLeft(null);
    setZoomRight(null);
    setRefAreaLeft(null);
    setRefAreaRight(null);
  };

  const handlePeriodChange = (period: "monthly" | "daily") => {
    setSlaChartPeriod(period);
    setZoomLeft(null);
    setZoomRight(null);
    setRefAreaLeft(null);
    setRefAreaRight(null);
  };

  const handleStartEditServer = (srv: Server) => {
    setEditingServer(srv);
    setEditServerName(srv.name);
    setEditServerIp(srv.ip);
    
    setEditServerGroup(srv.group || (uniqueGroups.length > 0 ? uniqueGroups[0] : "Database Cluster"));

    setEditServerType(srv.monitoringType);
    if (srv.monitoringType === "nti" || srv.monitoringType === "ups") {
      setNtiSshUser(srv.details?.sshUser || "root");
      setNtiSshPass(srv.details?.sshPass || "");
      setNtiSshPort(srv.details?.sshPort || 22);
    }
    setEditZabbixPort(srv.details?.zabbixPort || 10050);
    setEditZabbixVersion(srv.details?.zabbixVersion || "6.0 LTS");
    setEditSnmpPort(srv.details?.snmpPort || 161);
    setEditSnmpCommunity(srv.details?.snmpCommunity || "public");
    setEditSnmpVersion(srv.details?.snmpVersion || "v2c");
    setEditPingPackets(srv.details?.pingPackets || 4);
    setEditServerOs(srv.operatingSystem || "");
    setEditServerLocation(srv.location || "");
    setEditServerIsInactive(!!srv.isInactive);
    setEditTestStatus("idle");
    setEditTestMessage("");
    setIsEditServerOpen(true);
  };

  const handleUpdateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingServer) return;
    const isNtiOrUps = editingServer.monitoringType === "nti" || editingServer.monitoringType === "ups" || editServerType === "nti" || editServerType === "ups";
    if (!editServerName || !editServerIp || (!isNtiOrUps && !editServerGroup)) {
      triggerNotification("error", "Name, IP address, and Group are required.");
      return;
    }

    if (isEditNameDuplicate) {
      triggerNotification("error", `Save Failed: Server name '${editServerName.trim()}' is already used by another node.`);
      return;
    }

    if (isEditIpDuplicate) {
      triggerNotification("error", `Save Failed: IP Address / Domain '${editServerIp.trim()}' is already used by another node.`);
      return;
    }

    setActionLoading(true);
    try {
      const details: any = {};
      if (isNtiOrUps) {
        details.sshUser = ntiSshUser;
        details.sshPass = ntiSshPass;
        details.sshPort = ntiSshPort;
      } else if (editServerType === "zabbix" || editServerType === "zabbix_agent") {
        details.zabbixPort = editZabbixPort;
        details.zabbixVersion = editZabbixVersion;
      } else if (editServerType === "snmp") {
        details.snmpPort = Number(editSnmpPort) || 161;
        details.snmpCommunity = editSnmpCommunity;
        details.snmpVersion = editSnmpVersion;
      } else if (editServerType === "ping") {
        details.pingPackets = editPingPackets;
      }

      const resolvedGroup = isNtiOrUps
        ? (editingServer.monitoringType === "nti" ? "NTI Environmental Sensor" : "UPS Power Grid")
        : (editServerGroup || (groups.length > 0 ? groups[0].name : "Database"));

      const resolvedOs = isNtiOrUps
        ? (editingServer.monitoringType === "nti" ? "NTI Enviromux E-16D" : "UPS Power System")
        : editServerOs;

      await updateServer(editingServer.id, {
        name: editServerName.trim(),
        ip: editServerIp.trim(),
        group: resolvedGroup,
        monitoringType: editServerType,
        details,
        operatingSystem: resolvedOs,
        location: editServerLocation.trim() || undefined,
        isInactive: editServerIsInactive
      });

      setServers((prev) =>
        prev.map((s) => (s.id === editingServer.id ? { ...s, isInactive: editServerIsInactive, name: editServerName.trim(), ip: editServerIp.trim(), group: resolvedGroup, monitoringType: editServerType, operatingSystem: resolvedOs, location: editServerLocation.trim() || undefined } : s))
      );

      triggerNotification("success", `Server '${editServerName.trim()}' was updated successfully.`);
      setIsEditServerOpen(false);
      setEditingServer(null);
      setEditServerOs("");
      setEditServerLocation("");
      if (editServerIsInactive) {
        navigateTab("overview");
        setOverviewProtocolFilter("inactive");
      }
      await loadAllData(true);
    } catch (err: any) {
      triggerNotification("error", err.message || "Failed to update server node.");
    } finally {
      setActionLoading(false);
    }
  };

  // Independent Database Server SSH Terminal Handler
  const handleOpenDbServerSsh = (srv: Server) => {
    setDbSshServer(srv);
    setDbSshLogs([
      { text: `[DATABASE SSH TUNNEL INITIALIZED] Connecting to ${srv.ip}:22 (${srv.name})...`, type: "system" },
      { text: `Database Server Type: ${srv.group || 'DATABASE SERVER'} | OS: ${srv.operatingSystem || 'Linux'}`, type: "system" },
      { text: `Establishing secure SSH jump connection...`, type: "system" },
      { text: `login as: `, type: "system" }
    ]);
    setDbSshState('username');
    setDbSshUser(srv.details?.sshUsername || srv.details?.sshUser || "root");
    setDbSshPass("");
    setDbSshDir("~");
    setIsDbSshModalOpen(true);
  };

  const handleRunDbSshCommand = async (commandToRun?: string) => {
    const cmd = commandToRun || dbSshInput;
    if (!cmd.trim() || !dbSshServer) return;

    const newLogs = [...dbSshLogs, { text: `${dbSshUser}@${dbSshServer.name}:${dbSshDir}$ ${cmd}`, type: "input" as const }];
    setDbSshLogs(newLogs);
    setDbSshInput("");

    try {
      const res = await runTerminalCommand(dbSshServer.ip, dbSshUser, dbSshPass || "root", cmd);
      setDbSshLogs(prev => [
        ...prev,
        { text: res.stdout || res.stderr || res.error || "Command executed successfully.", type: res.error ? "error" : "output" }
      ]);
    } catch (err: any) {
      setDbSshLogs(prev => [...prev, { text: `Error: ${err.message || 'Gagal mengeksekusi perintah SSH.'}`, type: "error" }]);
    }
  };

  // Remote SSH Terminal Simulation actions (Requires interactive username & password login, does not auto-save)
  const handleOpenTerminal = (srv: Server) => {
    setSshUsername("");
    setSshPassword("");
    setTerminalServer(srv);
    setTerminalLogs([
      { text: `Connecting to ${srv.name} (${srv.ip.split(":")[0]})...`, type: "system" },
      { text: `SSH-2.0-OpenSSH_8.7 (ServerGuard Secure Channel)`, type: "output" },
      { text: `Enter SSH Username: `, type: "system" }
    ]);
    setTerminalInput("");
    setTerminalSshState("username");
    setIsTerminalOpen(true);
  };

  const handleDownloadRdpFile = (server: Server) => {
    const cleanIp = server.ip.split(":")[0];
    const rdpText = `full address:s:${cleanIp}:3389
username:s:Administrator
domain:s:
screen mode id:i:2
use multimon:i:0
desktopwidth:i:1920
desktopheight:i:1080
session bpp:i:32
compression:i:1
keyboardhook:i:2
audiomode:i:0
redirectclipboard:i:1
redirectprinters:i:1
redirectcomports:i:0
redirectsmartcards:i:1
displayconnectionbar:i:1
autoreconnection enabled:i:1
authentication level:i:2
prompt for credentials:i:0
negotiate security layer:i:1
remoteapplicationmode:i:0
`;

    const blob = new Blob([rdpText], { type: "application/x-rdp" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RDP_${server.name.replace(/[^a-zA-Z0-9_-]/g, "_")}_${cleanIp}.rdp`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerNotification("success", `File .RDP resmi untuk ${server.name} (${cleanIp}) berhasil diunduh! Klik file tersebut untuk membuka via Remote Desktop Connection (mstsc.exe).`);
  };

  const handleLaunchRdpNative = (server: Server) => {
    const cleanIp = server.ip.split(":")[0];
    window.location.href = `rdp://${cleanIp}:3389`;
    triggerNotification("success", `Menghubungkan ke rdp://${cleanIp}:3389 via aplikasi Microsoft Remote Desktop native...`);
  };

  const handleOpenRdp = (srv: Server) => {
    setRdpServer(srv);
    setRdpUsername((srv as any).credentials?.username || "Administrator");
    setRdpPassword((srv as any).credentials?.password || "");
    setRdpDomain((srv as any).credentials?.domain || "");
    setRdpCredError(null);
    setIsRdpCredModalOpen(true);
  };

  const handleConnectRdpWithCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rdpUsername.trim()) {
      setRdpCredError("Username tidak boleh kosong.");
      return;
    }

    if (rdpSaveCreds && rdpServer) {
      try {
        await fetch(`/api/servers/${rdpServer.id}/credentials`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: rdpUsername.trim(),
            password: rdpPassword,
            domain: rdpDomain.trim()
          })
        });
        setServers(prev => prev.map(s => s.id === rdpServer.id ? { ...s, credentials: { username: rdpUsername.trim(), password: rdpPassword, domain: rdpDomain.trim() } } : s));
      } catch (err) {
        console.error("Gagal menyimpan kredensial RDP:", err);
      }
    }

    setRdpCredError(null);
    setIsRdpCredModalOpen(false);
    setIsRdpOpen(true);
  };

  // Downtime History handlers
  const handleOpenDowntimeHistory = (srv: Server) => {
    setSelectedServerForHistory(srv);
    setIsDowntimeHistoryModalOpen(true);
    setEditingDowntimeNoteId(null);
    setEditingDowntimeNoteText("");
  };

  const handleSaveIncidentReason = async (historyId: string) => {
    if (!editingDowntimeNoteText.trim()) return;
    setActionLoading(true);
    try {
      await updateDowntimeIncidentReason(historyId, editingDowntimeNoteText.trim());
      const updated = await getDowntimeHistory();
      setDowntimeHistories(updated);
      setEditingDowntimeNoteId(null);
      setEditingDowntimeNoteText("");
      setSuccessMsg("Catatan insiden downtime berhasil diperbarui!");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setErrorMsg(e.message || "Gagal memperbarui catatan insiden");
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteDowntimeRecord = async (historyId: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus catatan riwayat downtime ini?")) return;
    setActionLoading(true);
    try {
      await deleteDowntimeHistory(historyId);
      const updated = await getDowntimeHistory();
      setDowntimeHistories(updated);
      setSuccessMsg("Riwayat downtime berhasil dihapus.");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setErrorMsg(e.message || "Gagal menghapus riwayat downtime");
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRdpCmdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rdpCmdInput.trim() || !rdpServer) return;
    const input = rdpCmdInput.trim();
    const cmdParts = input.split(/\s+/);
    const cmd = cmdParts[0].toLowerCase();
    
    let response: string[] = [];
    switch(cmd) {
      case "help":
        response = [
          "Supported commands inside ServerGuard RDP CLI console:",
          "  help         - Show help details",
          "  systeminfo   - Show host server motherboard, OS and memory info",
          "  ipconfig     - Show server interfaces configuration",
          "  ping <host>  - Test connectivity",
          "  dir          - Show current directory file list",
          "  cls          - Clear the screen buffer"
        ];
        break;
      case "systeminfo":
        response = [
          "Host Name:                 " + rdpServer.name,
          "OS Name:                   Microsoft Windows Server 2022 Datacenter",
          "OS Version:                10.0.20348 N/A Build 20348",
          "Product ID:                00429-00215-44281-AA581",
          "System Boot Time:          14 days ago",
          "System Manufacturer:       KVM Hypervisor Core",
          "System Model:              Virtual Machine Gen2",
          "Processor(s):              1 Processor(s) Installed.",
          "                           [01]: Intel Xeon Scalable vGold @ 2.59Ghz",
          "Total Physical Memory:     16,384 MB",
          "Available Physical Memory: " + Math.round(16384 * (1 - rdpServer.ram / 100)) + " MB",
          "Virtual Memory: Max Size:  20,480 MB",
          "IP Address:                " + rdpServer.ip
        ];
        break;
      case "ipconfig":
        response = [
          "Windows IP Configuration",
          "",
          "Ethernet adapter Ethernet0:",
          "   Connection-specific DNS Suffix  . : cluster.local",
          "   IPv4 Address. . . . . . . . . . . : " + rdpServer.ip,
          "   Subnet Mask . . . . . . . . . . . : 255.255.255.0",
          "   Default Gateway . . . . . . . . . : 192.168.1.1"
        ];
        break;
      case "ping":
        if (!cmdParts[1]) {
          response = ["Usage: ping <destination_host_or_ip>"];
        } else {
          response = [
            `Pinging ${cmdParts[1]} with 32 bytes of data:`,
            `Reply from ${cmdParts[1]}: bytes=32 time=2ms TTL=128`,
            `Reply from ${cmdParts[1]}: bytes=32 time=3ms TTL=128`,
            `Reply from ${cmdParts[1]}: bytes=32 time=2ms TTL=128`,
            "",
            `Ping statistics for ${cmdParts[1]}:`,
            `    Packets: Sent = 3, Received = 3, Lost = 0 (0% loss)`
          ];
        }
        break;
      case "dir":
        response = [
          " Volume in drive C has no label.",
          " Volume Serial Number is BCA2-98F1",
          "",
          " Directory of C:\\Users\\admin",
          "",
          "14/07/2026  07:12 AM    <DIR>          .",
          "14/07/2026  07:12 AM    <DIR>          ..",
          "14/07/2026  07:12 AM    <DIR>          Desktop",
          "14/07/2026  07:12 AM    <DIR>          Documents",
          "14/07/2026  07:12 AM    <DIR>          Downloads",
          "14/07/2026  07:12 AM             1,240 README.txt",
          "14/07/2026  07:12 AM               412 server_config.ini",
          "               2 File(s)          1,652 bytes",
          "               5 Dir(s)   41,208,410,112 bytes free"
        ];
        break;
      case "cls":
        setRdpCmdLogs([]);
        setRdpCmdInput("");
        return;
      default:
        response = [`'${cmd}' is not recognized as an internal or external command,`, "operable program or batch file.", "Type 'help' to see available commands."];
    }
    
    setRdpCmdLogs([
      ...rdpCmdLogs,
      `C:\\Users\\admin> ${input}`,
      ...response,
      ""
    ]);
    setRdpCmdInput("");
  };

  const handleTerminalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim() || !terminalServer) return;
    const input = terminalInput.trim();

    if (terminalSshState === 'username') {
      setSshUsername(input);
      setTerminalLogs(prev => [
        ...prev,
        { text: input, type: "input" as const },
        { text: `${input}@${terminalServer.ip.split(":")[0]}'s password: `, type: "system" as const }
      ]);
      setTerminalInput("");
      setTerminalSshState('password');
      return;
    }

    if (terminalSshState === 'password') {
      const maskedPassword = "•".repeat(input.length);
      setTerminalLogs(prev => [
        ...prev,
        { text: maskedPassword, type: "input" as const },
        { text: "Verifying credentials, connecting to server via SSH...", type: "system" }
      ]);
      setTerminalInput("");
      
      try {
        const res = await loginTerminal(terminalServer.id, sshUsername, input);
        if (res.success) {
          setSshPassword(input);
          setTerminalLogs(prev => [
            ...prev,
            { text: "Access granted. Authentication successful.", type: "system" },
            { text: `Welcome to Rocky/Ubuntu server terminal console (Live SSH Remote Shell)`, type: "output" },
            { text: ``, type: "output" },
            { text: ` * Connected Host:  ${terminalServer.name} (${terminalServer.ip})`, type: "output" },
            { text: ` * Cluster Node:    ${terminalServer.group} (${terminalServer.status.toUpperCase()})`, type: "output" },
            { text: ``, type: "output" },
            { text: `Ketik 'help' untuk melihat daftar perintah shell.`, type: "system" },
            { text: ``, type: "output" }
          ]);
          setTerminalSshState('ready');
        } else {
          setTerminalLogs(prev => [
            ...prev,
            { text: `Permission denied (password).`, type: "error" },
            { text: `Enter SSH Username: `, type: "system" }
          ]);
          setTerminalSshState('username');
        }
      } catch (err: any) {
        setTerminalLogs(prev => [
          ...prev,
          { text: `Connection error: ${err.message}`, type: "error" },
          { text: `Enter SSH Username: `, type: "system" }
        ]);
        setTerminalSshState('username');
      }
      return;
    }

    const nextLogs = [
      ...terminalLogs,
      { text: `${sshUsername || "admin"}@${terminalServer.name.toLowerCase().replace(/\s+/g, "-")}:${terminalDir}$ ${input}`, type: "input" as const }
    ];
    setTerminalLogs(nextLogs);
    setTerminalInput("");

    const parts = input.split(/\s+/);
    const command = parts[0].toLowerCase();

    if (command === "clear") {
      setTerminalLogs([]);
      return;
    }

    if (command === "exit") {
      setIsTerminalOpen(false);
      setTerminalServer(null);
      return;
    }

    if (command === "help") {
      setTerminalLogs(prev => [
        ...prev,
        { text: "Virtual SSH terminal ini terhubung secara LIVE ke server remote. Anda dapat menjalankan perintah shell Linux standar (misalnya: ls, pwd, neofetch, uptime, uname -a, cat, etc.).", type: "system" },
        { text: "  clear      - Membersihkan baris logs dari layar terminal", type: "output" },
        { text: "  exit       - Keluar dan tutup terminal SSH remote", type: "output" }
      ]);
      return;
    }

    try {
      let execCmd = input;
      if (terminalDir !== "~") {
        execCmd = `cd ${terminalDir} && ${input}`;
      } else {
        execCmd = `cd ~ && ${input}`;
      }

      if (command === "cd") {
        const dest = parts[1] || "~";
        let newDir = terminalDir;
        if (dest === "~") {
          newDir = "~";
        } else if (dest === "..") {
          if (terminalDir === "~") {
            newDir = "/home";
          } else if (terminalDir === "/home") {
            newDir = "/";
          } else if (terminalDir !== "/") {
            const pathParts = terminalDir.split("/");
            pathParts.pop();
            newDir = pathParts.join("/") || "/";
          }
        } else {
          if (dest.startsWith("/")) {
            newDir = dest;
          } else {
            const currentBase = terminalDir === "~" ? `/home/${sshUsername}` : terminalDir;
            newDir = currentBase === "/" ? `/${dest}` : `${currentBase}/${dest}`;
          }
        }
        setTerminalDir(newDir);
        const res = await runTerminalCommand(terminalServer.id, sshUsername, sshPassword, execCmd);
        if (res.stderr) {
          setTerminalLogs(prev => [
            ...prev,
            { text: res.stderr, type: "error" }
          ]);
        }
        return;
      }

      const res = await runTerminalCommand(terminalServer.id, sshUsername, sshPassword, execCmd);
      
      if ((res as any).isEditorTrigger) {
        let targetFilePath = (res as any).filePath;
        if (!targetFilePath.startsWith("/")) {
          const currentBase = terminalDir === "~" ? `/home/${sshUsername}` : terminalDir;
          targetFilePath = currentBase === "/" ? `/${targetFilePath}` : `${currentBase}/${targetFilePath}`;
        }
        setTerminalLogs(prev => [
          ...prev,
          { text: `Membuka file editor visual untuk: ${targetFilePath}...`, type: "system" }
        ]);
        try {
          const fileRes = await readRemoteFile(terminalServer.id, sshUsername, sshPassword, targetFilePath);
          setEditorFilePath(targetFilePath);
          setEditorContent(fileRes.content || "");
          setIsEditorOpen(true);
        } catch (fileErr: any) {
          setTerminalLogs(prev => [
            ...prev,
            { text: `Gagal membaca file: ${fileErr.message}`, type: "error" }
          ]);
        }
        return;
      }

      const outputLogs: { text: string; type: "input" | "output" | "error" | "system" }[] = [];
      if (res.stdout) {
        outputLogs.push({ text: res.stdout, type: "output" });
      }
      if (res.stderr) {
        outputLogs.push({ text: res.stderr, type: "error" });
      }
      if (res.error && !res.stdout && !res.stderr) {
        outputLogs.push({ text: `Shell execution error: ${res.error}`, type: "error" });
      }

      setTerminalLogs(prev => [...prev, ...outputLogs]);
    } catch (err: any) {
      setTerminalLogs(prev => [
        ...prev,
        { text: `Failed to execute command on host: ${err.message}`, type: "error" }
      ]);
    }
  };

  const handleSaveEditorContent = async () => {
    if (!terminalServer && !sftpServer) return;
    const targetSrv = terminalServer || sftpServer;
    if (!targetSrv) return;
    setEditorLoading(true);
    try {
      await writeRemoteFile(targetSrv.id, sshUsername || "root", sshPassword || "", editorFilePath, editorContent);
      triggerNotification("success", `File '${editorFilePath}' berhasil disimpan.`);
      setTerminalLogs(prev => [
        ...prev,
        { text: `File '${editorFilePath}' berhasil disimpan via editor visual.`, type: "system" }
      ]);
      setIsEditorOpen(false);
      if (isSftpOpen && sftpServer) {
        loadSftpDir(sftpServer, sftpPath);
      }
    } catch (err: any) {
      triggerNotification("error", `Gagal menyimpan file: ${err.message}`);
    } finally {
      setEditorLoading(false);
    }
  };

  const loadSftpDir = async (srv: Server, dir: string) => {
    setSftpLoading(true);
    try {
      const user = sshUsername || srv.details?.sshUsername || srv.details?.sshUser || "root";
      const pass = sshPassword || srv.details?.sshPassword || srv.details?.sshPass || "";
      const res = await listRemoteDir(srv.id, user, pass, dir);
      setSftpPath(res.currentPath);
      setSftpItems(res.items || []);
    } catch (err: any) {
      triggerNotification("error", `Gagal memuat direktori SFTP: ${err.message}`);
    } finally {
      setSftpLoading(false);
    }
  };

  const handleOpenSftpModal = (srv: Server) => {
    const user = srv.details?.sshUsername || srv.details?.sshUser || "root";
    const pass = srv.details?.sshPassword || srv.details?.sshPass || "";
    setSshUsername(user);
    setSshPassword(pass);
    setSftpServer(srv);
    setIsSftpOpen(true);
    loadSftpDir(srv, "/");
  };

  const handleOpenSftpFileInEditor = async (filePath: string) => {
    if (!sftpServer) return;
    setEditorLoading(true);
    try {
      const user = sshUsername || sftpServer.details?.sshUsername || sftpServer.details?.sshUser || "root";
      const pass = sshPassword || sftpServer.details?.sshPassword || sftpServer.details?.sshPass || "";
      const fileRes = await readRemoteFile(sftpServer.id, user, pass, filePath);
      setEditorFilePath(filePath);
      setEditorContent(fileRes.content || "");
      setIsEditorOpen(true);
    } catch (err: any) {
      triggerNotification("error", `Gagal membaca file: ${err.message}`);
    } finally {
      setEditorLoading(false);
    }
  };

  const handleDownloadSftpFile = async (filePath: string, fileName: string) => {
    if (!sftpServer) return;
    try {
      const user = sshUsername || sftpServer.details?.sshUsername || sftpServer.details?.sshUser || "root";
      const pass = sshPassword || sftpServer.details?.sshPassword || sftpServer.details?.sshPass || "";
      const fileRes = await readRemoteFile(sftpServer.id, user, pass, filePath);
      const blob = new Blob([fileRes.content || ""], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      triggerNotification("success", `File '${fileName}' berhasil diunduh.`);
    } catch (err: any) {
      triggerNotification("error", `Gagal mengunduh file: ${err.message}`);
    }
  };

  const handleOpenSshModal = (srv: Server) => {
    setSshModalServer(srv);
    setFormSshUsername(srv.details?.sshUsername || srv.details?.sshUser || "root");
    setFormSshPassword(srv.details?.sshPassword || srv.details?.sshPass || "");
    setFormSshPort(srv.details?.sshPort || 22);
    setSshTestStatus("idle");
    setSshTestMessage("");
    setIsSshModalOpen(true);
  };

  const handleTestSshConnection = async () => {
    if (!sshModalServer) return;
    setSshTestStatus("testing");
    setSshTestMessage("Menguji koneksi SSH & otentikasi...");
    try {
      const res = await loginTerminal(sshModalServer.id, formSshUsername, formSshPassword, formSshPort);
      if (res.success) {
        setSshTestStatus("success");
        setSshTestMessage(`Koneksi SSH Berhasil! Host ${sshModalServer.ip.split(":")[0]}:${formSshPort} terverifikasi.`);
      } else {
        setSshTestStatus("error");
        setSshTestMessage(`Gagal: ${res.error || "Otentikasi SSH ditolak"}`);
      }
    } catch (err: any) {
      setSshTestStatus("error");
      setSshTestMessage(`Gagal: ${err.message || "Tidak dapat terhubung ke port SSH"}`);
    }
  };

  const handleSaveOnlySsh = async () => {
    if (!sshModalServer) return;
    try {
      const updatedDetails = {
        ...(sshModalServer.details || {}),
        sshUsername: formSshUsername,
        sshPassword: formSshPassword,
        sshUser: formSshUsername,
        sshPass: formSshPassword,
        sshPort: Number(formSshPort) || 22
      };
      await updateServer(sshModalServer.id, {
        name: sshModalServer.name,
        ip: sshModalServer.ip,
        group: sshModalServer.group,
        monitoringType: sshModalServer.monitoringType,
        details: updatedDetails,
        operatingSystem: sshModalServer.operatingSystem,
        hasSsl: sshModalServer.hasSsl,
        sslExpiryDate: sshModalServer.sslExpiryDate,
        isInactive: sshModalServer.isInactive
      });
      setServers(prev => prev.map(s => s.id === sshModalServer.id ? { ...s, details: updatedDetails } : s));
      triggerNotification("success", `Kredensial SSH ${sshModalServer.name} (Port ${formSshPort}) disimpan.`);
      setIsSshModalOpen(false);
    } catch (err: any) {
      triggerNotification("error", `Gagal menyimpan kredensial SSH: ${err.message}`);
    }
  };

  const handleSaveAndConnectSsh = async () => {
    if (!sshModalServer) return;
    try {
      const updatedDetails = {
        ...(sshModalServer.details || {}),
        sshUsername: formSshUsername,
        sshPassword: formSshPassword,
        sshUser: formSshUsername,
        sshPass: formSshPassword,
        sshPort: Number(formSshPort) || 22
      };
      await updateServer(sshModalServer.id, {
        name: sshModalServer.name,
        ip: sshModalServer.ip,
        group: sshModalServer.group,
        monitoringType: sshModalServer.monitoringType,
        details: updatedDetails,
        operatingSystem: sshModalServer.operatingSystem,
        hasSsl: sshModalServer.hasSsl,
        sslExpiryDate: sshModalServer.sslExpiryDate,
        isInactive: sshModalServer.isInactive
      });
      setServers(prev => prev.map(s => s.id === sshModalServer.id ? { ...s, details: updatedDetails } : s));
      triggerNotification("success", `Kredensial SSH untuk ${sshModalServer.name} berhasil disimpan.`);
    } catch (err: any) {
      console.warn("Notice: Saved local SSH credentials for session.", err);
    }

    setSshUsername(formSshUsername);
    setSshPassword(formSshPassword);
    setTerminalServer(sshModalServer);
    setTerminalSshState('ready');
    setIsSshModalOpen(false);
    setIsTerminalOpen(true);
  };

  const handleTerminalKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const val = terminalInput;
      
      if (terminalSshState === 'username') {
        if (!val || 'root'.startsWith(val.toLowerCase())) {
          setTerminalInput('root');
        } else if ('admin'.startsWith(val.toLowerCase())) {
          setTerminalInput('admin');
        }
        return;
      }

      if (terminalSshState === 'ready') {
        if (val.toLowerCase().startsWith("ssh ")) {
          const query = val.slice(4).trim();
          const match = servers.find(s => 
            s.name.toLowerCase().includes(query.toLowerCase()) || 
            s.ip.includes(query)
          );
          if (match) {
            setTerminalInput(`ssh ${match.ip}`);
          }
          return;
        }

        const parts = val.split(/\s+/);
        const lastPart = parts[parts.length - 1] || "";
        const prefix = parts.slice(0, -1).join(" ");

        let dirKey = "";
        let partialName = "";
        let pathPrefix = "";

        if (lastPart.includes("/")) {
          const lastSlashIdx = lastPart.lastIndexOf("/");
          pathPrefix = lastPart.slice(0, lastSlashIdx + 1);
          const dirPart = lastPart.slice(0, lastSlashIdx);
          partialName = lastPart.slice(lastSlashIdx + 1);

          if (lastPart.startsWith("/")) {
            dirKey = dirPart || "/";
          } else {
            const baseDir = terminalDir === "~" ? "" : terminalDir;
            dirKey = dirPart ? `${baseDir}/${dirPart}` : (baseDir || ".");
          }
        } else {
          dirKey = terminalDir === "~" ? "." : terminalDir;
          partialName = lastPart;
          pathPrefix = "";
        }

        if (dirKey !== "~") {
          dirKey = dirKey.replace(/\/+/g, "/");
          if (dirKey.endsWith("/") && dirKey.length > 1) {
            dirKey = dirKey.slice(0, -1);
          }
        }

        try {
          const lsCmd = `ls -1pa "${dirKey.replace(/"/g, '\\"')}"`;
          const res = await runTerminalCommand(terminalServer.id, sshUsername, sshPassword, lsCmd);
          if (res.stdout) {
            const files = res.stdout
              .split("\n")
              .map(line => line.trim())
              .filter(line => line && line !== "./" && line !== "../");

            const match = files.find(f => f.toLowerCase().startsWith(partialName.toLowerCase()));
            if (match) {
              setTerminalInput((prefix ? prefix + " " : "") + pathPrefix + match);
            }
          }
        } catch (err) {
          const simulatedFS: Record<string, string[]> = {
            "/": ["bin/", "boot/", "dev/", "etc/", "home/", "lib/", "lib64/", "media/", "mnt/", "opt/", "proc/", "root/", "run/", "sbin/", "srv/", "sys/", "tmp/", "usr/", "var/"],
            "/home": ["administrator/", "minio-user/", "server-monitoring-&-db-sync/", "zoom-backup-hub/"]
          };
          const files = simulatedFS[dirKey] || [];
          const match = files.find(f => f.toLowerCase().startsWith(partialName.toLowerCase()));
          if (match) {
            setTerminalInput((prefix ? prefix + " " : "") + pathPrefix + match);
          }
        }
      }
    }
  };

  // 2. Cron actions
  const handleAddCron = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCronServerId || !newCronName || !newCronSchedule) {
      triggerNotification("error", "Semua data cron job wajib diisi.");
      return;
    }

    setActionLoading(true);
    try {
      await addCron({
        serverId: newCronServerId,
        name: newCronName,
        schedule: newCronSchedule
      });
      triggerNotification("success", `Cron job '${newCronName}' berhasil dijadwalkan.`);
      setIsAddCronOpen(false);
      setNewCronName("");
      loadAllData();
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  
  
  const handleScanRealServices = async () => {
    setIsScanningServices(true);
    try {
      const res = await fetch("/api/services/scan", { method: "POST" });
      const json = await res.json();
      if (json.services) {
        setServices(json.services);
        alert(`Berhasil memindai status service server via SSH! Ditemukan ${json.count} service.`);
      }
    } catch (e) {
      console.error(e);
      alert("Gagal memindai status service server.");
    } finally {
      setIsScanningServices(false);
    }
  };

  const handleScanRealCrons = async () => {
    setIsScanningCrons(true);
    try {
      const res = await fetch("/api/crons/scan", { method: "POST" });
      const json = await res.json();
      if (json.crons) {
        setCrons(json.crons);
        alert(json.count > 0 ? `Berhasil memindai crontab riil via SSH! Ditemukan ${json.count} cron job.` : "Berhasil memindai server SSH.");
      }
    } catch (e) {
      console.error(e);
      alert("Gagal memindai crontab riil.");
    } finally {
      setIsScanningCrons(false);
    }
  };

  const handleDeleteCronJob = async (id: string, name: string) => {
    if (!window.confirm(`Hapus cron job "${name}"?`)) return;
    try {
      const res = await fetch(`/api/crons/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.crons) {
        setCrons(json.crons);
      } else {
        setCrons(prev => prev.filter(c => c.id !== id));
      }
    } catch (e) {
      console.error(e);
      setCrons(prev => prev.filter(c => c.id !== id));
    }
  };

  const handleTriggerCron = async (id: string, name: string) => {
    try {
      await triggerCron(id);
      triggerNotification("success", `Simulasi eksekusi manual untuk cron '${name}' telah dimulai.`);
      loadAllData();
    } catch (err: any) {
      triggerNotification("error", err.message);
    }
  };



  // Helper calculations for dynamic SLA and Downtime/Uptime durations
  const formatMinutesToDuration = (mins: number) => {
    if (mins <= 0) return "0 menit";
    const days = Math.floor(mins / (24 * 60));
    const hours = Math.floor((mins % (24 * 60)) / 60);
    const minutes = Math.round(mins % 60);

    const result = [];
    if (days > 0) result.push(`${days} hari`);
    if (hours > 0) result.push(`${hours} jam`);
    if (minutes > 0 || result.length === 0) result.push(`${minutes} menit`);
    return result.join(" ");
  };

  // Calculate inclusive range of dates in minutes
  const getSelectedSlaTotalMinutes = () => {
    const start = new Date(selectedSlaStartDate);
    const end = new Date(selectedSlaEndDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return 14 * 24 * 60; // default 14 days
    }
    const diffMs = end.getTime() - start.getTime();
    const diffDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1);
    return diffDays * 24 * 60;
  };

  const slaTotalMinutes = getSelectedSlaTotalMinutes();

  // Helper to calculate total gross downtime in minutes for a server within selected SLA date range
  const getServerGrossDowntimeMinutes = useCallback((server: Server) => {
    const startRange = new Date(selectedSlaStartDate + "T00:00:00").getTime();
    const endRange = new Date(selectedSlaEndDate + "T23:59:59.999").getTime();

    // 1. Sum duration from recorded downtimeHistories for this server within selected date range
    let historyMins = 0;
    (downtimeHistories || []).forEach(dh => {
      if (dh.serverId === server.id || dh.ip === server.ip) {
        const dhStart = new Date(dh.startTime).getTime();
        const dhEnd = dh.endTime ? new Date(dh.endTime).getTime() : Date.now();

        // Check overlap with [startRange, endRange]
        if (!isNaN(dhStart) && !isNaN(dhEnd) && dhStart <= endRange && dhEnd >= startRange) {
          const overlapStart = Math.max(startRange, dhStart);
          const overlapEnd = Math.min(endRange, dhEnd);
          const overlapMs = Math.max(0, overlapEnd - overlapStart);
          historyMins += Math.round(overlapMs / 60000);
        }
      }
    });

    // 2. Add ongoing downtime if currently offline/warning and not already in downtimeHistories as ongoing
    let ongoingMins = 0;
    if (server.downSince && (server.status === 'offline' || server.status === 'warning')) {
      const hasOngoingHistory = (downtimeHistories || []).some(
        dh => (dh.serverId === server.id || dh.ip === server.ip) && dh.status === 'ongoing'
      );
      if (!hasOngoingHistory) {
        const downStart = new Date(server.downSince).getTime();
        const now = Date.now();
        if (!isNaN(downStart) && downStart <= endRange && now >= startRange) {
          const overlapStart = Math.max(startRange, downStart);
          const overlapEnd = Math.min(endRange, now);
          ongoingMins = Math.max(0, Math.round((overlapEnd - overlapStart) / 60000));
        }
      }
    }

    const totalCalculatedMins = historyMins + ongoingMins;

    // 3. Fallback: if no history/ongoing records exist but server.sla < 100, calculate from server.sla percentage
    if (totalCalculatedMins === 0 && server.sla < 100) {
      return Math.round(((100 - server.sla) / 100) * slaTotalMinutes);
    }

    return totalCalculatedMins;
  }, [downtimeHistories, selectedSlaStartDate, selectedSlaEndDate, slaTotalMinutes]);

  // Helper to calculate Gross SLA % for a server
  const getServerGrossSla = useCallback((server: Server) => {
    const grossDowntimeMinutes = getServerGrossDowntimeMinutes(server);
    const grossSlaPercent = Math.max(0, Math.min(100, ((slaTotalMinutes - grossDowntimeMinutes) / slaTotalMinutes) * 100));
    return parseFloat(grossSlaPercent.toFixed(3));
  }, [getServerGrossDowntimeMinutes, slaTotalMinutes]);

  // Helper to get Net SLA for a server (accounts for approved group/server downtime exclusions)
  const getServerNetSla = useCallback((server: Server) => {
    const grossDowntimeMinutes = getServerGrossDowntimeMinutes(server);
    if (grossDowntimeMinutes === 0) return 100;

    const approvedExList = exclusions.filter(ex => {
      if (ex.status !== "approved") return false;
      if (ex.serverId && ex.serverId !== "all") {
        return ex.serverId === server.id;
      }
      if (ex.groupName) {
        return ex.groupName === "all" || ex.groupName === server.group;
      }
      return false;
    });

    if (approvedExList.length === 0) {
      const grossSlaPercent = Math.max(0, Math.min(100, ((slaTotalMinutes - grossDowntimeMinutes) / slaTotalMinutes) * 100));
      return parseFloat(grossSlaPercent.toFixed(3));
    }

    const totalExcludedMinutes = approvedExList.reduce((acc, ex) => {
      if (ex.excludedMinutes && ex.excludedMinutes > 0) {
        return acc + ex.excludedMinutes;
      }
      if (ex.requestedSla !== undefined && ex.grossSla !== undefined && ex.requestedSla > ex.grossSla) {
        const exMins = ((ex.requestedSla - ex.grossSla) / 100) * slaTotalMinutes;
        return acc + exMins;
      }
      return acc;
    }, 0);

    const effectiveExcludedMinutes = Math.min(grossDowntimeMinutes, totalExcludedMinutes);
    const netDowntimeMinutes = Math.max(0, grossDowntimeMinutes - effectiveExcludedMinutes);
    const netSlaPercent = Math.max(0, Math.min(100, ((slaTotalMinutes - netDowntimeMinutes) / slaTotalMinutes) * 100));
    return parseFloat(netSlaPercent.toFixed(3));
  }, [exclusions, getServerGrossDowntimeMinutes, slaTotalMinutes]);

  // Helper to get total excluded downtime minutes for a server
  const getServerExcludedDowntimeMinutes = useCallback((server: Server) => {
    const grossDowntimeMinutes = getServerGrossDowntimeMinutes(server);
    if (grossDowntimeMinutes === 0) return 0;

    const approvedExList = exclusions.filter(ex => {
      if (ex.status !== "approved") return false;
      if (ex.serverId && ex.serverId !== "all") {
        return ex.serverId === server.id;
      }
      if (ex.groupName) {
        return ex.groupName === "all" || ex.groupName === server.group;
      }
      return false;
    });

    if (approvedExList.length === 0) return 0;

    const totalExcludedMinutes = approvedExList.reduce((acc, ex) => {
      if (ex.excludedMinutes && ex.excludedMinutes > 0) {
        return acc + ex.excludedMinutes;
      }
      if (ex.requestedSla !== undefined && ex.grossSla !== undefined && ex.requestedSla > ex.grossSla) {
        const exMins = ((ex.requestedSla - ex.grossSla) / 100) * slaTotalMinutes;
        return acc + exMins;
      }
      return acc;
    }, 0);

    return Math.min(grossDowntimeMinutes, Math.round(totalExcludedMinutes));
  }, [exclusions, getServerGrossDowntimeMinutes, slaTotalMinutes]);

  // Dynamic filter for SLA Report
  const filteredSlaServers = servers.filter(s => {
    if (s.isInactive) {
      return false; // Inactive nodes are excluded from SLA calculations
    }

    if (!selectedSlaGroups.includes("all") && !selectedSlaGroups.includes(s.group)) {
      return false;
    }

    return true;
  });

  const filteredAverageGrossSla = filteredSlaServers.length > 0
    ? parseFloat((filteredSlaServers.reduce((acc, s) => acc + getServerGrossSla(s), 0) / filteredSlaServers.length).toFixed(4))
    : 100.00;

  const filteredAverageNetSla = filteredSlaServers.length > 0
    ? parseFloat((filteredSlaServers.reduce((acc, s) => acc + getServerNetSla(s), 0) / filteredSlaServers.length).toFixed(4))
    : 100.00;

  // Let's set filteredAverageSla to use Net SLA
  const filteredAverageSla = parseFloat(filteredAverageNetSla.toFixed(2));

  const filteredAverageDowntimePercent = parseFloat((100 - filteredAverageSla).toFixed(2));
  const filteredAverageDowntimeMinutes = (filteredAverageDowntimePercent / 100) * slaTotalMinutes;

  // Group the filtered servers
  const groupedFilteredSlaServers: { [key: string]: Server[] } = {};
  filteredSlaServers.forEach(srv => {
    if (!groupedFilteredSlaServers[srv.group]) {
      groupedFilteredSlaServers[srv.group] = [];
    }
    groupedFilteredSlaServers[srv.group].push(srv);
  });



  // Filtered Overview servers based on sub-menu / dropdown selection (excluding NTI & UPS hardware)
  const overviewServers = useMemo(() => {
    if (overviewProtocolFilter === "zabbix") {
      return servers.filter(s => !isServerInactive(s) && (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent") && !isUpsServer(s) && !isNtiServer(s));
    }
    if (overviewProtocolFilter === "snmp") {
      return servers.filter(s => !isServerInactive(s) && s.monitoringType === "snmp" && !isUpsServer(s) && !isNtiServer(s));
    }
    if (overviewProtocolFilter === "ping") {
      return servers.filter(s => !isServerInactive(s) && (s.monitoringType === "ping" || (s.monitoringType as any) === "icmp_ping") && !isUpsServer(s) && !isNtiServer(s));
    }
    if (overviewProtocolFilter === "bermasalah") {
      return servers.filter(s => !isServerInactive(s) && checkServerOrServiceIssue(s) && !isUpsServer(s) && !isNtiServer(s));
    }
    if (overviewProtocolFilter === "inactive") {
      return servers.filter(s => isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
    }
    return servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
  }, [servers, overviewProtocolFilter, isUpsServer, isNtiServer]);

  // Hover state for interactive detailed heatmap popover
  const [heatmapHoverData, setHeatmapHoverData] = useState<{
    server: Server;
    x: number;
    y: number;
  } | null>(null);

  // Helper to calculate Weekly (Last 7 Days) SLA % for a server based on recorded downtime
  const getWeeklyServerSla = useCallback((server: Server) => {
    const WEEK_MINUTES = 7 * 24 * 60; // 10,080 minutes
    const now = Date.now();
    const startRange = now - 7 * 24 * 60 * 60 * 1000;
    const endRange = now;

    // 1. Sum duration from recorded downtimeHistories within the last 7 days
    let historyMins = 0;
    (downtimeHistories || []).forEach(dh => {
      if (dh.serverId === server.id || dh.ip === server.ip) {
        const dhStart = new Date(dh.startTime).getTime();
        const dhEnd = dh.endTime ? new Date(dh.endTime).getTime() : now;
        if (!isNaN(dhStart) && !isNaN(dhEnd) && dhStart <= endRange && dhEnd >= startRange) {
          const overlapStart = Math.max(startRange, dhStart);
          const overlapEnd = Math.min(endRange, dhEnd);
          const overlapMs = Math.max(0, overlapEnd - overlapStart);
          historyMins += Math.round(overlapMs / 60000);
        }
      }
    });

    // 2. Add ongoing downtime if currently offline/warning
    let ongoingMins = 0;
    if (server.downSince && (server.status === 'offline' || server.status === 'warning')) {
      const hasOngoingHistory = (downtimeHistories || []).some(
        dh => (dh.serverId === server.id || dh.ip === server.ip) && dh.status === 'ongoing'
      );
      if (!hasOngoingHistory) {
        const downStart = new Date(server.downSince).getTime();
        if (!isNaN(downStart) && downStart <= endRange && now >= startRange) {
          const overlapStart = Math.max(startRange, downStart);
          const overlapEnd = Math.min(endRange, now);
          ongoingMins = Math.max(0, Math.round((overlapEnd - overlapStart) / 60000));
        }
      }
    }

    const totalCalculatedMins = historyMins + ongoingMins;

    // Fallback: if downtime found, calculate weekly SLA %
    if (totalCalculatedMins > 0) {
      const weeklySla = Math.max(0, Math.min(100, ((WEEK_MINUTES - totalCalculatedMins) / WEEK_MINUTES) * 100));
      return parseFloat(weeklySla.toFixed(2));
    }

    // Fallback if server.sla is defined and less than 100 while server has issues
    if (server.sla !== undefined && server.sla < 100 && (server.status === 'offline' || server.status === 'warning')) {
      return server.sla;
    }

    return 100.00;
  }, [downtimeHistories]);

  const overviewAverageSla = useMemo(() => {
    if (overviewServers.length === 0) return "100.00";
    const sum = overviewServers.reduce((acc, s) => acc + getWeeklyServerSla(s), 0);
    return (sum / overviewServers.length).toFixed(2);
  }, [overviewServers, getWeeklyServerSla]);

  const overviewPingServers = useMemo(() => {
    return [...overviewServers.filter(s => (s.monitoringType === "ping" || (s.monitoringType as string) === "icmp_ping") && !s.isInactive)]
      .sort((a, b) => getServerStatusPriorityScore(a) - getServerStatusPriorityScore(b));
  }, [overviewServers]);

  const overviewSnmpServers = useMemo(() => {
    return [...overviewServers.filter(s => s.monitoringType === "snmp" && !s.isInactive)]
      .sort((a, b) => getServerStatusPriorityScore(a) - getServerStatusPriorityScore(b));
  }, [overviewServers]);

  const overviewZabbixServers = useMemo(() => {
    return [...overviewServers.filter(s => (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent") && !s.isInactive)]
      .sort((a, b) => getServerStatusPriorityScore(a) - getServerStatusPriorityScore(b));
  }, [overviewServers]);

  // Helper calculation for overall SLA and warning statuses
  const activeSlaServers = useMemo(() => servers.filter(s => !s.isInactive && !isUpsServer(s) && !isNtiServer(s)), [servers, isUpsServer, isNtiServer]);

  const averageSla = activeSlaServers.length > 0 
    ? parseFloat((activeSlaServers.reduce((acc, s) => acc + s.sla, 0) / activeSlaServers.length).toFixed(2)) 
    : 100.00;

  const averageNetSlaGlobal = activeSlaServers.length > 0
    ? parseFloat((activeSlaServers.reduce((acc, s) => acc + getServerNetSla(s), 0) / activeSlaServers.length).toFixed(2))
    : 100.00;

  const offlineServersCount = servers.filter(s => !s.isInactive && s.status === "offline" && !isUpsServer(s) && !isNtiServer(s)).length;
  const warningServersCount = servers.filter(s => !s.isInactive && checkServerOrServiceIssue(s) && s.status !== "offline" && !isUpsServer(s) && !isNtiServer(s)).length;
  const onlineServersCount = servers.filter(s => !s.isInactive && !checkServerOrServiceIssue(s) && !isUpsServer(s) && !isNtiServer(s)).length;

  // Get all IDs and IPs of registered Zabbix and SNMP protocol servers
  const zabbixSnmpServerIds = useMemo(() => new Set(
    servers
      .filter(s => s.monitoringType === "snmp" || s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent")
      .map(s => s.id)
  ), [servers]);

  const zabbixSnmpServerIps = useMemo(() => new Set(
    servers
      .filter(s => s.monitoringType === "snmp" || s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent")
      .map(s => s.ip)
  ), [servers]);


  const filteredSystemdServices = useMemo(() => {
    return systemdServices.filter(svc => {
      if (systemdCategoryFilter !== "all" && svc.category !== systemdCategoryFilter) return false;
      if (systemdServerFilter !== "all" && svc.serverId !== systemdServerFilter) return false;
      if (systemdSearchQuery.trim()) {
        const q = systemdSearchQuery.toLowerCase();
        const matchUnit = svc.unit.toLowerCase().includes(q);
        const matchDesc = svc.description.toLowerCase().includes(q);
        const matchSrv = svc.serverName.toLowerCase().includes(q) || svc.serverIp.toLowerCase().includes(q);
        const matchCat = svc.category.toLowerCase().includes(q);
        if (!matchUnit && !matchDesc && !matchSrv && !matchCat) return false;
      }
      return true;
    });
  }, [systemdServices, systemdCategoryFilter, systemdServerFilter, systemdSearchQuery]);

  const uniqueSystemdCategories = useMemo(() => {
    const set = new Set<string>();
    systemdServices.forEach(s => {
      if (s.category) set.add(s.category);
    });
    return Array.from(set).sort();
  }, [systemdServices]);

  // Filtered system logs (capturing all system, server, SSH, SNMP, Zabbix, Vector, & UPS logs)
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (!log) return false;
      const ip = log.ipAddress || "";
      const sName = log.serverName || "";
      const service = log.service || "";
      
      const isNtiLog = ip === "192.168.6.4" || 
                       sName.toLowerCase().includes("nti") || 
                       service.toLowerCase().includes("nti");
      if (isNtiLog) return false;

      const msg = (log.message || "").toLowerCase();
      const serverNameLower = sName.toLowerCase();
      const ipLower = ip.toLowerCase();
      const sourceLower = (log.logSource || "").toLowerCase();

      const query = (logSearchQuery || "").toLowerCase().trim();
      if (query) {
        const dateStr = log.timestamp ? new Date(log.timestamp).toLocaleString().toLowerCase() : "";
        const fullContent = `${msg} ${serverNameLower} ${ipLower} ${sourceLower} ${service.toLowerCase()} ${(log.level || "").toLowerCase()} ${log.id || ""} ${dateStr}`;
        
        const keywords = query.split(/\s+/).filter(Boolean);
        const matchesAllKeywords = keywords.every(kw => fullContent.includes(kw));
        if (!matchesAllKeywords) return false;
      }

      const matchesLevel = logFilterLevel === "all" ? true : log.level === logFilterLevel;
      if (!matchesLevel) return false;

      const matchesServer = logFilterServer === "all" ? true : (log.serverId === logFilterServer || log.ipAddress === logFilterServer);
      if (!matchesServer) return false;

      const matchesSource = logFilterSource === "all" ? true :
                            logFilterSource === "zabbix" ? (sourceLower.includes("zabbix") || service.toLowerCase().includes("zabbix") || msg.includes("zabbix")) :
                            logFilterSource === "snmp" ? (sourceLower.includes("snmp") || service.toLowerCase().includes("snmp") || msg.includes("snmp")) : true;
      return matchesSource;
    });
  }, [logs, logSearchQuery, logFilterLevel, logFilterServer, logFilterSource]);



  const handleSaveServerComment = async (serverId: string, comment: string) => {
    setActionLoading(true);
    try {
      await updateServerComment(serverId, comment);
      triggerNotification("success", "Incident / downtime note updated successfully.");
      setEditingServerCommentId(null);
      setServerCommentText("");
      loadAllData();
    } catch (err: any) {
      triggerNotification("error", err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const groupedServers = useMemo(() => {
    const map: Record<string, Server[]> = {};
    groups.forEach(g => {
      map[g.name] = [];
    });
    servers.filter(srv => !srv.isInactive).forEach(srv => {
      const gName = srv.group || "Unassigned";
      if (!map[gName]) {
        map[gName] = [];
      }
      map[gName].push(srv);
    });
    return map;
  }, [groups, servers]);

  const monthlySlaData = [
    { name: "Feb", "Database Cluster": 99.92, "Web Gateway": 99.72, "Development": 99.85, "Global Avg": 99.82 },
    { name: "Mar", "Database Cluster": 99.95, "Web Gateway": 99.81, "Development": 99.90, "Global Avg": 99.88 },
    { name: "Apr", "Database Cluster": 99.89, "Web Gateway": 99.65, "Development": 99.78, "Global Avg": 99.75 },
    { name: "May", "Database Cluster": 99.98, "Web Gateway": 99.84, "Development": 99.92, "Global Avg": 99.91 },
    { name: "Jun", "Database Cluster": 99.94, "Web Gateway": 99.75, "Development": 99.86, "Global Avg": 99.84 },
    { 
      name: "Jul", 
      "Database Cluster": Number((slaReport.find(r => r.groupName === "Database Cluster")?.averageSla || 99.93).toFixed(2)), 
      "Web Gateway": Number((slaReport.find(r => r.groupName === "Web Gateway")?.averageSla || 98.78).toFixed(2)), 
      "Development": Number((slaReport.find(r => r.groupName === "Development")?.averageSla || 99.99).toFixed(2)), 
      "Global Avg": Number(averageSla.toFixed(2)) 
    },
  ];

  const dailySlaData = React.useMemo(() => {
    return getDailySLATrendData(slaReport, averageSla);
  }, [slaReport, averageSla]);

  const activeFullSlaData = slaChartPeriod === "monthly" ? monthlySlaData : dailySlaData;

  const visibleSlaData = React.useMemo(() => {
    if (!zoomLeft || !zoomRight) return activeFullSlaData;
    const idx1 = activeFullSlaData.findIndex(d => d.name === zoomLeft);
    const idx2 = activeFullSlaData.findIndex(d => d.name === zoomRight);
    if (idx1 === -1 || idx2 === -1) return activeFullSlaData;
    const start = Math.min(idx1, idx2);
    const end = Math.max(idx1, idx2);
    return activeFullSlaData.slice(start, end + 1);
  }, [activeFullSlaData, zoomLeft, zoomRight]);

  if (!currentUser) {
    const isLoginId = systemSettings?.general?.language 
      ? systemSettings.general.language === "id" 
      : currentLanguage === "id";

    return (
      <div className="min-h-screen bg-[#0a0a0b] text-slate-200 flex items-center justify-center font-sans overflow-x-hidden antialiased p-4 relative">
        {/* Background glow graphics */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none"></div>

        <div className="login-card-container w-full max-w-md bg-[#141416]/80 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-8 shadow-2xl relative z-10">
          {/* Quick Language & Theme Toggle on Login Screen */}
          <div className="absolute top-6 right-6 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="login-lang-toggle px-2.5 py-2 bg-slate-900/80 hover:bg-slate-800 rounded-xl border border-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 shadow-sm text-xs font-bold"
              title={isLoginId ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
            >
              <Globe className="w-3.5 h-3.5 text-indigo-400" />
              <span>{isLoginId ? "ID" : "EN"}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="login-theme-toggle p-2.5 bg-slate-900/80 hover:bg-slate-800 rounded-xl border border-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer flex items-center justify-center shadow-sm"
              title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>
          </div>

          <div className="flex flex-col items-center text-center mb-8">
            <div className={`w-28 h-28 sm:w-32 sm:h-32 rounded-3xl flex items-center justify-center mb-4 overflow-hidden ${
              systemSettings?.general?.logoUrl 
                ? "bg-transparent border-0 shadow-none p-0" 
                : "bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 shadow-xl shadow-blue-500/30 border border-blue-400/30 p-3"
            }`}>
              {systemSettings?.general?.logoUrl ? (
                <img 
                  src={systemSettings.general.logoUrl} 
                  alt="Logo" 
                  className="w-full h-full object-contain"
                />
              ) : (
                <ShieldCheck className="w-16 h-16 text-white" />
              )}
            </div>
            <h1 className="login-title text-2xl font-black text-white tracking-tight leading-tight">
              {systemSettings?.general?.systemName || "ServerGuard"}
            </h1>
            <p 
              className="login-subtitle text-xs mt-1 uppercase font-mono tracking-widest font-semibold"
              style={{ color: theme === "light" ? "#000000" : "#ffffff" }}
            >
              {systemSettings?.general?.systemTagline || systemSettings?.general?.departmentName || "Enterprise Monitoring Suite"}
            </p>
          </div>

          {loginError && (
            <div className="mb-5 text-rose-500 dark:text-rose-400 text-sm font-semibold flex items-center gap-2 px-1">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>
                {isLoginId 
                  ? (loginError.toLowerCase().includes("invalid") || loginError.toLowerCase().includes("password salah") || loginError.toLowerCase().includes("username atau")
                      ? "Username atau password salah"
                      : loginError)
                  : (loginError.toLowerCase().includes("salah") || loginError.toLowerCase().includes("tidak ditemukan")
                      ? "Invalid username or password"
                      : loginError)}
              </span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            {!is2faRequired ? (
              <>
                <div>
                  <label className="login-label block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    {isLoginId ? "Username" : "Username"}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder={isLoginId ? "Masukkan username Anda" : "Enter your username"}
                      value={loginUsernameInput}
                      onChange={(e) => setLoginUsernameInput(e.target.value)}
                      className="login-input w-full bg-[#1b1b1f] border border-slate-800 rounded-2xl py-3.5 px-4 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm transition-all"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="login-label block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    {isLoginId ? "Password" : "Password"}
                  </label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={loginPasswordInput}
                    onChange={(e) => setLoginPasswordInput(e.target.value)}
                    className="login-input w-full bg-[#1b1b1f] border border-slate-800 rounded-2xl py-3.5 px-4 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm transition-all"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-center">
                  <div className="w-10 h-10 mx-auto mb-2 bg-indigo-500/20 text-indigo-400 rounded-xl flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-white">
                    {isLoginId ? "Two-Factor Authentication (2FA)" : "Two-Factor Authentication (2FA)"}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {isLoginId ? (
                      <>Masukkan 6 digit kode OTP dari aplikasi <strong>Google Authenticator</strong> untuk akun <span className="text-white font-mono">{loginUsernameInput}</span></>
                    ) : (
                      <>Enter the 6-digit OTP code from <strong>Google Authenticator</strong> for account <span className="text-white font-mono">{loginUsernameInput}</span></>
                    )}
                  </div>
                </div>

                <div>
                  <label className="login-label block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    {isLoginId ? "Kode OTP Authenticator" : "Authenticator OTP Code"}
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={login2faTokenInput}
                    onChange={(e) => setLogin2faTokenInput(e.target.value.replace(/\D/g, ""))}
                    autoFocus
                    className="w-full text-center tracking-[0.4em] font-mono text-2xl py-3.5 px-4 bg-[#1b1b1f] border border-indigo-500 rounded-2xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIs2faRequired(false);
                    setLogin2faTokenInput("");
                    setLoginError(null);
                  }}
                  className="text-xs text-slate-400 hover:text-white underline block text-center w-full"
                >
                  {isLoginId ? "← Kembali ke Input Username & Password" : "← Back to Username & Password"}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="login-submit-btn w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-indigo-500 hover:bg-indigo-600 active:scale-[0.98] text-white rounded-2xl font-semibold text-sm transition-all shadow-lg shadow-indigo-500/20 cursor-pointer disabled:opacity-50"
            >
              {isLoggingIn ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>
                    {is2faRequired 
                      ? (isLoginId ? "Memverifikasi OTP..." : "Verifying OTP...") 
                      : (isLoginId ? "Sedang Masuk..." : "Authenticating...")}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {is2faRequired 
                      ? (isLoginId ? "Verifikasi & Masuk Dashboard" : "Verify & Sign In") 
                      : (isLoginId ? "Masuk ke Dashboard" : "Sign In to Dashboard")}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Public Guest Login Button */}
          <div className="mt-4 pt-4 border-t border-slate-800/80 text-center">
            <button
              type="button"
              onClick={handleGuestLogin}
              className="login-guest-btn w-full flex items-center justify-center py-2.5 px-4 text-slate-500 hover:text-[#1e40af] dark:text-slate-400 dark:hover:text-blue-400 font-semibold text-sm transition-colors cursor-pointer"
            >
              <span>{isLoginId ? "Lanjutkan sebagai Tamu" : "Continue as Guest"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Guest Mode View check
  if (currentUser.role === "guest") {
    return (
      <GuestDashboardView
        servers={servers}
        currentUser={currentUser}
        onLogout={handleLogout}
        currentLanguage={currentLanguage}
        theme={theme}
        downtimeHistories={downtimeHistories}
        systemSettings={systemSettings}
      />
    );
  }

  return (
    <div id="app-root" className="h-screen bg-[#0a0a0b] text-slate-200 flex flex-col md:flex-row font-sans overflow-hidden antialiased selection:bg-blue-500 selection:text-white print:h-auto print:overflow-visible print:block print:bg-white print:text-slate-900">
      {/* SIDEBAR NAVIGATION - Collapsible / Hideable Sidebar */}
      <aside className={`h-full bg-[#0d1117] border-b md:border-b-0 md:border-r border-slate-800/80 flex flex-col shrink-0 z-20 no-print transition-all duration-300 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 ${
        isSidebarCollapsed ? "w-full md:w-20 xl:w-20 p-3" : "w-full md:w-60 xl:w-64 p-4 xl:p-5"
      }`}>
        {/* Sidebar Header: Centered Logo & System Tagline / Subtitle */}
        <div className={`relative flex flex-col items-center mb-6 pb-4 border-b border-slate-800/80 ${isSidebarCollapsed ? "justify-center" : ""}`}>
          {/* Collapse / Expand Toggle Button */}
          {!isSidebarCollapsed ? (
            <button
              onClick={toggleSidebarCollapse}
              className="absolute top-0 right-0 p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-lg transition-all cursor-pointer z-10"
              title="Collapse Sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={toggleSidebarCollapse}
              className="mb-3 p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-lg transition-all cursor-pointer"
              title="Expand Sidebar"
            >
              <PanelLeftOpen className="w-4 h-4 text-blue-400" />
            </button>
          )}

          {/* Logo Paling Atas Tengah */}
          <div className={`${isSidebarCollapsed ? "w-13 h-13 min-w-[52px] h-[52px]" : "w-24 h-24 sm:w-28 sm:h-28 min-w-[96px]"} rounded-2xl flex items-center justify-center shrink-0 overflow-hidden transition-all duration-200 ${
            systemSettings?.general?.logoUrl 
              ? "bg-transparent border-0 shadow-none p-0" 
              : "bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 shadow-xl shadow-blue-500/30 border border-blue-400/30 p-2.5"
          }`}>
            {systemSettings?.general?.logoUrl ? (
              <img 
                src={systemSettings.general.logoUrl} 
                alt="Logo" 
                className="w-full h-full object-contain"
              />
            ) : (
              <ShieldCheck className={`${isSidebarCollapsed ? "w-8 h-8" : "w-14 h-14 sm:w-16 sm:h-16"} text-white`} />
            )}
          </div>

          {/* System Name & Application Tagline / Subtitle di Bawah Logo */}
          {!isSidebarCollapsed && (
            <div className="text-center mt-2.5 px-1 max-w-full w-full">
              <span className="text-sm font-black tracking-tight text-white block leading-tight truncate">
                {systemSettings?.general?.systemName || "ServerGuard"}
              </span>
              <span 
                className="text-[10px] font-mono tracking-wider uppercase font-bold block mt-1 leading-snug break-words"
                style={{ color: theme === "light" ? "#000000" : "#ffffff" }}
              >
                {systemSettings?.general?.systemTagline || t("nav_enterprise_monitor", "Enterprise Monitor")}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1.5 flex-1">
          {/* CATEGORY 1: MAIN DASHBOARDS */}
          <div className="flex flex-col">
            <button 
              id="nav-btn-overview"
              onClick={() => {
                navigateTab("overview");
                setIsOverviewSubMenuOpen(prev => !prev);
              }}
              title={t("nav_overview", "Overview")}
              className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "justify-between p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
                activeTab === "overview" 
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold" 
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <Layers className={`w-4 h-4 shrink-0 ${activeTab === "overview" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                {!isSidebarCollapsed && <span>{t("nav_overview", "Overview")}</span>}
              </div>
              {!isSidebarCollapsed && (
                <div className="flex items-center gap-2">
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOverviewSubMenuOpen ? 'rotate-180' : ''} ${activeTab === "overview" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                </div>
              )}
            </button>

            {/* Sub Menu Dropdown under Overview */}
            {isOverviewSubMenuOpen && !isSidebarCollapsed && (
              <div className="ml-4 mt-1 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1 py-1">
                <button
                  onClick={() => {
                    navigateTab("overview");
                    setOverviewProtocolFilter("all");
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "overview" && overviewProtocolFilter === "all"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "overview" && overviewProtocolFilter === "all" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                  <span>{t("filter_all", "All Protocols")}</span>
                </button>

                <button
                  onClick={() => {
                    navigateTab("overview");
                    setOverviewProtocolFilter("zabbix");
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "overview" && overviewProtocolFilter === "zabbix"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "overview" && overviewProtocolFilter === "zabbix" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>Zabbix Agent</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    navigateTab("overview");
                    setOverviewProtocolFilter("snmp");
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "overview" && overviewProtocolFilter === "snmp"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "overview" && overviewProtocolFilter === "snmp" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>SNMP Traps / v2c</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    navigateTab("overview");
                    setOverviewProtocolFilter("ping");
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "overview" && overviewProtocolFilter === "ping"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "overview" && overviewProtocolFilter === "ping" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>ICMP Ping</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* CATEGORY 2: SERVER NODES & PROTOCOLS */}
          <button 
            id="nav-btn-servers"
            onClick={() => {
              navigateTab("servers", "all");
              setNodeProtocolFilter("all");
            }}
            title={t("nav_servers", "Servers Management")}
            className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
              activeTab === "servers" 
                ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold" 
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
            }`}
          >
            <ServerIcon className={`w-4 h-4 shrink-0 ${activeTab === "servers" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
            {!isSidebarCollapsed && <span>{t("nav_servers", "Servers Management")}</span>}
          </button>

          {/* CATEGORY 3: SENSORS & POWER INFRASTRUCTURE */}
          <div>
            <button
              id="nav-btn-nti-ups-parent"
              onClick={() => {
                setIsNtiUpsSubMenuOpen(!isNtiUpsSubMenuOpen);
                if (!isNtiUpsSubMenuOpen && activeTab !== "nti" && activeTab !== "ups") {
                  navigateTab("nti");
                }
              }}
              title="NTI & UPS"
              className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "justify-between p-3"} rounded-xl transition-all font-semibold text-sm text-left cursor-pointer ${
                activeTab === "nti" || activeTab === "ups"
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <Thermometer className={`w-4 h-4 shrink-0 ${(activeTab === "nti" || activeTab === "ups") ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                {!isSidebarCollapsed && <span>{t("nav_cat_sensors", "NTI & UPS")}</span>}
              </div>
              {!isSidebarCollapsed && <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isNtiUpsSubMenuOpen ? 'rotate-180' : ''} ${(activeTab === "nti" || activeTab === "ups") ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />}
            </button>

            {/* Sub Menu Dropdown under NTI & UPS */}
            {isNtiUpsSubMenuOpen && !isSidebarCollapsed && (
              <div className="ml-4 mt-1 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1 py-1">
                <button
                  id="nav-btn-nti"
                  onClick={() => navigateTab("nti")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "nti"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "nti" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_nti", "NTI Enviromux Monitor")}</span>
                  </div>
                  <span className="text-[9px] font-mono text-slate-400">
                    E-16D
                  </span>
                </button>

                <button
                  id="nav-btn-ups"
                  onClick={() => navigateTab("ups")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "ups"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "ups" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_ups", "UPS Power Monitor")}</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* CATEGORY 4: NETWORK & BANDWIDTH */}
          <button 
            id="nav-btn-bandwidth"
            onClick={() => navigateTab("bandwidth")}
            title={t("nav_bandwidth", "Bandwidth Speedtest")}
            className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
              activeTab === "bandwidth" 
                ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold" 
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
            }`}
          >
            <Activity className={`w-4 h-4 shrink-0 ${activeTab === "bandwidth" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
            {!isSidebarCollapsed && <span>{t("nav_bandwidth", "Bandwidth Speedtest")}</span>}
          </button>

          {/* CATEGORY 5: INFRASTRUCTURE & LOGS */}
          <div>
            <button
              id="nav-btn-logs-crons-parent"
              onClick={() => {
                setIsLogsCronSubMenuOpen(!isLogsCronSubMenuOpen);
                if (!isLogsCronSubMenuOpen && activeTab !== "logs" && activeTab !== "crons" && activeTab !== "list_server" && activeTab !== "services" && activeTab !== "db_queries" && activeTab !== "synthetic_http") {
                  navigateTab("logs");
                }
              }}
              title="System Log"
              className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "justify-between p-3"} rounded-xl transition-all font-semibold text-sm text-left cursor-pointer ${
                activeTab === "logs" || activeTab === "crons" || activeTab === "list_server" || activeTab === "services" || activeTab === "db_queries" || activeTab === "synthetic_http"
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <Terminal className={`w-4 h-4 shrink-0 ${(activeTab === "logs" || activeTab === "crons" || activeTab === "list_server" || activeTab === "services" || activeTab === "db_queries" || activeTab === "synthetic_http") ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                {!isSidebarCollapsed && <span>{t("nav_cat_logs", "System Log & Services")}</span>}
              </div>
              {!isSidebarCollapsed && <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isLogsCronSubMenuOpen ? 'rotate-180' : ''} ${(activeTab === "logs" || activeTab === "crons" || activeTab === "list_server" || activeTab === "services" || activeTab === "db_queries" || activeTab === "synthetic_http") ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />}
            </button>

            {/* Sub Menu Dropdown under System Log & Cron */}
            {isLogsCronSubMenuOpen && !isSidebarCollapsed && (
              <div className="ml-4 mt-1 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1 py-1">
                <button
                  id="nav-btn-list-server"
                  onClick={() => navigateTab("list_server")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "list_server"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "list_server" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_inventory", "Server Inventory")}</span>
                  </div>
                </button>

                <button
                  id="nav-btn-logs"
                  onClick={() => navigateTab("logs")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "logs"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "logs" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_logs", "System Log Stream")}</span>
                  </div>
                </button>

                <button
                  id="nav-btn-crons"
                  onClick={() => navigateTab("crons")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "crons"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "crons" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_cron", "Cron Task Monitor")}</span>
                  </div>
                </button>

                <button
                  id="nav-btn-services"
                  onClick={() => navigateTab("services")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "services"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "services" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_services", "Service Monitor")}</span>
                  </div>
                </button>

                <button
                  id="nav-btn-db-queries"
                  onClick={() => navigateTab("db_queries")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "db_queries"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeTab === "db_queries" ? "bg-slate-700 dark:bg-slate-300" : "bg-slate-400"}`}></div>
                    <span>{t("nav_db_queries", "Monitor Query Database")}</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* CATEGORY 6: GOVERNANCE & AUDITING */}
          <div>
            <button
              id="nav-btn-sla-parent"
              onClick={() => {
                setIsSlaSubMenuOpen(!isSlaSubMenuOpen);
                if (!isSlaSubMenuOpen && activeTab !== "sla" && activeTab !== "resource_report" && activeTab !== "exclusions" && activeTab !== "audit" && activeTab !== "security_audit") {
                  navigateTab("sla");
                }
              }}
              title="Reports & SLA"
              className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "justify-between p-3"} rounded-xl transition-all font-semibold text-sm text-left cursor-pointer ${
                activeTab === "sla" || activeTab === "resource_report" || activeTab === "exclusions" || activeTab === "audit" || activeTab === "security_audit"
                  ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className={`w-4 h-4 shrink-0 ${(activeTab === "sla" || activeTab === "resource_report" || activeTab === "exclusions" || activeTab === "audit" || activeTab === "security_audit") ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                {!isSidebarCollapsed && <span>{t("nav_sla", "SLA Availability Report")}</span>}
              </div>
              {!isSidebarCollapsed && <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isSlaSubMenuOpen ? 'rotate-180' : ''} ${(activeTab === "sla" || activeTab === "resource_report" || activeTab === "exclusions" || activeTab === "audit" || activeTab === "security_audit") ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />}
            </button>

            {/* Sub Menu Dropdown under SLA */}
            {isSlaSubMenuOpen && !isSidebarCollapsed && (
              <div className="ml-4 mt-1 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1 py-1">
                <button
                  id="nav-btn-sla"
                  onClick={() => navigateTab("sla")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "sla"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText className={`w-3.5 h-3.5 shrink-0 ${activeTab === "sla" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                    <span>{t("nav_sla_group", "SLA Group Report")}</span>
                  </div>
                </button>

                <button
                  id="nav-btn-resource-report"
                  onClick={() => navigateTab("resource_report")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "resource_report"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <BarChart3 className={`w-3.5 h-3.5 shrink-0 ${activeTab === "resource_report" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                    <span>{t("nav_resource_report", "Laporan Resource Monitoring")}</span>
                  </div>
                </button>

                <button
                  id="nav-btn-exclusions"
                  onClick={() => navigateTab("exclusions")}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                    activeTab === "exclusions"
                      ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${activeTab === "exclusions" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                    <span>{t("nav_exclusions", "SLA Exclusions (Approval)")}</span>
                  </div>
                </button>

                {currentUser?.role === "super_admin" && (
                  <button
                    id="nav-btn-audit"
                    onClick={() => navigateTab("audit")}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                      activeTab === "audit"
                        ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <History className={`w-3.5 h-3.5 shrink-0 ${activeTab === "audit" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                      <span>{t("nav_audit", "Audit Logs")}</span>
                    </div>
                  </button>
                )}

                {currentUser?.role === "super_admin" && (
                  <button
                    id="nav-btn-security-audit"
                    onClick={() => navigateTab("security_audit")}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                      activeTab === "security_audit"
                        ? "text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800/80 font-bold"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/30"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Shield className={`w-3.5 h-3.5 shrink-0 ${activeTab === "security_audit" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                      <span>{t("nav_security_shield", "Security Shield & 2FA")}</span>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

              {currentUser?.role === "super_admin" && (
                <button 
                  id="nav-btn-users"
                  onClick={() => navigateTab("users")}
                  title={t("nav_users", "User Management")}
                  className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
                    activeTab === "users" 
                      ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold" 
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <Users className={`w-4 h-4 shrink-0 ${activeTab === "users" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                  {!isSidebarCollapsed && <span>{t("nav_users", "User Management")}</span>}
                </button>
              )}

              {currentUser && (
                <button 
                  id="nav-btn-groups"
                  onClick={() => navigateTab("groups")}
                  title={t("nav_groups", "Cluster Groups")}
                  className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
                    activeTab === "groups" 
                      ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold" 
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <Layers className={`w-4 h-4 shrink-0 ${activeTab === "groups" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                  {!isSidebarCollapsed && <span>{t("nav_groups", "Cluster Groups")}</span>}
                </button>
              )}

              <button 
                id="nav-btn-downtime-history"
                onClick={() => navigateTab("downtime_history")}
                title={t("nav_downtime", "Downtime Incident History")}
                className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
                  activeTab === "downtime_history" 
                    ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold" 
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
                }`}
              >
                <History className={`w-4 h-4 shrink-0 ${activeTab === "downtime_history" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                {!isSidebarCollapsed && <span>{t("nav_downtime", "Downtime Incident History")}</span>}
              </button>

              {currentUser?.role === "super_admin" && (
                <button 
                  id="nav-btn-guest-mode"
                  onClick={() => navigateTab("guest_mode")}
                  title="Public Guest Mode"
                  className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
                    activeTab === "guest_mode"
                      ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <Eye className={`w-4 h-4 shrink-0 ${activeTab === "guest_mode" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                  {!isSidebarCollapsed && <span>Public Guest Mode</span>}
                </button>
              )}

              {(currentUser?.role === "super_admin" || currentUser?.role === "admin") && (
                <button 
                  id="nav-btn-settings"
                  onClick={() => navigateTab("settings")}
                  title={t("nav_settings", "System Settings")}
                  className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center p-3" : "gap-3 p-3"} rounded-xl transition-all font-semibold text-sm text-left ${
                    activeTab === "settings"
                      ? "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <Settings className={`w-4 h-4 shrink-0 ${activeTab === "settings" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`} />
                  {!isSidebarCollapsed && <span>{t("nav_settings", "System Settings")}</span>}
                </button>
              )}
            </div>

        {/* User Profile Info & Logout */}
        {currentUser && (
          <div className="mt-6 pt-5 border-t border-slate-800/80">
            {isSidebarCollapsed ? (
              <div className="flex flex-col items-center gap-3 p-2 bg-slate-900/60 border border-slate-800 rounded-2xl">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600/20 to-sky-500/20 border border-blue-500/30 flex items-center justify-center font-bold text-blue-400 shrink-0 uppercase text-xs" title={`${currentUser.name} (${currentUser.role})`}>
                  {currentUser.name.charAt(0)}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-sidebar-logout p-2 bg-transparent hover:bg-rose-500/10 active:scale-[0.98] !text-rose-600 dark:!text-rose-400 rounded-xl transition-all font-semibold border border-rose-500/25 cursor-pointer shadow-sm"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4 !text-rose-600 dark:!text-rose-400" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3.5 p-3.5 bg-slate-900/60 border border-slate-800 rounded-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600/20 to-sky-500/20 border border-blue-500/30 flex items-center justify-center font-bold text-blue-400 shrink-0 uppercase text-sm">
                    {currentUser.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-white block truncate leading-snug">{currentUser.name}</span>
                    <span className="text-[10px] text-slate-500 block truncate leading-none mt-0.5">{currentUser.email}</span>
                    <div className="inline-flex items-center mt-1.5 px-2 py-0.5 rounded-md text-[9px] font-semibold font-mono tracking-wide uppercase bg-transparent text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      {currentUser.role === "super_admin" ? "SUPER ADMIN" : currentUser.role} - {currentUser.jabatan === "kasub" ? "Sub-Division Head" : currentUser.jabatan === "staf" ? "Staff" : currentUser.jabatan}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 pt-0.5 font-sans">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIs2faModalOpen(true)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl transition-all font-semibold text-[11px] border cursor-pointer shadow-sm bg-transparent ${
                        currentUser.twoFactorEnabled
                          ? "hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                          : "hover:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25"
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{currentUser.twoFactorEnabled ? "2FA (Aktif)" : "Setup 2FA"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setChangePassCurrent("");
                        setChangePassNew("");
                        setChangePassConfirm("");
                        setIsChangePassOpen(true);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 bg-transparent hover:bg-blue-500/10 active:scale-[0.98] text-blue-600 dark:text-blue-400 rounded-xl transition-all font-semibold text-[11px] border border-blue-500/25 cursor-pointer shadow-sm"
                    >
                      <Key className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>{currentLanguage === "id" ? "Password" : "Password"}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn-sidebar-logout w-full flex items-center justify-center gap-1.5 py-2 px-2 bg-transparent hover:bg-rose-500/10 active:scale-[0.98] !text-rose-600 dark:!text-rose-400 hover:!text-rose-500 rounded-xl transition-all font-bold text-[11px] border border-rose-500/30 cursor-pointer shadow-sm"
                  >
                    <LogOut className="w-3.5 h-3.5 !text-rose-600 dark:!text-rose-400" />
                    <span className="!text-rose-600 dark:!text-rose-400 font-bold">{t("nav_logout", "Logout")}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 p-4 md:p-5 lg:p-6 flex flex-col gap-5 w-full min-w-0 overflow-y-auto no-print">
        
        {/* HEADER AREA */}
        <header className="flex flex-row justify-end items-center gap-3 pb-1 border-b-0 w-full">

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Maintenance Windows Button */}
            <button
              type="button"
              onClick={() => setIsMaintenanceModalOpen(true)}
              className="px-2.5 py-1.5 text-slate-400 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
              title={t("nav_maintenance", "Maintenance Windows")}
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{t("nav_maintenance", "Maintenance")}</span>
            </button>

            {/* Theme Toggle Button (Dark / Light Mode) */}
            <button
              type="button"
              id="theme-toggle-btn"
              onClick={toggleTheme}
              className="p-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
              title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>

            {/* Quick Language Toggle Button (ID / EN) */}
            <button
              type="button"
              id="lang-toggle-btn"
              onClick={handleToggleLanguage}
              className="px-2 py-1.5 text-slate-400 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
              title={currentLanguage === "id" ? "Ganti ke Bahasa Inggris" : "Switch to Indonesian"}
            >
              <Globe className="w-3.5 h-3.5 text-indigo-400" />
              <span className="font-bold uppercase tracking-wider">{currentLanguage === "id" ? "ID" : "EN"}</span>
            </button>


            {/* Notification Bell Center */}
            <div className="relative no-print" ref={notifRef}>
              <button
                type="button"
                onClick={() => setIsNotifOpen(!isNotifOpen)}
                className="notif-bell-btn relative p-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                title="Notifications & Event Alerts"
              >
                <Bell className={`w-4 h-4 ${notifications.filter(n => !n.read).length > 0 ? "text-rose-400" : ""}`} />
                {notifications.filter(n => !n.read).length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[10px] font-extrabold min-w-[18px] h-[18px] px-1.5 rounded-full flex items-center justify-center font-mono shadow-md shadow-rose-500/40 border border-rose-400">
                    {notifications.filter(n => !n.read).length > 99 ? "99+" : notifications.filter(n => !n.read).length}
                  </span>
                )}
              </button>

              {/* Notification Popover Menu */}
              {isNotifOpen && (
                <div className="notif-dropdown-menu absolute right-0 mt-2 w-80 sm:w-96 bg-[#141416] border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden font-sans">
                  <div className="notif-dropdown-header p-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-bold text-white">{t("notif_center_title", "Notifications & Event Alerts")}</span>
                      {notifications.filter(n => !n.read).length > 0 && (
                        <span className="bg-indigo-500/20 text-indigo-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-indigo-500/30 font-mono">
                          {notifications.filter(n => !n.read).length} {t("notif_new", "New")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReadNotifIds(prev => Array.from(new Set([...prev, ...notifications.map(n => n.id)])))}
                        className="text-[10px] text-slate-400 hover:text-white font-medium cursor-pointer transition-colors"
                      >
                        {t("notif_mark_read", "Mark as Read")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEventNotifications([]);
                          setClearedNotifIds(prev => Array.from(new Set([...prev, ...notifications.map(n => n.id)])));
                          triggerNotification("success", t("notif_all_cleared", "All event notifications have been cleared."));
                        }}
                        className="text-[10px] text-rose-400 hover:text-rose-300 font-semibold cursor-pointer transition-colors"
                      >
                        {t("notif_clear_all", "Clear All")}
                      </button>
                    </div>
                  </div>

                  {/* Notifications List */}
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
                    {notifications
                      .map(n => (
                        <div
                          key={n.id}
                          onClick={() => setReadNotifIds(prev => Array.from(new Set([...prev, n.id])))}
                          className={`p-3 transition-colors cursor-pointer hover:bg-slate-900/50 flex gap-3 group relative ${
                            !n.read ? 'bg-indigo-500/5 border-l-2 border-indigo-500' : 'opacity-80'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {n.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-400" />}
                            {n.type === 'warning' && <AlertCircle className="w-4 h-4 text-amber-400" />}
                            {n.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                            {n.type === 'info' && <Info className="w-4 h-4 text-indigo-400" />}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="text-xs font-bold text-white truncate">{n.title}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[9px] text-slate-500 font-mono">
                                  {new Date(n.timestamp).toLocaleTimeString(currentLanguage === "id" ? "id-ID" : "en-US", { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setClearedNotifIds(prev => [...prev, n.id]);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-all cursor-pointer"
                                  title={t("notif_dismiss", "Dismiss Notification")}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">{n.message}</p>
                          </div>
                        </div>
                      ))}

                    {notifications.length === 0 && (
                      <div className="py-8 text-center text-xs text-slate-500 italic">
                        {t("notif_empty", "No event notifications at this time.")}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Badge (Right Aligned in Header) */}
            {currentUser && (
              <div className="user-profile-header-pill flex items-center gap-2 px-2 py-1 text-xs text-slate-300 font-medium no-print">
                <span className="font-semibold text-white">{currentUser.name}</span>
                <span className="text-[10px] font-mono uppercase font-bold text-blue-500 dark:text-blue-400">
                  {currentUser.role === "super_admin" ? "SUPER ADMIN" : currentUser.role}
                </span>
                <button
                  onClick={handleLogout}
                  className="ml-2 flex items-center gap-1 text-rose-500 hover:text-rose-400 hover:underline transition-all cursor-pointer font-bold text-xs"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            )}

            {/* Action Buttons depending on the page context */}

            {(activeTab === "servers" || activeTab === "list_server") && (
              <button
                id="add-server-top-btn"
                onClick={() => {
                  setIsAddServerOpen(true);
                  if (uniqueGroups.length > 0) {
                    setNewServerGroup(uniqueGroups[0]);
                  } else {
                    setNewServerGroup("");
                  }
                }}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 font-semibold text-sm shadow-lg shadow-indigo-500/20 cursor-pointer transition-all hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                Add New Server
              </button>
            )}






          </div>
        </header>

        {/* BANNERS FOR ERROR OR SUCCESS MESSAGE */}
        {errorMsg && (
          <div id="error-banner" className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl flex items-center gap-3">
            <XCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm">{errorMsg}</p>
          </div>
        )}


        {successMsg && (
          <div id="success-banner" className="py-1 px-0.5 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
            <p>{successMsg}</p>
          </div>
        )}

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <RefreshCw className="w-12 h-12 text-indigo-500 animate-spin mb-4" />
            <p className="text-slate-400">Connecting to ServerGuard monitoring engine...</p>
          </div>
        ) : (
          <>
            {/* TAB CONTENT: OVERVIEW */}
            {activeTab === "overview" && (
              <div id="tab-overview-content" className="grid grid-cols-12 gap-6">
                {overviewProtocolFilter === "zabbix" ? (
                  <ZabbixAgentDashboard
                    servers={servers}
                    overviewProtocolFilter={overviewProtocolFilter}
                    setOverviewProtocolFilter={setOverviewProtocolFilter}
                    currentLanguage={currentLanguage}
                    onRefresh={() => loadAllData(true)}
                  />
                ) : overviewProtocolFilter === "snmp" ? (
                  <SnmpDashboard
                    servers={servers}
                    overviewProtocolFilter={overviewProtocolFilter}
                    setOverviewProtocolFilter={setOverviewProtocolFilter}
                  />
                ) : (
                  <>
                    {/* OVERVIEW SUMMARY CARDS GRID */}
                    {overviewProtocolFilter !== "ping" && (
                      <div className="col-span-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {overviewProtocolFilter !== "inactive" ? (
                          <>
                            <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-xl shadow-black/40">
                              <div>
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">TOTAL ACTIVE NODES</p>
                                <p className="text-2xl font-black text-white mt-1">
                                  {servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length} <span className="text-xs font-normal text-slate-400">Servers</span>
                                </p>
                                <p className="text-[10px] text-slate-500 mt-1">Connected to the network</p>
                              </div>
                              <ServerIcon className="w-8 h-8 text-slate-900 dark:text-white shrink-0" />
                            </div>

                            <div 
                              onClick={() => {
                                navigateTab("servers");
                                setNodeProtocolFilter("bermasalah");
                              }}
                              className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-rose-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
                            >
                              <div className="space-y-1">
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">DOWN STATUS</p>
                                <div className="flex items-center gap-3">
                                  <p className="text-2xl font-black text-rose-400">
                                    {overviewServers.filter(s => !isServerInactive(s) && isServerDown(s)).length} <span className="text-xs font-normal text-slate-400">Servers</span>
                                  </p>
                                </div>
                                <p className="text-[10px] text-slate-500">Experiencing network loss or service outages</p>
                              </div>
                              <XCircle className="w-8 h-8 text-rose-500 shrink-0 group-hover:scale-110 transition-transform" />
                            </div>

                            <div 
                              onClick={() => {
                                navigateTab("servers");
                                setNodeProtocolFilter("peringatan");
                              }}
                              className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 hover:border-amber-500/40 flex items-center justify-between shadow-xl shadow-black/40 transition-all cursor-pointer group"
                            >
                              <div>
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">WARNING STATUS</p>
                                <p className="text-2xl font-black text-amber-400 mt-1">
                                  {overviewServers.filter(s => !isServerInactive(s) && isServerWarning(s)).length} <span className="text-xs font-normal text-slate-400">Servers</span>
                                </p>
                                <p className="text-[10px] text-slate-500 mt-1">High latency or heavy resource utilization</p>
                              </div>
                              <AlertTriangle className="w-8 h-8 text-amber-500 shrink-0 group-hover:scale-110 transition-transform" />
                            </div>

                            <div className="bg-[#141416] p-5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-xl shadow-black/40">
                              <div>
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">HEALTHY (NORMAL)</p>
                                <p className="text-2xl font-black text-emerald-400 mt-1">
                                  {overviewServers.filter(s => !isServerInactive(s) && !isServerDown(s) && !isServerWarning(s)).length} <span className="text-xs font-normal text-slate-400">Servers</span>
                                </p>
                                <p className="text-[10px] text-slate-500 mt-1">Operating nominally without issues</p>
                              </div>
                              <CheckCircle className="w-8 h-8 text-emerald-500 shrink-0" />
                            </div>
                          </>
                        ) : (
                          <div className="col-span-12 bg-[#141416] p-5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-xl shadow-black/40">
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">INACTIVE NODES</p>
                              <p className="text-2xl font-black text-slate-200">
                                {overviewServers.length} <span className="text-xs font-normal text-slate-400">Inactive Servers</span>
                              </p>
                              <p className="text-[10px] text-slate-500">Servers disabled and excluded from SLA calculation</p>
                            </div>
                            <div className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg shadow-slate-500/25 shrink-0" style={{ backgroundColor: "#64748b", color: "#ffffff" }}>
                              <Power className="w-5.5 h-5.5 text-white" />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* SECTION: COMBINED SLA TABLE & PIE CHART STATUS COMPARISON */}
                    {overviewProtocolFilter !== "bermasalah" && overviewProtocolFilter !== "inactive" && overviewProtocolFilter !== "ping" && (
                      <>
                        <div className="col-span-12 flex flex-col lg:flex-row gap-6 items-stretch w-full">
                        {/* 1. SERVER STATUS HEATMAP MATRIX */}
                        <section className="w-full lg:w-[370px] shrink-0 bg-[#141416] rounded-3xl border border-slate-800/80 p-5 flex flex-col justify-between gap-3 shadow-xl shadow-black/40">
                          {(() => {
                            const activeHeatmapServers = overviewServers
                              .filter(s => !isServerInactive(s))
                              .slice()
                              .sort((a, b) => {
                                const hashA = (a.ip || a.name || "").split("").reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 0);
                                const hashB = (b.ip || b.name || "").split("").reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 0);
                                return hashA - hashB;
                              });

                            const count = activeHeatmapServers.length || 1;
                            const cols = Math.max(3, Math.round(Math.sqrt(count * 1.35)));
                            const rows = Math.max(1, Math.ceil(count / cols));
                            const gapClass = count > 100 ? "gap-[2px]" : count > 50 ? "gap-[3px]" : "gap-1.5";
                            const roundedClass = count > 100 ? "rounded-[2px]" : count > 50 ? "rounded-[3px]" : "rounded-md";

                            return (
                              <>
                                <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                    <LayoutGrid className="w-5 h-5 text-slate-900 dark:text-white" />
                                    {t("ov_heatmap_title", "Real-time Server Status Heatmap")}
                                  </h2>
                                  <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                                    {activeHeatmapServers.length} {isId ? "Node" : "Nodes"}
                                  </span>
                                </div>

                                <div className="w-full flex-1 flex flex-col justify-center min-h-[195px] bg-slate-950/40 p-2.5 rounded-2xl border border-slate-800/60 overflow-hidden">
                                <div
                                  className={`w-full h-full flex-1 grid ${gapClass}`}
                                  style={{
                                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`
                                  }}
                                >
                                  {activeHeatmapServers.map((srv) => {
                                    const isDown = isServerDown(srv);
                                    const hasPortIssue = hasServerPortDown(srv);
                                    const isWarn = isServerWarning(srv);

                                    const bgStyle = (!isDown && hasPortIssue)
                                      ? { background: "linear-gradient(135deg, #f43f5e 0%, #f43f5e 50%, #f59e0b 50%, #f59e0b 100%)" }
                                      : undefined;

                                    return (
                                      <div
                                        key={srv.id || srv.ip}
                                        onMouseEnter={(e) => setHeatmapHoverData({ server: srv, x: e.clientX, y: e.clientY })}
                                        onMouseMove={(e) => setHeatmapHoverData(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : { server: srv, x: e.clientX, y: e.clientY })}
                                        onMouseLeave={() => setHeatmapHoverData(null)}
                                        onClick={() => {
                                          navigateTab("servers");
                                          if (isDown) {
                                            setNodeProtocolFilter("bermasalah");
                                          } else if (hasPortIssue || isWarn) {
                                            setNodeProtocolFilter("peringatan");
                                          } else {
                                            setNodeProtocolFilter("ping");
                                          }
                                          setNodeTableSearchQuery(srv.ip);
                                        }}
                                        style={bgStyle}
                                        className={`relative w-full h-full ${roundedClass} border cursor-pointer transition-all duration-150 hover:scale-110 hover:z-20 hover:brightness-125 shadow-xs flex items-center justify-center ${
                                          isDown
                                            ? "bg-rose-600 border-rose-500 animate-pulse"
                                            : hasPortIssue
                                            ? "border-amber-400 animate-pulse"
                                            : isWarn
                                            ? "bg-amber-500 border-amber-400 animate-pulse"
                                            : "bg-emerald-500/90 border-emerald-400/80 hover:bg-emerald-400"
                                        }`}
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            </>
                          );
                        })()}

                          {/* Interactive Detailed Floating Tooltip Popover */}
                          {heatmapHoverData && (() => {
                            const srv = heatmapHoverData.server;
                            const isDown = isServerDown(srv);
                            const isWarn = isServerWarning(srv);
                            const isId = currentLanguage === 'id';
                            const warnInfo = getServerWarningDetails(srv, isId);
                            const weeklySla = getWeeklyServerSla(srv);
                            const isLight = theme === 'light';
                            const protocolName = srv.monitoringType === "zabbix" || srv.monitoringType === "zabbix_agent" 
                              ? "Zabbix Agent"
                              : srv.monitoringType === "snmp"
                              ? "SNMP Traps"
                              : srv.monitoringType === "nti"
                              ? "NTI Sensor"
                              : srv.monitoringType === "ups"
                              ? "UPS Monitor"
                              : "ICMP Ping";

                            return (
                              <div
                                className="fixed z-[9999] pointer-events-none transition-all duration-75"
                                style={{
                                  left: Math.min(window.innerWidth - 330, Math.max(16, heatmapHoverData.x + 14)),
                                  top: Math.min(window.innerHeight - 320, Math.max(16, heatmapHoverData.y - 30)),
                                }}
                              >
                                <div className={`w-[310px] rounded-2xl p-4 shadow-2xl flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-100 ${
                                  isLight 
                                    ? "bg-white/95 backdrop-blur-xl border border-slate-200/90 text-slate-800 shadow-slate-900/15" 
                                    : "bg-[#121318]/95 backdrop-blur-xl border border-slate-700/80 text-white shadow-black/90"
                                }`}>
                                  {/* Top Header: Icon, Name, Status Badge */}
                                  <div className={`flex items-start justify-between gap-2 pb-2.5 border-b ${
                                    isLight ? "border-slate-200/80" : "border-slate-800/80"
                                  }`}>
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                        isDown ? (isLight ? "bg-rose-100 text-rose-600 border border-rose-200" : "bg-rose-500/20 text-rose-400 border border-rose-500/30") :
                                        isWarn ? (isLight ? "bg-amber-100 text-amber-600 border border-amber-200" : "bg-amber-500/20 text-amber-400 border border-amber-500/30") :
                                        (isLight ? "bg-emerald-100 text-emerald-600 border border-emerald-200" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30")
                                      }`}>
                                        {isDown ? <XCircle className="w-4 h-4" /> : isWarn ? <AlertTriangle className="w-4 h-4" /> : <ServerIcon className="w-4 h-4" />}
                                      </div>
                                      <div className="min-w-0">
                                        <h4 className={`text-sm font-bold truncate ${isLight ? "text-slate-900" : "text-slate-100"}`}>{srv.name}</h4>
                                        <p className={`text-[11px] font-mono truncate ${isLight ? "text-slate-500" : "text-slate-400"}`}>{srv.ip}</p>
                                      </div>
                                    </div>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 uppercase tracking-wider ${
                                      isDown ? (isLight ? "bg-rose-100 text-rose-700 border border-rose-200" : "bg-rose-500/20 text-rose-400 border border-rose-500/40") :
                                      isWarn ? (isLight ? "bg-amber-100 text-amber-700 border border-amber-200" : "bg-amber-500/20 text-amber-400 border border-amber-500/40") :
                                      (isLight ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40")
                                    }`}>
                                      {isDown ? "DOWN" : isWarn ? "WARNING" : "HEALTHY"}
                                    </span>
                                  </div>

                                  {/* Warning / Down / Healthy Reason Detail (Full Detailed Status Body) */}
                                  {isDown ? (
                                    <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                                      isLight ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                                    }`}>
                                      <span className="font-bold flex items-center gap-1.5 text-xs uppercase tracking-wide">
                                        <XCircle className="w-4 h-4 shrink-0 text-rose-500" />
                                        {isId ? "Rincian Masalah Terputus (Down)" : "Outage / Down Details"}
                                      </span>
                                      <div className="text-[11px] font-medium leading-relaxed pl-1">
                                        {warnInfo.reasons && warnInfo.reasons.length > 0 ? (
                                          <ul className="list-disc list-inside space-y-1">
                                            {warnInfo.reasons.map((r: string, i: number) => (
                                              <li key={i}>{r}</li>
                                            ))}
                                          </ul>
                                        ) : (
                                          <p>{isId ? "Node server tidak merespon paket ping / monitoring engine offline." : "Node is unreachable or monitoring engine is offline."}</p>
                                        )}
                                      </div>
                                    </div>
                                  ) : isWarn ? (
                                    <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                                      isLight ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                    }`}>
                                      <span className="font-bold flex items-center gap-1.5 text-xs uppercase tracking-wide">
                                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                                        {isId ? "Rincian Penyebab Peringatan (Warning)" : "Warning Reason Details"}
                                      </span>
                                      <div className="text-[11px] font-medium leading-relaxed pl-1">
                                        {warnInfo.reasons && warnInfo.reasons.length > 0 ? (
                                          <ul className="list-disc list-inside space-y-1">
                                            {warnInfo.reasons.map((r: string, i: number) => (
                                              <li key={i}>{r}</li>
                                            ))}
                                          </ul>
                                        ) : (
                                          <p>
                                            {isId 
                                              ? "Terdapat indikasi perlambatan performa, fluktuasi koneksi, atau beban layanan." 
                                              : "Performance degradation, connection fluctuation, or service overload detected."}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                                      isLight ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                    }`}>
                                      <span className="font-bold flex items-center gap-1.5 text-xs uppercase tracking-wide">
                                        <CheckCircle className="w-4 h-4 shrink-0 text-emerald-500" />
                                        {isId ? "Kondisi Node Sehat (Healthy)" : "Node Condition Healthy"}
                                      </span>
                                      <p className="text-[11px] font-medium leading-relaxed pl-1">
                                        {isId 
                                          ? `Semua koneksi dan layanan berjalan optimal tanpa kendala (Latensi: ${srv.latency || 0}ms, SLA: ${weeklySla}%).` 
                                          : `All network connections and services are running nominally (Latency: ${srv.latency || 0}ms, SLA: ${weeklySla}%).`}
                                      </p>
                                    </div>
                                  )}

                                  {/* Footer Hint */}
                                  <div className={`text-[10px] text-center font-medium pt-1 border-t flex items-center justify-center gap-1 ${
                                    isLight ? "border-slate-200/80 text-slate-500" : "border-slate-800/80 text-slate-400"
                                  }`}>
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                                    <span>{isId ? "Klik untuk menuju detail server" : "Click to view server details"}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                      </section>

                        {/* 2. PIE CHART CARD STATUS COMPARISON */}
                        <section className="w-full lg:w-[390px] shrink-0 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-4 shadow-xl shadow-black/40">
                          {(() => {
                            const totalNodes = overviewServers.length;
                            const normalNodes = overviewServers.filter(s => !isServerInactive(s) && !isServerDown(s) && !isServerWarning(s)).length;
                            const warningNodes = overviewServers.filter(s => !isServerInactive(s) && isServerWarning(s)).length;
                            const downNodes = overviewServers.filter(s => !isServerInactive(s) && isServerDown(s)).length;
                            
                            const normalPct = totalNodes > 0 ? parseFloat(((normalNodes / totalNodes) * 100).toFixed(1)) : 100;
                            const warningPct = totalNodes > 0 ? parseFloat(((warningNodes / totalNodes) * 100).toFixed(1)) : 0;
                            const downPct = totalNodes > 0 ? parseFloat(((downNodes / totalNodes) * 100).toFixed(1)) : 0;

                            const pieData = [
                              { name: t("status_healthy", "Healthy"), value: normalNodes, pct: normalPct, color: "#10b981" },
                              { name: t("status_warning", "Warning"), value: warningNodes, pct: warningPct, color: "#f59e0b" },
                              { name: t("status_down", "Down"), value: downNodes, pct: downPct, color: "#f43f5e" }
                            ];

                            return (
                              <>
                                <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                                  <div>
                                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                      <PieChartIcon className="w-5 h-5 text-slate-900 dark:text-white" />
                                      {t("ov_health_status", "Node Health Status")}
                                    </h2>
                                  </div>
                                  <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                                    {totalNodes} {t("active_nodes", "Active Nodes")}
                                  </span>
                                </div>

                                {/* Body: Top Multiple Radialbar Chart, Bottom Horizontal Legends */}
                                <div className="flex flex-col items-center justify-between gap-3 flex-1 my-auto pt-1 w-full">
                                  {/* Center: Multiple Radialbar Chart Display */}
                                  <div className="h-[175px] w-full flex items-center justify-center select-none my-auto">
                                    <MultipleRadialBarChart
                                      data={pieData}
                                      totalNodes={totalNodes}
                                      overallHealthPct={normalPct}
                                      theme={theme}
                                      size={185}
                                      onSliceClick={(entry) => {
                                        navigateTab("servers");
                                        if (entry.name.toLowerCase().includes("down")) {
                                          setNodeProtocolFilter("bermasalah");
                                        } else if (entry.name.toLowerCase().includes("warn")) {
                                          setNodeProtocolFilter("peringatan");
                                        } else {
                                          setNodeProtocolFilter("ping");
                                        }
                                      }}
                                    />
                                  </div>

                                  {/* Bottom: Horizontal Row Legends (Healthy, Warning, Down) */}
                                  <div className="grid grid-cols-3 gap-2 w-full pt-1">
                                    {/* Legend 1: Normal */}
                                    <div 
                                      onClick={() => {
                                        navigateTab("servers");
                                        setNodeProtocolFilter("ping");
                                      }}
                                      className="p-2 rounded-xl flex flex-col justify-between transition-all cursor-pointer group hover:bg-slate-800/30"
                                      title="Filter normal status nodes"
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className="w-2 h-2 rounded-full shrink-0 shadow-sm shadow-emerald-500/50 group-hover:scale-125 transition-transform" style={{ backgroundColor: "#10b981" }}></div>
                                          <p className="text-[10px] text-emerald-500 font-bold uppercase truncate">Healthy</p>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-emerald-500">
                                          {normalPct}%
                                        </span>
                                      </div>
                                      <p className="text-xs font-mono font-extrabold mt-1 text-center text-emerald-500">
                                        {normalNodes} Nodes
                                      </p>
                                    </div>

                                    {/* Legend 2: Peringatan */}
                                    <div 
                                      onClick={() => {
                                        navigateTab("servers");
                                        setNodeProtocolFilter("peringatan");
                                      }}
                                      className="p-2 rounded-xl flex flex-col justify-between transition-all cursor-pointer group hover:bg-slate-800/30"
                                      title="Filter warning status nodes"
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className="w-2 h-2 rounded-full shrink-0 shadow-sm shadow-amber-500/50 group-hover:scale-125 transition-transform" style={{ backgroundColor: "#f59e0b" }}></div>
                                          <p className="text-[10px] text-amber-500 font-bold uppercase truncate">Warning</p>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-amber-500">
                                          {warningPct}%
                                        </span>
                                      </div>
                                      <p className="text-xs font-mono font-extrabold mt-1 text-center text-amber-500">
                                        {warningNodes} Nodes
                                      </p>
                                    </div>

                                    {/* Legend 3: Down */}
                                    <div 
                                      onClick={() => {
                                        navigateTab("servers");
                                        setNodeProtocolFilter("bermasalah");
                                      }}
                                      className="p-2 rounded-xl flex flex-col justify-between transition-all cursor-pointer group hover:bg-slate-800/30"
                                      title="Filter down status nodes"
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className="w-2 h-2 rounded-full shrink-0 shadow-sm shadow-rose-500/50 group-hover:scale-125 transition-transform" style={{ backgroundColor: "#ef4444" }}></div>
                                          <p className="text-[10px] text-rose-500 font-bold uppercase truncate">Down</p>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-rose-500">
                                          {downPct}%
                                        </span>
                                      </div>
                                      <p className="text-xs font-mono font-extrabold mt-1 text-center text-rose-500">
                                        {downNodes} Nodes
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </>
                            );
                          })()}
                        </section>

                        {/* 3. NTI ENVIRONMENTAL TELEMETRY GAUGE SECTION (MATCHING IMAGE 2) */}
                        <section className="w-full lg:flex-1 bg-[#141416] rounded-3xl border border-slate-800/80 p-5 flex flex-col justify-between gap-3 shadow-xl shadow-black/40">
                          {(() => {
                            const ntiSrv = servers.find(s => isNtiServer(s));
                            const isNtiOnline = ntiSrv && ntiSrv.status !== "offline";
                            const tempVal = ntiSrv && ntiSrv.temperature !== undefined ? ntiSrv.temperature : 22.4;
                            const humVal = ntiSrv && ntiSrv.humidity !== undefined ? ntiSrv.humidity : 55.2;
                            const gaugeStatus = !ntiSrv ? undefined : (ntiSrv.status === "offline" ? "OFFLINE" : undefined);

                            return (
                              <>
                                <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                                  <div>
                                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                      <Thermometer className="w-5 h-5 text-slate-900 dark:text-white" />
                                      NTI Environmental Telemetry
                                    </h2>
                                  </div>
                                  <button 
                                    onClick={() => navigateTab("nti")}
                                    className="text-xs font-mono font-bold text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 transition-all cursor-pointer hover:underline"
                                  >
                                    Sensor Details
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 items-center">
                                  <SpeedometerGauge
                                    title="Internal Temp"
                                    value={tempVal}
                                    min={0}
                                    max={50}
                                    unit="°C"
                                    icon={Thermometer}
                                    gradientId="ov-temp-grad"
                                    normalRange={`18 - ${systemSettings?.telemetry?.ntiTempWarningMax || 26}°C`}
                                    statusText={gaugeStatus}
                                    thresholds={{
                                      warnMax: systemSettings?.telemetry?.ntiTempWarningMax || 26,
                                      critMax: systemSettings?.telemetry?.ntiTempCriticalMax || 28,
                                      defaultColor: "#10b981"
                                    }}
                                  />
                                  <SpeedometerGauge
                                    title="Internal Humidity"
                                    value={humVal}
                                    min={0}
                                    max={100}
                                    unit="%"
                                    icon={Droplets}
                                    gradientId="ov-hum-grad"
                                    normalRange={`40 - ${systemSettings?.telemetry?.ntiHumidityWarningMax || 70}%`}
                                    statusText={gaugeStatus}
                                    thresholds={{
                                      warnMin: 30,
                                      warnMax: systemSettings?.telemetry?.ntiHumidityWarningMax || 70,
                                      critMax: 80,
                                      defaultColor: "#10b981"
                                    }}
                                  />
                                </div>
                              </>
                            );
                          })()}
                        </section>
                      </div>

                      {/* SIDE-BY-SIDE OS DISTRIBUTION & SLA GLOBAL SECTION FOR OVERVIEW */}
                      <div className="col-span-12 grid grid-cols-12 gap-6">
                        {/* OS DISTRIBUTION CIRCLE CHART SECTION (CUSTOM ANGLE TOP 5) */}
                        <section className="col-span-12 lg:col-span-6 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-4 shadow-xl shadow-black/40">
                          {(() => {
                            const activeList = overviewServers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s));
                            const counts: { [key: string]: number } = {};

                            activeList.forEach(s => {
                               const osRaw = (s.operatingSystem || "").trim();
                               if (!osRaw || osRaw === "-" || osRaw.toLowerCase() === "tanpa os" || osRaw.toLowerCase() === "n/a" || osRaw.toLowerCase() === "none") {
                                 return;
                               }
                               const osLower = osRaw.toLowerCase();

                               let key = osRaw;
                               if (osLower.includes("ubuntu")) key = "Ubuntu Server";
                               else if (osLower.includes("windows")) key = "Windows Server";
                               else if (osLower.includes("esxi") || osLower.includes("vmware") || osLower.includes("vmwawre")) key = "VMware ESXi";
                               else if (osLower.includes("fedora")) key = "Fedora";
                               else if (osLower.includes("absen")) key = "Biometric Attendance";
                               else if (osLower.includes("nas")) key = "NAS";
                               else if (osLower.includes("nutanix")) key = "Nutanix AHV";
                               else if (osLower.includes("centos")) key = "CentOS";
                               else if (osLower.includes("debian")) key = "Debian";
                               else if (osLower.includes("redhat") || osLower.includes("rhel")) key = "RedHat Enterprise";
                               else if (osLower.includes("linux")) key = "Linux";

                               counts[key] = (counts[key] || 0) + 1;
                             });

                             const totalWithOs = Object.values(counts).reduce((a, b) => a + b, 0);
                             const total = totalWithOs || 1;

                             const osPalette = ["#4338ca", "#0ea5e9", "#f59e0b", "#10b981", "#ec4899"];

                             const getOsColor = (name: string, index: number) => {
                               const lower = name.toLowerCase();
                               if (lower.includes("ubuntu")) return "#4338ca"; // Indigo
                               if (lower.includes("esxi") || lower.includes("vmware") || lower.includes("vmwawre")) return "#0ea5e9"; // Sky Blue
                               if (lower.includes("windows")) return "#f59e0b"; // Amber
                               if (lower.includes("linux") || lower.includes("debian")) return "#10b981"; // Emerald
                               if (lower.includes("centos") || lower.includes("redhat")) return "#ec4899"; // Pink
                               return osPalette[index % osPalette.length];
                             };

                            const chartData = Object.entries(counts)
                              .map(([osName, count], idx) => ({
                                osName,
                                count,
                                pct: parseFloat(((count / total) * 100).toFixed(1)),
                                fill: getOsColor(osName, idx)
                              }))
                              .sort((a, b) => b.count - a.count)
                              .slice(0, 5); // Only TOP 5 most used OS

                            return (
                              <>
                                <div className="pb-3 border-b border-slate-800/80 flex items-center justify-between">
                                  <div>
                                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                      <Monitor className="w-5 h-5 text-slate-900 dark:text-white" />
                                      Operating System (OS) Distribution
                                    </h2>
                                    <p className="text-xs text-slate-400 mt-0.5">Top 5 server distribution breakdown by operating system platform</p>
                                  </div>
                                  <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                                    Top {chartData.length} OS Types
                                  </span>
                                </div>

                                <div className="w-full pt-1">
                                  <CustomAngleCircleChart
                                    data={chartData}
                                    totalServers={totalWithOs}
                                    theme={theme}
                                    onItemClick={(item) => {
                                      navigateTab("servers");
                                      setNodeTableSearchQuery(item.osName);
                                    }}
                                  />
                                </div>
                              </>
                            );
                          })()}
                        </section>

                        {/* 3. SLA GLOBAL & GROUP CLUSTER TABLE (SPAN 6) */}
                        <section className="col-span-12 lg:col-span-6 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col justify-between gap-5 shadow-xl shadow-black/40">
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800/80">
                            <div>
                              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                <Activity className="w-5 h-5 text-slate-900 dark:text-white" />
                                {t("ov_sla_title", "Weekly SLA & Cluster Groups")}
                              </h2>
                              <p className="text-xs text-slate-400 mt-0.5">{t("ov_sla_desc", "Network availability aggregated for the last 7 days (Weekly).")}</p>
                            </div>

                            {/* Weekly SLA Highlight Card */}
                            <div className="flex items-center gap-3 px-2 py-1 shrink-0">
                              <div className="text-right">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">{t("ov_global_sla_avg", "WEEKLY SLA AVERAGE (7 DAYS)")}</span>
                                <span className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">{overviewAverageSla}%</span>
                              </div>
                              <div className="flex items-center justify-center text-slate-900 dark:text-white">
                                <Activity className="w-6 h-6" />
                              </div>
                            </div>
                          </div>

                          {/* Cluster Group SLA Table */}
                          <div className="overflow-y-auto max-h-[260px] rounded-2xl border border-slate-800/80 bg-slate-950/40 custom-scrollbar pr-1">
                            <table className="w-full text-left border-collapse">
                              <thead className="sticky top-0 z-10">
                                <tr className="bg-[#18181b] text-[10px] uppercase font-mono tracking-wider text-slate-400 border-b border-slate-800/80">
                                  <th className="py-2.5 px-4">Cluster Group Name</th>
                                  <th className="py-2.5 px-4">Server Count</th>
                                  <th className="py-2.5 px-4">SLA Status</th>
                                  <th className="py-2.5 px-4 text-right">Weekly SLA (7D)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/50 text-xs font-medium">
                                {slaReport.map((grp) => {
                                  const countInGroup = overviewServers.filter(s => s.group === grp.groupName).length;
                                  const groupSlaServers = overviewServers.filter(s => s.group === grp.groupName);
                                  const grpAverageSla = groupSlaServers.length > 0
                                    ? (groupSlaServers.reduce((acc, s) => acc + getWeeklyServerSla(s), 0) / groupSlaServers.length).toFixed(2)
                                    : "100.00";
                                  if (countInGroup === 0) return null;
                                  return (
                                    <tr key={grp.groupName} className="hover:bg-slate-900/40 transition-colors">
                                      <td className="py-2.5 px-4 text-slate-200 font-bold flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#3b82f6" }}></span>
                                        {grp.groupName}
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-400 font-mono">{countInGroup} Servers</td>
                                      <td className="py-2.5 px-4">
                                        <div className="w-full max-w-[340px] h-2 bg-slate-800 rounded-full overflow-hidden">
                                          <div 
                                            className={`h-full rounded-full ${
                                              parseFloat(grpAverageSla) >= 99 ? 'bg-emerald-400' :
                                              parseFloat(grpAverageSla) >= 95 ? 'bg-amber-500' : 'bg-rose-500'
                                            }`} 
                                            style={{ width: `${Math.max(10, parseFloat(grpAverageSla))}%` }}
                                          ></div>
                                        </div>
                                      </td>
                                      <td 
                                        className="py-2.5 px-4 text-right font-mono font-bold"
                                        style={{ 
                                          color: parseFloat(grpAverageSla) >= 99 ? "#10b981" : parseFloat(grpAverageSla) >= 95 ? "#f59e0b" : "#ef4444" 
                                        }}
                                      >
                                        {grpAverageSla}%
                                      </td>
                                    </tr>
                                  );
                                })}
                                {slaReport.length === 0 && (
                                  <tr>
                                    <td colSpan={4} className="py-4 text-center text-slate-500 italic">
                                      No cluster groups registered yet.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      </div>
                      </>
                    )}

                {/* 2. STATUS NODE MONITORING (SPAN 12 - BELOW SLA TABLE, GROUPED BY PROTOCOL & SCROLLABLE) */}
                <section className="col-span-12 bg-[#141416] rounded-3xl border border-slate-800/80 p-6 flex flex-col gap-6">
                  {/* Protocol Groups Container */}
                  <div className="space-y-8">
                    {(overviewProtocolFilter === "inactive" ? [
                      {
                        key: "inactive",
                        title: "Inactive Server List (INACTIVE NODES)",
                        badgeClass: "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700",
                        servers: servers.filter(s => Boolean(s.isInactive))
                      }
                    ] : [
                      {
                        key: "ping",
                        title: "Node Protocol: ICMP Ping",
                        badgeClass: "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700",
                        servers: overviewPingServers
                      },
                      {
                        key: "snmp",
                        title: "Node Protocol: SNMP Traps / v2c",
                        badgeClass: "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700",
                        servers: overviewSnmpServers
                      },
                      {
                        key: "zabbix",
                        title: "Node Protocol: Zabbix Agent",
                        badgeClass: "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700",
                        servers: overviewZabbixServers
                      },
                      ...(overviewProtocolFilter === "all" && servers.some(s => Boolean(s.isInactive)) ? [{
                        key: "inactive",
                        title: "Inactive Server List (INACTIVE NODES)",
                        badgeClass: "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700",
                        servers: servers.filter(s => Boolean(s.isInactive))
                      }] : [])
                    ])
                    .filter(group => group.servers.length > 0)
                    .map((group, gIdx) => (
                      <div key={group.key} className="space-y-3">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-800/60">
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <span>{group.title}</span>
                            <span 
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold ${group.badgeClass || "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"}`}
                            >
                              {group.servers.length} Nodes
                            </span>
                          </h3>
                          {gIdx === 0 && (
                            <button 
                              onClick={() => navigateTab("servers")}
                              className="text-xs text-slate-900 dark:text-white hover:text-slate-700 dark:hover:text-slate-300 font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              Manage All
                            </button>
                          )}
                        </div>

                        {group.key === "inactive" ? (
                          <div className="overflow-y-auto max-h-[580px] rounded-2xl border border-slate-800/80 bg-slate-950/40 custom-scrollbar pr-1">
                            <table className="w-full text-left border-collapse">
                              <thead className="sticky top-0 z-10">
                                <tr className="bg-[#18181b] border-b border-slate-800 text-slate-400 text-[10px] uppercase font-mono tracking-wider">
                                  <th className="py-2.5 px-4">Server Node Name</th>
                                  <th className="py-2.5 px-4">IP Address / Host</th>
                                  <th className="py-2.5 px-4">Cluster Group / OS</th>
                                  <th className="py-2.5 px-4 text-center">Monitoring Protocol</th>
                                  <th className="py-2.5 px-4 text-center">Node Status</th>
                                  <th className="py-2.5 px-4 text-center">SLA Baseline</th>
                                  <th className="py-2.5 px-4 text-center">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/40 text-xs font-medium">
                                {group.servers.map((srv) => (
                                  <tr key={srv.id} className="hover:bg-slate-900/40 transition-colors">
                                    <td className="py-2.5 px-4">
                                      <div className="font-bold text-slate-200 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0"></span>
                                        <span>{srv.name}</span>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-4 font-mono text-slate-400">
                                      {srv.ip}
                                    </td>
                                    <td className="py-2.5 px-4">
                                      <div className="flex flex-col gap-0.5">
                                        <span className="w-fit text-[10px] bg-slate-900 text-slate-300 px-2 py-0.5 rounded border border-slate-800 font-semibold">
                                          {srv.group || "Unassigned"}
                                        </span>
                                        {srv.operatingSystem && (
                                          <span className="text-[10px] text-slate-500 font-sans">
                                            {srv.operatingSystem}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-4 text-center">
                                      <span className="uppercase text-[10px] bg-slate-800 px-2 py-0.5 rounded text-indigo-400 font-mono font-bold">
                                        {srv.monitoringType}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-4 text-center">
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-300 bg-slate-800/90 border border-slate-700 px-2.5 py-1 rounded-lg">
                                        <Power className="w-3 h-3 text-slate-400" /> Inactive (INACTIVE)
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-400">
                                      {srv.sla}%
                                    </td>
                                    <td className="py-2.5 px-4 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditServer(srv)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold action-btn-edit transition-all cursor-pointer shadow-sm active:scale-95"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                        <span>Edit Server</span>
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                                {group.servers.length === 0 && (
                                  <tr>
                                    <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                                      No inactive servers found.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          /* Scrollable Node Cards Container (3 columns grid, max-height scrollable) */
                          <div className="max-h-[580px] overflow-y-auto pr-2 custom-scrollbar">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {group.servers.map((srv) => (
                                <div 
                                  key={srv.id} 
                                  className="bg-slate-900/40 hover:bg-slate-900/80 border border-slate-800/60 hover:border-slate-700/60 p-4 rounded-2xl transition-all flex flex-col justify-between gap-3 group"
                                >
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`w-2 h-2 rounded-full ${
                                          srv.isInactive ? 'bg-slate-400' :
                                          srv.status === 'online' ? 'bg-emerald-500' :
                                          srv.status === 'warning' ? 'bg-amber-500 animate-pulse' : 'bg-rose-500 animate-pulse'
                                        }`}></span>
                                        <span className="font-bold text-white text-sm group-hover:text-indigo-300 transition-colors">{srv.name}</span>
                                        {srv.isInactive ? (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400" title="Inactive Node (Excluded from SLA)">
                                            <Power className="w-3 h-3 text-slate-400" /> INACTIVE
                                          </span>
                                        ) : srv.status === 'offline' ? (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-rose-500 dark:text-rose-400 animate-pulse" title="Elapsed time since server outage">
                                            <Clock className="w-3 h-3 text-rose-500 dark:text-rose-400" /> Down: <LiveDowntimeTimer startTime={srv.downSince} fallbackTime={srv.lastChecked} />
                                          </span>
                                        ) : srv.status === 'warning' ? (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-500 dark:text-amber-400" title="Server online with active warnings">
                                            <AlertTriangle className="w-3 h-3 text-amber-500 dark:text-amber-400" /> WARNING
                                          </span>
                                        ) : null}
                                          </div>
                                      <span className="text-xs text-slate-500 font-mono block mt-0.5">
                                        {srv.ip} • <span className="uppercase text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 rounded text-slate-900 dark:text-white font-bold">{srv.monitoringType}</span>
                                        {srv.operatingSystem && (
                                          <> • <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 rounded font-semibold">{srv.operatingSystem}</span></>
                                        )}
                                        {(srv.hasSsl || srv.details?.hasSsl || srv.sslExpiryDate || (/[a-zA-Z]/i.test(srv.ip || srv.name) && !(srv.ip || "").startsWith("192.") && !(srv.ip || "").startsWith("10.") && !(srv.ip || "").startsWith("172.") && !(srv.ip || "").includes("localhost"))) && (
                                           <> • {srv.sslIsExpired || (srv.sslDaysRemaining !== undefined && srv.sslDaysRemaining <= 0) ? (
                                             <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 px-1.5 py-0.5 rounded font-bold inline-flex items-center gap-1" title={srv.sslExpiryDate ? `SSL Expired: ${new Date(srv.sslExpiryDate).toLocaleDateString('en-US')}` : 'SSL Expired'}>
                                               <Lock className="w-2.5 h-2.5 text-rose-400" /> SSL EXPIRED
                                             </span>
                                           ) : (
                                             <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded font-semibold inline-flex items-center gap-1">
                                               <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" /> SSL: {srv.sslDaysRemaining !== undefined ? `${srv.sslDaysRemaining}d` : 'Valid'}
                                             </span>
                                           )}</>
                                        )}
                                        {(() => {
                                          const badges = getServerServiceBadges(srv);
                                          if (badges.length === 0) return null;
                                          return (
                                            <div className="flex flex-wrap gap-1 mt-1 pt-1 border-t border-slate-800/40">
                                              <span className="text-[9px] text-slate-500 self-center font-sans mr-0.5">Service:</span>
                                              {badges.map((badge, sIdx) => (
                                                <span 
                                                  key={sIdx} 
                                                  className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded border font-mono font-medium transition-colors ${
                                                    badge.isDown 
                                                      ? "bg-rose-500/15 text-rose-300 border-rose-500/30" 
                                                      : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-700"
                                                  }`}
                                                  title={badge.isDown ? `${badge.displayName} - DOWN / Inactive` : `${badge.displayName} - Active`}
                                                >
                                                  <span className={`w-1 h-1 rounded-full ${badge.isDown ? "bg-rose-500 animate-pulse" : "bg-slate-700 dark:bg-slate-300"}`}></span>
                                                  {badge.displayName}
                                                </span>
                                              ))}
                                            </div>
                                          );
                                        })()}
                                      </span>
                                    </div>
                                    <div className="text-right">
                                      <span className="text-xs font-semibold text-slate-400 block font-mono">
                                        {srv.status === 'offline' ? (
                                            <span className="text-rose-400"><LiveDowntimeTimer startTime={srv.downSince} fallbackTime={srv.lastChecked} /></span>
                                        ) : srv.latency && srv.latency > 0 ? `${Math.max(1, Math.round(srv.latency))} ms` : '1 ms'}
                                      </span>
                                      <span className="text-[10px] text-slate-500 block">SLA: {srv.sla}%</span>
                                    </div>
                                  </div>

                                  {/* Resource metrics mini visualizer */}
                                  {srv.monitoringType !== 'ping' && (srv.monitoringType as any) !== 'icmp_ping' && (
                                    <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-800/40">
                                      <div>
                                        <span className="text-[9px] text-slate-500 block">CPU</span>
                                        <span className={`text-xs font-bold font-mono ${srv.cpu > 80 ? 'text-rose-500 dark:text-rose-400' : srv.cpu > 60 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-900 dark:text-slate-300'}`}>{srv.cpu}%</span>
                                        <div className="w-full bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                                          <div className={`h-full rounded-full transition-all duration-300 ${srv.cpu > 80 ? 'bg-rose-500' : srv.cpu > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{width: `${srv.cpu}%`}}></div>
                                        </div>
                                      </div>
                                      <div>
                                        <span className="text-[9px] text-slate-500 block">RAM</span>
                                        <span className={`text-xs font-bold font-mono ${srv.ram > 80 ? 'text-rose-500 dark:text-rose-400' : srv.ram > 60 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-900 dark:text-slate-300'}`}>{srv.ram}%</span>
                                        <div className="w-full bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                                          <div className={`h-full rounded-full transition-all duration-300 ${srv.ram > 80 ? 'bg-rose-500' : srv.ram > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{width: `${srv.ram}%`}}></div>
                                        </div>
                                      </div>
                                      <div>
                                        <span className="text-[9px] text-slate-500 block">DISK</span>
                                        <span className={`text-xs font-bold font-mono ${srv.disk > 80 ? 'text-rose-500 dark:text-rose-400' : srv.disk > 60 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-900 dark:text-slate-300'}`}>{srv.disk}%</span>
                                        <div className="w-full bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                                          <div className={`h-full rounded-full transition-all duration-300 ${srv.disk > 80 ? 'bg-rose-500' : srv.disk > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{width: `${srv.disk}%`}}></div>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* Incident/Down Comment section */}
                                  {(srv.status !== 'online' || srv.incidentComment) && (
                                    <div className="mt-2 pt-2 border-t border-slate-800/40 flex flex-col gap-1.5">
                                      <div className="flex justify-between items-center text-[10px]">
                                        <span className="font-semibold text-slate-400 flex items-center gap-1">
                                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                          Incident / Outage Note
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingServerCommentId(srv.id);
                                            setServerCommentText(srv.incidentComment || "");
                                          }}
                                          className="text-slate-900 dark:text-white hover:text-slate-700 dark:hover:text-slate-300 font-semibold cursor-pointer"
                                        >
                                          {srv.incidentComment ? "Edit" : "+ Incident Note"}
                                        </button>
                                      </div>

                                      {srv.incidentComment ? (
                                        <p className="text-xs text-amber-200/90 bg-amber-500/10 border border-amber-500/20 px-2 py-1.5 rounded-lg font-medium leading-relaxed italic">
                                          "{srv.incidentComment}"
                                        </p>
                                      ) : (
                                        <p className="text-[10px] text-slate-500 italic">
                                          Server is experiencing issues. No incident note recorded.
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {/* Ping Stick - Uptime Indicator */}
                                  <div className="mt-2 pt-2 border-t border-slate-800/40">
                                    <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">PING</span>
                                    <PingUptimeBars
                                      history={srv.ping_history}
                                      lastChecked={srv.lastChecked}
                                      count={30}
                                      status={srv.status}
                                      latency={srv.latency}
                                      barHeightClass="h-4"
                                      showLabels={true}
                                      theme={theme}
                                      isId={isId}
                                    />
                                    {/* Latency Sparkline Chart - High Performance Native Vector Chart */}
                                   {(srv.monitoringType === "ping" || (srv.monitoringType as string) === "icmp_ping") && (
                                     <LatencySparkline
                                       serverId={srv.id}
                                       latency={srv.latency}
                                       status={srv.status}
                                       theme={theme}
                                     />
                                   )}
                                  </div>
                                </div>
                              ))}
                              {group.servers.length === 0 && (
                                <div className="col-span-full text-center p-6 bg-slate-900/20 rounded-2xl border border-dashed border-slate-800">
                                  <p className="text-xs text-slate-500 italic">No server nodes registered under this protocol.</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {overviewServers.length === 0 && (
                      <div className="text-center p-8 bg-slate-900/30 rounded-2xl border border-dashed border-slate-800 flex flex-col items-center gap-2">
                        <div className="p-3 bg-slate-900 rounded-xl text-slate-500 border border-slate-800">
                          <ServerIcon className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-semibold text-slate-300">No server nodes found for ({overviewProtocolFilter.toUpperCase()})</p>
                        <p className="text-xs text-slate-500">Select "All Protocols" to view all server nodes.</p>
                      </div>
                    )}
                  </div>
                </section>
                </>
                )}
              </div>
            )}

            {/* TAB CONTENT: SERVERS MANAGEMENT */}
            {activeTab === "servers" && (
              <div id="tab-servers-content" className="space-y-6">
                


                {/* Main Servers List Card (Single Unified Card Grid or Table with Protocol Filter) */}
                <div className="bg-[#141416] rounded-3xl border border-slate-800 p-6 space-y-6">
                  {/* Header & Filter Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3.5 pb-4 border-b border-slate-800/80">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        {/* Display Mode Toggle Buttons */}
                        <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800 shrink-0">
                          <button
                            onClick={() => setNodeDisplayMode("cards")}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                              nodeDisplayMode === "cards"
                                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                                : "text-slate-400 hover:text-white hover:bg-slate-800"
                            }`}
                            title="Display Server Card Grid"
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline text-[11px]">Server Cards</span>
                          </button>
                          <button
                            onClick={() => setNodeDisplayMode("table")}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                              nodeDisplayMode === "table"
                                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                                : "text-slate-400 hover:text-white hover:bg-slate-800"
                            }`}
                            title="Display Server Table List"
                          >
                            <List className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline text-[11px]">Table</span>
                          </button>
                        </div>

                        {/* Search Input Bar (Moved right next to Card Server / Tabel) */}
                        <div className="w-60 sm:w-64 md:w-72 relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={nodeTableSearchQuery}
                            onChange={(e) => setNodeTableSearchQuery(e.target.value)}
                            placeholder="Search Server, IP, Group, OS..."
                            className="w-full bg-[#18181b] text-slate-200 pl-9 pr-8 py-1.5 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-indigo-500 font-medium placeholder:text-slate-500"
                          />
                          {nodeTableSearchQuery && (
                            <button
                              onClick={() => setNodeTableSearchQuery("")}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs bg-slate-800 hover:bg-slate-700 w-4 h-4 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                              title="Clear search"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* Custom Scrollable Filter Group Cluster Dropdown */}
                        {/* Custom Scrollable Filter Group Cluster Dropdown */}
                        <div ref={nodeGroupDropdownRef} className="relative flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNodeGroupDropdownOpen(prev => !prev);
                              setIsNodeProtocolDropdownOpen(false);
                            }}
                            className={`w-7 h-7 rounded-xl border flex items-center justify-center transition-all shadow-sm cursor-pointer ${
                              nodeGroupFilter !== "all" || isNodeGroupDropdownOpen
                                ? "bg-indigo-600 text-white border-indigo-400 shadow-indigo-500/30"
                                : "bg-[#18181b] hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800"
                            }`}
                            title="Filter Cluster Group"
                          >
                            <Filter className="w-3.5 h-3.5" />
                          </button>

                          {isNodeGroupDropdownOpen && (
                            <div className="absolute top-full left-0 mt-2 w-56 max-h-56 overflow-y-auto rounded-2xl bg-[#141416] border border-slate-800/90 p-1.5 shadow-2xl shadow-black z-50 space-y-0.5 scrollbar-thin scrollbar-thumb-slate-700">
                              <button
                                type="button"
                                onClick={() => {
                                  setNodeGroupFilter("all");
                                  setIsNodeGroupDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeGroupFilter === "all"
                                    ? "bg-indigo-500/20 text-indigo-300 font-bold"
                                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                                }`}
                              >
                                <span>All Cluster Groups</span>
                                {nodeGroupFilter === "all" && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                              </button>

                              <div className="my-1 border-t border-slate-800/80"></div>

                              {(() => {
                                const set = new Set<string>();
                                servers.forEach(s => {
                                  if (s.group && !isUpsServer(s) && !isNtiServer(s)) set.add(s.group);
                                });
                                return Array.from(set).sort();
                              })().map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => {
                                    setNodeGroupFilter(g);
                                    setIsNodeGroupDropdownOpen(false);
                                  }}
                                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                    nodeGroupFilter === g
                                      ? "bg-indigo-500/20 text-indigo-300 font-bold"
                                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                                  }`}
                                >
                                  <span className="truncate">{g}</span>
                                  {nodeGroupFilter === g && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Custom Protocol Filter Dropdown */}
                        <div ref={nodeProtocolDropdownRef} className="relative flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNodeProtocolDropdownOpen(prev => !prev);
                              setIsNodeStatusDropdownOpen(false);
                              setIsNodeGroupDropdownOpen(false);
                            }}
                            className={`h-7 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all shadow-sm cursor-pointer ${
                              nodeProtocolFilter === "ping" || nodeProtocolFilter === "snmp" || nodeProtocolFilter === "zabbix" || isNodeProtocolDropdownOpen
                                ? "bg-indigo-600 text-white border-indigo-400 shadow-indigo-500/30"
                                : "bg-[#18181b] hover:bg-slate-800 text-slate-300 hover:text-white border-slate-800"
                            }`}
                            title="Filter Protocol"
                          >
                            <span className="truncate max-w-[130px]">
                              {nodeProtocolFilter === "ping"
                                ? "ICMP Ping"
                                : nodeProtocolFilter === "snmp"
                                ? "SNMP Traps"
                                : nodeProtocolFilter === "zabbix"
                                ? "Zabbix Agent"
                                : isId ? "Semua Protokol" : "All Protocols"}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                              nodeProtocolFilter === "ping" || nodeProtocolFilter === "snmp" || nodeProtocolFilter === "zabbix"
                                ? "bg-white/20 text-white"
                                : isNodeProtocolDropdownOpen
                                ? "bg-slate-700/60 text-slate-200 border border-slate-600/40"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/80 dark:border-slate-700"
                            }`}>
                              {nodeProtocolFilter === "ping"
                                ? servers.filter(s => !isServerInactive(s) && (s.monitoringType === "ping" || (s.monitoringType as string) === "icmp_ping") && !isUpsServer(s) && !isNtiServer(s)).length
                                : nodeProtocolFilter === "snmp"
                                ? servers.filter(s => !isServerInactive(s) && s.monitoringType === "snmp" && !isUpsServer(s) && !isNtiServer(s)).length
                                : nodeProtocolFilter === "zabbix"
                                ? servers.filter(s => !isServerInactive(s) && (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent") && !isUpsServer(s) && !isNtiServer(s)).length
                                : servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length}
                            </span>
                            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isNodeProtocolDropdownOpen ? "rotate-180 text-white" : ""}`} />
                          </button>

                          {isNodeProtocolDropdownOpen && (
                            <div className="absolute top-full left-0 mt-2 w-56 rounded-2xl bg-[#141416] border border-slate-800/90 p-1.5 shadow-2xl shadow-black z-50 space-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("all");
                                  setIsNodeProtocolDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "all" || nodeProtocolFilter === "bermasalah" || nodeProtocolFilter === "peringatan" || nodeProtocolFilter === "inactive"
                                    ? "bg-slate-200/90 dark:bg-slate-800/90 text-slate-900 dark:text-white font-bold border border-slate-300 dark:border-slate-700"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white"
                                }`}
                              >
                                <span>{isId ? "Semua Protokol" : "All Protocols"}</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                  {servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>

                              <div className="my-1 border-t border-slate-800/80"></div>

                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("ping");
                                  setIsNodeProtocolDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "ping"
                                    ? "bg-slate-200/90 dark:bg-slate-800/90 text-slate-900 dark:text-white font-bold border border-slate-300 dark:border-slate-700"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-black dark:bg-white"></span>
                                  <span>ICMP Ping</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                  {servers.filter(s => !isServerInactive(s) && (s.monitoringType === "ping" || (s.monitoringType as string) === "icmp_ping") && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("snmp");
                                  setIsNodeProtocolDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "snmp"
                                    ? "bg-slate-200/90 dark:bg-slate-800/90 text-slate-900 dark:text-white font-bold border border-slate-300 dark:border-slate-700"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-black dark:bg-white"></span>
                                  <span>SNMP Traps</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                  {servers.filter(s => !isServerInactive(s) && s.monitoringType === "snmp" && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("zabbix");
                                  setIsNodeProtocolDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "zabbix"
                                    ? "bg-slate-200/90 dark:bg-slate-800/90 text-slate-900 dark:text-white font-bold border border-slate-300 dark:border-slate-700"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-black dark:bg-white"></span>
                                  <span>Zabbix Agent</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                  {servers.filter(s => !isServerInactive(s) && (s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent") && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Custom Status Filter Dropdown */}
                        <div ref={nodeStatusDropdownRef} className="relative flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNodeStatusDropdownOpen(prev => !prev);
                              setIsNodeProtocolDropdownOpen(false);
                              setIsNodeGroupDropdownOpen(false);
                            }}
                            className={`h-7 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all shadow-sm cursor-pointer ${
                              nodeProtocolFilter === "bermasalah"
                                ? "bg-rose-600 text-white border-rose-400 shadow-rose-500/30"
                                : nodeProtocolFilter === "peringatan"
                                ? "bg-amber-600 text-white border-amber-400 shadow-amber-500/30"
                                : nodeProtocolFilter === "inactive"
                                ? "bg-slate-700 text-white border-slate-500 shadow-slate-500/30"
                                : isNodeStatusDropdownOpen
                                ? "bg-slate-800 text-white border-slate-600"
                                : "bg-[#18181b] hover:bg-slate-800 text-slate-300 hover:text-white border-slate-800"
                            }`}
                            title={isId ? "Filter Status Server" : "Filter Server Status"}
                          >
                            <span className="truncate max-w-[130px]">
                              {nodeProtocolFilter === "bermasalah"
                                ? "DOWN"
                                : nodeProtocolFilter === "peringatan"
                                ? "WARNING"
                                : nodeProtocolFilter === "inactive"
                                ? "INACTIVE NODES"
                                : isId ? "Semua Status" : "All Status"}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                              nodeProtocolFilter === "bermasalah" || nodeProtocolFilter === "peringatan" || nodeProtocolFilter === "inactive"
                                ? "bg-white/20 text-white"
                                : "bg-slate-800 text-slate-400"
                            }`}>
                              {nodeProtocolFilter === "bermasalah"
                                ? servers.filter(s => !isServerInactive(s) && isServerDown(s) && !isUpsServer(s) && !isNtiServer(s)).length
                                : nodeProtocolFilter === "peringatan"
                                ? servers.filter(s => !isServerInactive(s) && isServerWarning(s) && !isUpsServer(s) && !isNtiServer(s)).length
                                : nodeProtocolFilter === "inactive"
                                ? servers.filter(s => Boolean(s.isInactive) && !isUpsServer(s) && !isNtiServer(s)).length
                                : servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length}
                            </span>
                            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isNodeStatusDropdownOpen ? "rotate-180 text-white" : ""}`} />
                          </button>

                          {isNodeStatusDropdownOpen && (
                            <div className="absolute top-full left-0 mt-2 w-56 rounded-2xl bg-[#141416] border border-slate-800/90 p-1.5 shadow-2xl shadow-black z-50 space-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("all");
                                  setIsNodeStatusDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "all" || nodeProtocolFilter === "ping" || nodeProtocolFilter === "snmp" || nodeProtocolFilter === "zabbix"
                                    ? "bg-slate-200/90 dark:bg-slate-800/90 text-slate-900 dark:text-white font-bold border border-slate-300 dark:border-slate-700"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-black dark:bg-white"></span>
                                  <span>{isId ? "Semua Status (All)" : "All Status (All)"}</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                  {servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>

                              <div className="my-1 border-t border-slate-800/80"></div>

                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("bermasalah");
                                  setIsNodeStatusDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "bermasalah"
                                    ? "bg-rose-500/20 text-rose-300 font-bold"
                                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                                  <span>DOWN / Offline</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                  {servers.filter(s => !isServerInactive(s) && isServerDown(s) && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("peringatan");
                                  setIsNodeStatusDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "peringatan"
                                    ? "bg-amber-500/20 text-amber-300 font-bold"
                                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                  <span>WARNING</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  {servers.filter(s => !isServerInactive(s) && isServerWarning(s) && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setNodeProtocolFilter("inactive");
                                  setIsNodeStatusDropdownOpen(false);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                                  nodeProtocolFilter === "inactive"
                                    ? "bg-slate-700/50 text-slate-200 font-bold"
                                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                                  <span>INACTIVE NODES</span>
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-800 text-slate-400">
                                  {servers.filter(s => Boolean(s.isInactive) && !isUpsServer(s) && !isNtiServer(s)).length}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Active Filter Indicator Bar */}
                  {(nodeGroupFilter !== "all" || (nodeProtocolFilter !== "all") || nodeTableSearchQuery) && (
                    <div className="flex items-center gap-2 pt-1 pb-1 flex-wrap">
                      {nodeGroupFilter !== "all" && (
                        <span className="text-xs font-semibold text-indigo-300 bg-indigo-500/20 border border-indigo-500/30 px-3 py-1 rounded-xl flex items-center gap-2 shadow-sm">
                          <span>Group: <strong className="text-white">{nodeGroupFilter}</strong></span>
                          <button
                            onClick={() => setNodeGroupFilter("all")}
                            className="hover:text-white text-slate-400 font-bold ml-1 cursor-pointer bg-slate-800 hover:bg-slate-700 w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] transition-colors"
                            title="Clear group filter"
                          >
                            ✕
                          </button>
                        </span>
                      )}

                      {(nodeProtocolFilter === "ping" || nodeProtocolFilter === "snmp" || nodeProtocolFilter === "zabbix") && (
                        <span className="text-xs font-semibold text-indigo-300 bg-indigo-500/20 border border-indigo-500/30 px-3 py-1 rounded-xl flex items-center gap-2 shadow-sm">
                          <span>Protocol: <strong className="text-white">{nodeProtocolFilter === "ping" ? "ICMP Ping" : nodeProtocolFilter === "snmp" ? "SNMP Traps" : "Zabbix Agent"}</strong></span>
                          <button
                            onClick={() => setNodeProtocolFilter("all")}
                            className="hover:text-white text-slate-400 font-bold ml-1 cursor-pointer bg-slate-800 hover:bg-slate-700 w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] transition-colors"
                            title="Clear protocol filter"
                          >
                            ✕
                          </button>
                        </span>
                      )}

                      {(nodeProtocolFilter === "bermasalah" || nodeProtocolFilter === "peringatan" || nodeProtocolFilter === "inactive") && (
                        <span className={`text-xs font-semibold px-3 py-1 rounded-xl flex items-center gap-2 shadow-sm ${
                          nodeProtocolFilter === "bermasalah"
                            ? "text-rose-300 bg-rose-500/20 border border-rose-500/30"
                            : nodeProtocolFilter === "peringatan"
                            ? "text-amber-300 bg-amber-500/20 border border-amber-500/30"
                            : "text-slate-300 bg-slate-700/50 border border-slate-600"
                        }`}>
                          <span>Status: <strong className="text-white">{nodeProtocolFilter === "bermasalah" ? "DOWN" : nodeProtocolFilter === "peringatan" ? "WARNING" : "INACTIVE NODES"}</strong></span>
                          <button
                            onClick={() => setNodeProtocolFilter("all")}
                            className="hover:text-white text-slate-400 font-bold ml-1 cursor-pointer bg-slate-800 hover:bg-slate-700 w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] transition-colors"
                            title="Clear status filter"
                          >
                            ✕
                          </button>
                        </span>
                      )}

                      {nodeTableSearchQuery && (
                        <span className="text-xs font-semibold text-indigo-300 bg-indigo-500/20 border border-indigo-500/30 px-3 py-1 rounded-xl flex items-center gap-2 shadow-sm">
                          <span>Search: <strong className="text-white">"{nodeTableSearchQuery}"</strong></span>
                          <button
                            onClick={() => setNodeTableSearchQuery("")}
                            className="hover:text-white text-slate-400 font-bold ml-1 cursor-pointer bg-slate-800 hover:bg-slate-700 w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] transition-colors"
                            title="Clear search query"
                          >
                            ✕
                          </button>
                        </span>
                      )}

                      <span className="text-xs font-mono font-semibold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-xl">
                        Results: {servers.filter(s => {
                          if (isUpsServer(s) || isNtiServer(s)) return false;
                          if (nodeGroupFilter !== "all" && s.group !== nodeGroupFilter) return false;
                          
                          if (nodeProtocolFilter === "peringatan") {
                            if (isServerInactive(s) || isServerDown(s) || !isServerWarning(s)) return false;
                          } else if (nodeProtocolFilter === "bermasalah") {
                            if (isServerInactive(s) || !isServerDown(s)) return false;
                          } else if (nodeProtocolFilter === "inactive") {
                            if (!isServerInactive(s)) return false;
                          } else if (nodeProtocolFilter === "all") {
                            if (isServerInactive(s)) return false;
                          } else {
                            if (isServerInactive(s)) return false;
                            if (nodeProtocolFilter === "snmp" && s.monitoringType !== "snmp") return false;
                            if (nodeProtocolFilter === "zabbix" && s.monitoringType !== "zabbix" && s.monitoringType !== "zabbix_agent") return false;
                            if (nodeProtocolFilter === "ping" && s.monitoringType !== "ping" && (s.monitoringType as string) !== "icmp_ping") return false;
                          }

                          if (nodeTableSearchQuery.trim() && !matchServerSearch(s, nodeTableSearchQuery)) {
                            return false;
                          }

                          return true;
                        }).length} Nodes
                      </span>

                      <button
                        onClick={() => {
                          setNodeGroupFilter("all");
                          setNodeProtocolFilter("all");
                          setNodeTableSearchQuery("");
                        }}
                        className="text-xs text-slate-500 hover:text-slate-300 underline ml-2 cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    </div>
                  )}

                  {/* GRID CARD VIEW MODE */}
                  {nodeDisplayMode === "cards" ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                      {servers
                        .filter(s => {
                          if (isUpsServer(s) || isNtiServer(s)) return false;
                          if (nodeGroupFilter !== "all" && s.group !== nodeGroupFilter) return false;
                          
                          // Check protocol/status filter first
                          if (nodeProtocolFilter === "peringatan") {
                            if (isServerInactive(s) || isServerDown(s) || !isServerWarning(s)) return false;
                          } else if (nodeProtocolFilter === "bermasalah") {
                            if (isServerInactive(s) || !isServerDown(s)) return false;
                          } else if (nodeProtocolFilter === "inactive") {
                            if (!isServerInactive(s)) return false;
                          } else if (nodeProtocolFilter === "all") {
                            if (isServerInactive(s)) return false;
                          } else {
                            if (isServerInactive(s)) return false;
                            if (nodeProtocolFilter === "snmp" && s.monitoringType !== "snmp") return false;
                            if (nodeProtocolFilter === "zabbix" && s.monitoringType !== "zabbix" && s.monitoringType !== "zabbix_agent") return false;
                            if (nodeProtocolFilter === "ping" && s.monitoringType !== "ping" && (s.monitoringType as string) !== "icmp_ping") return false;
                          }

                          if (nodeTableSearchQuery.trim() && !matchServerSearch(s, nodeTableSearchQuery)) {
                            return false;
                          }

                          return true;
                        })
                        .sort((a, b) => {
                          if (tableSortField === "name") {
                            const res = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
                            return tableSortDirection === "asc" ? res : -res;
                          }
                          const scoreA = getServerStatusPriorityScore(a);
                          const scoreB = getServerStatusPriorityScore(b);
                          if (scoreA !== scoreB) {
                            return tableSortDirection === "asc" ? scoreA - scoreB : scoreB - scoreA;
                          }
                          return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
                        })
                        .map((srv) => {
                          const hasBeenScanned = Boolean(
                            (srv.detectedServices && srv.detectedServices.length > 0) ||
                            (srv.activeServices && srv.activeServices.length > 0)
                          );
                          const isSshActive = Boolean(
                            !srv.isInactive &&
                            hasBeenScanned && (
                              srv.is_ssh_active ||
                              (srv.detectedServices && srv.detectedServices.some(s => (s.status === "active" || !s.status) && (s.port === 22 || s.port === Number(srv.details?.sshPort) || s.port === 60022 || s.port === 3022 || s.port === 2222 || s.port === 22002 || s.name.toLowerCase().includes("ssh")))) ||
                              (srv.activeServices && srv.activeServices.some(s => s.toLowerCase().includes("ssh") || s.toLowerCase().includes("port 22")))
                            )
                          );
                          const isRdpActive = Boolean(
                            !srv.isInactive &&
                            hasBeenScanned && (
                              srv.is_rdp_active ||
                              (srv.detectedServices && srv.detectedServices.some(s => (s.status === "active" || !s.status) && (s.port === 3389 || s.port === Number(srv.details?.rdpPort) || s.port === 3390 || s.name.toLowerCase().includes("rdp")))) ||
                              (srv.activeServices && srv.activeServices.some(s => s.toLowerCase().includes("rdp") || s.includes("3389")))
                            )
                          );
                          return (
                            <div 
                              key={srv.id} 
                              className="node-protocol-card bg-[#18181b]/90 border border-slate-800/90 hover:border-indigo-500/50 rounded-2xl p-5 flex flex-col justify-between transition-all hover:shadow-xl hover:shadow-indigo-500/10 group relative overflow-hidden"
                            >
                              {/* Top Status Indicator Bar */}
                              <div className={`absolute top-0 left-0 right-0 h-1 ${
                                srv.isInactive ? 'bg-slate-700' :
                                srv.status === 'online' ? 'bg-emerald-500' :
                                srv.status === 'warning' ? 'bg-amber-500' : 'bg-rose-500'
                              }`} />

                              <div className="space-y-3">
                                {/* Card Header: Icon, Name & Status Badge */}
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                      srv.isInactive ? 'bg-slate-900 border-slate-800 text-slate-500' :
                                      srv.status === 'online' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                                      srv.status === 'warning' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                                      'bg-rose-500/10 border-rose-500/20 text-rose-400'
                                    }`}>
                                      <ServerIcon className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <h3 className="font-bold text-slate-100 text-sm truncate group-hover:text-indigo-300 transition-colors" title={srv.name}>{srv.name}</h3>
                                      <div className="font-mono text-xs text-slate-400 font-medium">{srv.ip}</div>
                                    </div>
                                  </div>

                                  {(() => {
                                    const isDown = isServerDown(srv);
                                    const isWarn = isServerWarning(srv);
                                    const warnInfo = getServerWarningDetails(srv);

                                    if (srv.isInactive) {
                                      return (
                                        <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold font-mono border bg-slate-800 text-slate-400 border-slate-700">
                                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                          Inactive
                                        </span>
                                      );
                                    }

                                    if (isDown) {
                                      return (
                                        <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold font-mono border bg-rose-500/10 text-rose-400 border-rose-500/20">
                                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                                          Down
                                        </span>
                                      );
                                    }

                                    if (isWarn) {
                                      const warnInfo = getServerWarningDetails(srv, isId);
                                      return (
                                        <div className="relative group/warn flex flex-col items-end shrink-0">
                                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold font-mono border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 cursor-help transition-all group-hover/warn:bg-amber-500/20 group-hover/warn:border-amber-500/50">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                            Warning
                                          </span>
                                          {warnInfo.summary && (
                                            <span className="text-[9px] font-mono font-medium text-amber-600 dark:text-amber-400/90 mt-0.5 max-w-[110px] truncate" title={warnInfo.summary}>
                                              {warnInfo.summary}
                                            </span>
                                          )}

                                          {/* Floating Tooltip on Hover */}
                                          <div className="absolute top-full right-0 mt-1.5 hidden group-hover/warn:flex flex-col gap-1.5 z-50 min-w-[240px] max-w-sm p-3 rounded-2xl bg-white dark:bg-[#18181c] border border-amber-400 dark:border-amber-500/50 shadow-2xl shadow-slate-400/30 dark:shadow-black/90 pointer-events-none text-left backdrop-blur-md">
                                            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/80 pb-1.5 font-mono">
                                              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                                <span>{isId ? "Pemicu Peringatan" : "Warning Triggers"}</span>
                                              </div>
                                              <span className="text-[9px] font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700/60">
                                                {isId ? "Detail Metrik" : "Metric Details"}
                                              </span>
                                            </div>
                                            <ul className="text-[11px] space-y-1 pt-0.5 font-sans">
                                              {warnInfo.reasons.map((r, rIdx) => (
                                                <li key={rIdx} className="flex items-start gap-1.5">
                                                  <span className="text-amber-500 font-bold mt-0.5 shrink-0 text-xs">⚠️</span>
                                                  <span className="text-slate-800 dark:text-slate-100 font-medium leading-snug">{r}</span>
                                                </li>
                                              ))}
                                            </ul>
                                            <div className="text-[10px] text-amber-700 dark:text-amber-300/80 font-mono pt-1.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                                              <span className="flex items-center gap-1">
                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                                {isId ? "Status: Perlu Perhatian" : "Status: Needs Attention"}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    }

                                    return (
                                      <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold font-mono border bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                        Online
                                      </span>
                                    );
                                  })()}
                                </div>

                                {/* Metadata Chips: Group, OS, Protocol */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] bg-slate-900 text-slate-300 px-2 py-0.5 rounded border border-slate-800 font-semibold">
                                    {srv.group}
                                  </span>
                                  {srv.operatingSystem && (
                                    <span className="text-[10px] bg-slate-800/80 text-slate-400 px-2 py-0.5 rounded border border-slate-700 font-mono">
                                      {srv.operatingSystem}
                                    </span>
                                  )}
                                  <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-semibold border ${
                                    srv.monitoringType === "snmp"
                                      ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                      : srv.monitoringType === "zabbix" || srv.monitoringType === "zabbix_agent"
                                      ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                                      : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                                  }`}>
                                    {srv.monitoringType === "snmp" ? "SNMP" : srv.monitoringType === "zabbix" || srv.monitoringType === "zabbix_agent" ? "Zabbix Agent" : "ICMP Ping"}
                                  </span>
                                </div>

                                {/* Key Performance Telemetry Box */}
                                <div className="node-telemetry-box grid grid-cols-2 gap-2 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80 font-mono">
                                  <div>
                                    <span className="text-[9px] text-slate-500 uppercase tracking-wider block">SLA Rate</span>
                                    <span className="font-bold text-indigo-400 text-xs">
                                      {srv.isInactive ? 'N/A' : `${typeof srv.sla === "number" ? (srv.sla === 100 ? "100" : srv.sla.toFixed(2)) : srv.sla}%`}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Latency / Resp</span>
                                    <span className="font-bold text-slate-200 text-xs">
                                      {srv.status === 'offline' ? (
                                        <span className="text-rose-400"><LiveDowntimeTimer startTime={srv.downSince} fallbackTime={srv.lastChecked} /></span>
                                      ) : srv.latency && srv.latency > 0 ? (
                                        `${Math.max(1, Math.round(srv.latency))} ms`
                                      ) : (
                                        '-'
                                      )}
                                    </span>
                                  </div>
                                </div>

                                {/* Active Services Chips */}
                                <div className="space-y-1">
                                  <span className="text-[9px] text-slate-500 uppercase font-mono block">Active Services & Ports</span>
                                  {(() => {
                                    const badges = getServerServiceBadges(srv);
                                    if (badges.length === 0) {
                                      return (
                                        <span className="inline-flex items-center gap-1 text-[9px] bg-slate-900/80 text-amber-400/90 px-2 py-0.5 rounded border border-amber-500/20 font-mono">
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                                          Not scanned yet (Run Port Scan)
                                        </span>
                                      );
                                    }
                                    return (
                                      <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto custom-scrollbar">
                                        {badges.map((badge, sIdx) => (
                                          <span 
                                            key={sIdx} 
                                            className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded border font-mono font-medium transition-colors ${
                                              badge.isDown 
                                                ? "bg-rose-500/15 text-rose-300 border-rose-500/30" 
                                                : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-700"
                                            }`}
                                            title={badge.isDown ? `${badge.displayName} - DOWN / Inactive` : `${badge.displayName} - Active`}
                                          >
                                            <span className={`w-1.5 h-1.5 rounded-full ${badge.isDown ? "bg-rose-500 animate-pulse" : "bg-slate-700 dark:bg-slate-300"}`}></span>
                                            {badge.displayName}
                                          </span>
                                        ))}
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>

                              {/* Card Action Footer with Prominent 'Login SSH' Button */}
                              <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                                <button
                                  onClick={() => handleOpenDbServerSsh(srv)}
                                  disabled={!isSshActive}
                                  className={`flex-1 py-2 px-3 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 border shadow-lg ${
                                    isSshActive
                                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white border-emerald-400/30 shadow-emerald-500/20 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                                      : "bg-slate-800/40 text-slate-500 border-slate-800/60 cursor-not-allowed opacity-50"
                                  }`}
                                  title={isSshActive ? "Open Remote SSH Shell Terminal" : "SSH port inactive"}
                                >
                                  <Terminal className="w-4 h-4 text-emerald-200" />
                                  <span>SSH Login</span>
                                </button>

                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleOpenRdp(srv)}
                                    disabled={!isRdpActive}
                                    className={`p-2 rounded-xl transition-all border ${
                                      isRdpActive
                                        ? "action-btn-rdp cursor-pointer shadow-sm"
                                        : "action-btn-disabled cursor-not-allowed opacity-50 pointer-events-none"
                                    }`}
                                    title={isRdpActive ? "Remote RDP Desktop" : "RDP port inactive"}
                                  >
                                    <Monitor className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() => handleOpenServiceDiscovery(srv)}
                                    className="p-2 rounded-xl action-btn-services transition-all cursor-pointer shadow-sm"
                                    title="Scan Active Services & Ports"
                                  >
                                    <Layers className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() => handleOpenDowntimeHistory(srv)}
                                    className="p-2 rounded-xl action-btn-history transition-all cursor-pointer shadow-sm"
                                    title="View Server Outage & Incident History"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() => handleStartEditServer(srv)}
                                    className="p-2 rounded-xl action-btn-edit transition-all cursor-pointer shadow-sm"
                                    title="Edit Server"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() => handleDeleteServer(srv.id, srv.name)}
                                    className="p-2 rounded-xl action-btn-delete transition-all cursor-pointer shadow-sm"
                                    title="Delete Server"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                      {servers.filter(s => {
                        if (isUpsServer(s) || isNtiServer(s)) return false;
                        if (nodeGroupFilter !== "all" && s.group !== nodeGroupFilter) return false;
                        if (nodeTableSearchQuery.trim()) {
                          return matchServerSearch(s, nodeTableSearchQuery);
                        }
                        if (nodeProtocolFilter === "peringatan") return !isServerInactive(s) && (s.status === "warning" || (checkServerOrServiceIssue(s) && s.status !== "offline"));
                        if (nodeProtocolFilter === "bermasalah") return !isServerInactive(s) && (s.status === "offline" || checkServerOrServiceIssue(s));
                        if (nodeProtocolFilter === "inactive") return Boolean(s.isInactive);
                        if (isServerInactive(s)) return false;
                        if (nodeProtocolFilter === "ping") return s.monitoringType === "ping" || (s.monitoringType as any) === "icmp_ping";
                        if (nodeProtocolFilter === "snmp") return s.monitoringType === "snmp";
                        if (nodeProtocolFilter === "zabbix") return s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent";
                        return true;
                      }).length === 0 && (
                        <div className="col-span-full py-12 text-center text-slate-500 italic bg-slate-900/30 rounded-2xl border border-slate-800/60">
                          No server cards found matching current filter criteria.
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Scrollable Table Container */
                    <div className="overflow-y-auto max-h-[750px] rounded-2xl border border-slate-800/80 bg-slate-950/40 custom-scrollbar pr-1">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-[#18181b] border-b border-slate-800 text-slate-400 text-[10px] uppercase font-mono tracking-wider select-none">
                          <th 
                            onClick={() => {
                              if (tableSortField === "name") {
                                if (tableSortDirection === "asc") setTableSortDirection("desc");
                                else { setTableSortField(null); setTableSortDirection("asc"); }
                              } else {
                                setTableSortField("name");
                                setTableSortDirection("asc");
                              }
                            }}
                            className="py-3 px-4 cursor-pointer hover:text-white transition-colors"
                          >
                            <div className="flex items-center gap-1.5">
                              <span>Server Name</span>
                              {tableSortField === "name" ? (
                                tableSortDirection === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-indigo-400" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-400" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-500 opacity-60 hover:opacity-100" />
                              )}
                            </div>
                          </th>
                          <th className="py-3 px-4">IP Address</th>
                          <th className="py-3 px-4">Cluster Group / OS</th>
                          <th className="py-3 px-4 text-center">Monitoring Protocol</th>
                          <th 
                            onClick={() => {
                              if (tableSortField === "status") {
                                if (tableSortDirection === "asc") setTableSortDirection("desc");
                                else { setTableSortField(null); setTableSortDirection("asc"); }
                              } else {
                                setTableSortField("status");
                                setTableSortDirection("asc");
                              }
                            }}
                            className="py-3 px-4 text-center cursor-pointer hover:text-white transition-colors"
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              <span>Status</span>
                              {tableSortField === "status" ? (
                                tableSortDirection === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-indigo-400" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-400" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-500 opacity-60 hover:opacity-100" />
                              )}
                            </div>
                          </th>
                          <th className="py-3 px-4 text-center">SLA</th>
                          <th className="py-3 px-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40 text-xs font-medium">
                        {servers
                          .filter(s => {
                            if (isUpsServer(s) || isNtiServer(s)) return false;
                            if (nodeGroupFilter !== "all" && s.group !== nodeGroupFilter) return false;

                            // When search query is entered, search across ALL protocols and nodes!
                            if (nodeTableSearchQuery.trim()) {
                              return matchServerSearch(s, nodeTableSearchQuery);
                            }

                            // Otherwise, filter by selected protocol tab
                            if (nodeProtocolFilter === "peringatan") return !isServerInactive(s) && !isServerDown(s) && isServerWarning(s);
                            if (nodeProtocolFilter === "bermasalah") return !isServerInactive(s) && isServerDown(s);
                            if (nodeProtocolFilter === "inactive") return Boolean(s.isInactive);
                            if (isServerInactive(s)) return false;
                            if (nodeProtocolFilter === "ping") return s.monitoringType === "ping" || (s.monitoringType as any) === "icmp_ping";
                            if (nodeProtocolFilter === "snmp") return s.monitoringType === "snmp";
                            if (nodeProtocolFilter === "zabbix") return s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent";
                            return true;
                          })
                          .sort((a, b) => {
                            if (tableSortField === "name") {
                              const res = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
                              return tableSortDirection === "asc" ? res : -res;
                            }
                            const scoreA = getServerStatusPriorityScore(a);
                            const scoreB = getServerStatusPriorityScore(b);
                            if (scoreA !== scoreB) {
                              return tableSortDirection === "asc" ? scoreA - scoreB : scoreB - scoreA;
                            }
                            return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
                          })
                          .map((srv) => {
                            const hasBeenScanned = Boolean(
                              (srv.detectedServices && srv.detectedServices.length > 0) ||
                              (srv.activeServices && srv.activeServices.length > 0)
                            );
                            const isSshActive = Boolean(
                              !srv.isInactive &&
                              hasBeenScanned && (
                                srv.is_ssh_active ||
                                (srv.detectedServices && srv.detectedServices.some(s => (s.status === "active" || !s.status) && (s.port === 22 || s.port === Number(srv.details?.sshPort) || s.port === 60022 || s.port === 3022 || s.port === 2222 || s.port === 22002 || s.name.toLowerCase().includes("ssh")))) ||
                                (srv.activeServices && srv.activeServices.some(s => s.toLowerCase().includes("ssh") || s.toLowerCase().includes("port 22")))
                              )
                            );
                            const isRdpActive = Boolean(
                              !srv.isInactive &&
                              hasBeenScanned && (
                                srv.is_rdp_active ||
                                (srv.detectedServices && srv.detectedServices.some(s => (s.status === "active" || !s.status) && (s.port === 3389 || s.port === Number(srv.details?.rdpPort) || s.port === 3390 || s.name.toLowerCase().includes("rdp")))) ||
                                (srv.activeServices && srv.activeServices.some(s => s.toLowerCase().includes("rdp") || s.includes("3389")))
                              )
                            );
                            return (
                            <tr key={srv.id} className="hover:bg-slate-900/40 transition-colors">
                              <td className="py-2.5 px-4">
                                <div className="font-bold text-slate-200">{srv.name}</div>
                              </td>
                              <td className="py-2.5 px-4 font-mono text-slate-400">
                                <div>{srv.ip}</div>
                                {hasBeenScanned && (
                                  <div className="flex flex-wrap gap-1 mt-1 max-w-xs" title="Detected Active Services & Ports">
                                    {getServerServiceBadges(srv).map((badge, sIdx) => (
                                      <span 
                                        key={sIdx} 
                                        className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded border font-mono font-medium transition-colors ${
                                          badge.isDown 
                                            ? "bg-rose-500/15 text-rose-300 border-rose-500/30" 
                                            : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-700"
                                        }`}
                                        title={badge.isDown ? `${badge.displayName} - DOWN / Inactive` : `${badge.displayName} - Active`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${badge.isDown ? "bg-rose-500 animate-pulse" : "bg-slate-700 dark:bg-slate-300"}`}></span>
                                        {badge.displayName}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="flex flex-col gap-0.5">
                                  <span className="w-fit text-[10px] bg-slate-900 text-slate-300 px-2 py-0.5 rounded border border-slate-800 font-semibold">
                                    {srv.group}
                                  </span>
                                  {srv.operatingSystem && (
                                    <span className="text-[10px] text-slate-500 font-sans">
                                      {srv.operatingSystem}
                                    </span>
                                  )}
                                  {(srv.hasSsl || srv.details?.hasSsl || srv.sslExpiryDate || (/[a-zA-Z]/i.test(srv.ip || srv.name) && !(srv.ip || "").startsWith("192.") && !(srv.ip || "").startsWith("10.") && !(srv.ip || "").startsWith("172.") && !(srv.ip || "").includes("localhost"))) && (
                                     <div className="mt-0.5">
                                       {srv.sslIsExpired || (srv.sslDaysRemaining !== undefined && srv.sslDaysRemaining <= 0) ? (
                                         <span className="inline-flex items-center gap-1 text-[9px] bg-rose-500/20 text-rose-300 font-bold px-1.5 py-0.5 rounded border border-rose-500/30" title={srv.sslExpiryDate ? `SSL Expired: ${new Date(srv.sslExpiryDate).toLocaleDateString('en-US')}` : 'SSL Expired'}>
                                           <Lock className="w-2.5 h-2.5 text-rose-400" /> SSL EXPIRED
                                         </span>
                                       ) : (
                                         <span className="inline-flex items-center gap-1 text-[9px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.5 rounded border border-emerald-500/30">
                                           <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" /> SSL: {srv.sslDaysRemaining !== undefined ? `${srv.sslDaysRemaining}d` : "Valid"}
                                         </span>
                                       )}
                                     </div>
                                   )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-4 font-mono text-[10px] text-slate-400 text-center">
                                <div className="inline-flex flex-col items-center gap-1">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                                    {srv.monitoringType === "snmp" ? "SNMP TRAPS" : srv.monitoringType === "zabbix" || srv.monitoringType === "zabbix_agent" ? "ZABBIX AGENT" : "ICMP PING"}
                                  </span>

                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {srv.monitoringType === "snmp" ? (
                                      `Community: ${srv.details?.snmpCommunity || "public"} (${srv.details?.snmpVersion || "v2c"})`
                                    ) : srv.monitoringType === "zabbix" || srv.monitoringType === "zabbix_agent" ? (
                                      `Port: ${srv.details?.zabbixPort || 10050} (${srv.details?.zabbixVersion || "6.0"})`
                                    ) : (
                                      `Ping (${srv.status === 'offline' ? 'Offline' : srv.latency && srv.latency > 0 ? `${Math.max(1, Math.round(srv.latency))} ms` : '-'})`
                                    )}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                {(() => {
                                  const isDown = isServerDown(srv);
                                  const isWarn = isServerWarning(srv);
                                  const warnInfo = getServerWarningDetails(srv, isId);

                                  if (srv.isInactive) {
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                        Inactive
                                      </span>
                                    );
                                  }

                                  if (isDown) {
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                                        Down • <LiveDowntimeTimer startTime={srv.downSince} fallbackTime={srv.lastChecked} />
                                      </span>
                                    );
                                  }

                                  if (isWarn) {
                                    return (
                                      <div className="relative group/warn inline-flex flex-col items-center">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 cursor-help transition-all shadow-sm">
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                          Warning
                                        </span>
                                        {warnInfo.summary && (
                                          <span className="text-[9px] font-mono font-medium text-slate-900 dark:text-white mt-0.5 tracking-tight max-w-[120px] truncate" title={warnInfo.summary}>
                                            {warnInfo.summary}
                                          </span>
                                        )}

                                        {/* Floating Tooltip on Hover */}
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/warn:flex flex-col gap-1.5 z-50 min-w-[240px] max-w-sm p-3 rounded-2xl bg-white dark:bg-[#18181c] border border-amber-400 dark:border-amber-500/50 shadow-2xl shadow-slate-400/30 dark:shadow-black/90 pointer-events-none text-left backdrop-blur-md">
                                          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/80 pb-1.5 font-mono">
                                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                              <span>{isId ? "Pemicu Peringatan" : "Warning Triggers"}</span>
                                            </div>
                                            <span className="text-[9px] font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700/60">
                                              {isId ? "Detail Metrik" : "Metric Details"}
                                            </span>
                                          </div>
                                          <ul className="text-[11px] space-y-1 pt-0.5 font-sans">
                                            {warnInfo.reasons.map((r, rIdx) => (
                                              <li key={rIdx} className="flex items-start gap-1.5">
                                                <span className="text-amber-500 font-bold mt-0.5 shrink-0 text-xs">⚠️</span>
                                                <span className="text-slate-800 dark:text-slate-100 font-medium leading-snug">{r}</span>
                                              </li>
                                            ))}
                                          </ul>
                                          <div className="text-[10px] text-amber-700 dark:text-amber-300/80 font-mono pt-1.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                                            <span className="flex items-center gap-1">
                                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                              {isId ? "Status: Perlu Perhatian" : "Status: Needs Attention"}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  }

                                  return (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                      Online
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-900 dark:text-white">
                                {srv.isInactive ? (
                                  <span className="text-slate-400 text-xs font-normal" title="Excluded from SLA calculation">N/A (Excluded)</span>
                                ) : (
                                  `${typeof srv.sla === "number" ? (srv.sla === 100 ? "100" : srv.sla.toFixed(2)) : srv.sla}%`
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => handleOpenTerminal(srv)}
                                    disabled={!isSshActive}
                                    className={`p-1.5 rounded-lg transition-all border ${
                                      isSshActive
                                        ? "action-btn-ssh cursor-pointer shadow-sm"
                                        : "action-btn-disabled cursor-not-allowed pointer-events-none"
                                    }`}
                                    title={isSshActive ? `Remote SSH Terminal (${srv.name})` : "SSH port inactive"}
                                  >
                                    <Terminal className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleOpenRdp(srv)}
                                    disabled={!isRdpActive}
                                    className={`p-1.5 rounded-lg transition-all border ${
                                      isRdpActive
                                        ? "action-btn-rdp cursor-pointer shadow-sm"
                                        : "action-btn-disabled cursor-not-allowed pointer-events-none"
                                    }`}
                                    title={isRdpActive ? "Remote RDP Desktop" : "RDP port inactive"}
                                  >
                                    <Monitor className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleOpenServiceDiscovery(srv)}
                                    className="p-1.5 action-btn-services rounded-lg transition-all cursor-pointer shadow-sm"
                                    title="Scan Active Services & Ports"
                                  >
                                    <Layers className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleOpenDowntimeHistory(srv)}
                                    className="p-1.5 action-btn-history rounded-lg transition-all cursor-pointer shadow-sm"
                                    title="View Server Outage & Incident History"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleStartEditServer(srv)}
                                    className="p-1.5 action-btn-edit rounded-lg transition-all cursor-pointer shadow-sm"
                                    title="Edit Server"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteServer(srv.id, srv.name)}
                                    className="p-1.5 action-btn-delete rounded-lg transition-all cursor-pointer shadow-sm"
                                    title="Delete Server"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                          })}
                        {servers.filter(s => {
                          if (isUpsServer(s) || isNtiServer(s)) return false;
                          if (nodeProtocolFilter === "peringatan") return !isServerInactive(s) && (s.status === "warning" || (checkServerOrServiceIssue(s) && s.status !== "offline"));
                          if (nodeProtocolFilter === "bermasalah") return !isServerInactive(s) && (s.status === "offline" || checkServerOrServiceIssue(s));
                          if (nodeProtocolFilter === "inactive") return Boolean(s.isInactive);
                          if (isServerInactive(s)) return false;
                          if (nodeProtocolFilter === "ping") return s.monitoringType === "ping" || (s.monitoringType as any) === "icmp_ping";
                          if (nodeProtocolFilter === "snmp") return s.monitoringType === "snmp";
                          if (nodeProtocolFilter === "zabbix") return s.monitoringType === "zabbix" || s.monitoringType === "zabbix_agent";
                          return true;
                        }).length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-500 italic">
                              No server nodes found for this protocol filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

            {/* TAB CONTENT: NTI ENVIROMUX MONITOR */}
            {activeTab === "nti" && (
              <div id="tab-nti-content" className="space-y-6">
                <NtiEnviromuxDashboard 
                  servers={servers} 
                  logs={logs}
                  onAddServer={() => {
                    setIsAddServerOpen(true);
                    if (uniqueGroups.length > 0) setNewServerGroup(uniqueGroups[0]);
                  }}
                  onDeleteServer={handleDeleteServer}
                  onRefreshData={loadAllData}
                />
              </div>
            )}

            {/* TAB CONTENT: UPS POWER MONITOR */}
            {activeTab === "ups" && (
              <div id="tab-ups-content" className="space-y-6">
                <UpsPowerDashboard 
                  servers={servers} 
                  onAddServer={() => {
                    setNewServerType("ups");
                    setIsAddServerOpen(true);
                    if (uniqueGroups.length > 0) setNewServerGroup(uniqueGroups[0]);
                  }}
                  onEditServer={handleStartEditServer}
                  onDeleteServer={handleDeleteServer}
                />
              </div>
            )}

            {/* TAB CONTENT: LOG MONITOR */}
            {activeTab === "logs" && (
              <SystemLogsTab servers={servers} logs={logs} />
            )}

            {/* TAB CONTENT: CRON JOBS */}
            {activeTab === "crons" && (
              <CronTasksTab
                servers={servers}
                crons={crons}
                isScanningCrons={isScanningCrons}
                onScanRealCrons={handleScanRealCrons}
                onDeleteCronJob={handleDeleteCronJob}
                onTriggerCron={handleTriggerCron}
              />
            )}

            
            {/* TAB CONTENT: SERVICE MONITOR */}
            {activeTab === "services" && (
              <ServicesTab
                servers={servers}
                services={services}
                selectedServiceFilterServer={selectedServiceFilterServer}
                setSelectedServiceFilterServer={setSelectedServiceFilterServer}
                isScanningServices={isScanningServices}
                handleScanRealServices={handleScanRealServices}
              />
            )}

            {/* TAB CONTENT: DATABASE QUERY MONITOR */}
            {activeTab === "db_queries" && (
              <DatabaseQueryMonitorTab
                servers={servers}
                currentLanguage={currentLanguage}
              />
            )}

            {/* TAB CONTENT: MONITOR SERVICE */}
            {activeTab === "monitor_service" && (
              <MonitorServiceTab
                servers={servers}
                systemdServices={systemdServices}
                isScanningSystemd={isScanningSystemd}
                connectedSshServers={connectedSshServers}
                handleScanSystemdServices={handleScanSystemdServices}
                handleOpenTerminal={handleOpenTerminal}
              />
            )}

            {/* TAB CONTENT: LIST SERVER */}
            {activeTab === "list_server" && (
              <ListServerTab
                servers={servers}
                listServerSearchQuery={listServerSearchQuery}
                setListServerSearchQuery={setListServerSearchQuery}
                listServerStatusFilter={listServerStatusFilter}
                setListServerStatusFilter={setListServerStatusFilter}
                onOpenAddServer={() => setIsAddServerOpen(true)}
                onOpenEditServer={(srv) => {
                  setEditingServer(srv);
                  setIsEditServerOpen(true);
                }}
                onDeleteServer={async (srv) => {
                  if (!window.confirm(`Delete server '${srv.name}'?`)) return;
                  try {
                    await deleteServer(srv.id);
                    loadAllData(true);
                    triggerNotification("success", `Server '${srv.name}' deleted successfully.`);
                  } catch (err: any) {
                    triggerNotification("error", err.message);
                  }
                }}
                onOpenSshLogin={handleOpenSshModal}
                onOpenTerminal={handleOpenTerminal}
              />
            )}



            {/* TAB CONTENT: SLA REPORT (GROUP SERVER PREVIEW & PRINT PREPARATION) */}
            {activeTab === "sla" && (
              <SlaReportTab
                servers={servers}
                exclusions={exclusions}
                selectedSlaStartDate={selectedSlaStartDate}
                setSelectedSlaStartDate={setSelectedSlaStartDate}
                selectedSlaEndDate={selectedSlaEndDate}
                setSelectedSlaEndDate={setSelectedSlaEndDate}
                selectedSlaYear={selectedSlaYear}
                setSelectedSlaYear={setSelectedSlaYear}
                selectedSlaMonth={selectedSlaMonth}
                setSelectedSlaMonth={setSelectedSlaMonth}
                selectedSlaGroups={selectedSlaGroups}
                setSelectedSlaGroups={setSelectedSlaGroups}
                slaTotalMinutes={slaTotalMinutes}
                filteredAverageSla={filteredAverageSla}
                groupedFilteredSlaServers={groupedFilteredSlaServers}
                filteredSlaServers={filteredSlaServers}
                filteredAverageGrossSla={filteredAverageGrossSla}
                filteredAverageNetSla={filteredAverageNetSla}
                filteredAverageDowntimePercent={filteredAverageDowntimePercent}
                filteredAverageDowntimeMinutes={filteredAverageDowntimeMinutes}
                getServerGrossSla={getServerGrossSla}
                getServerNetSla={getServerNetSla}
                getServerGrossDowntimeMinutes={getServerGrossDowntimeMinutes}
                getServerExcludedDowntimeMinutes={getServerExcludedDowntimeMinutes}
                formatMinutesToDuration={formatMinutesToDuration}
                handlePrintSlaReport={handlePrintSlaReport}
                setEditingServerCommentId={setEditingServerCommentId}
                setServerCommentText={setServerCommentText}
              />
            )}

            {/* TAB CONTENT: RESOURCE MONITORING REPORT */}
            {activeTab === "resource_report" && (
              <ResourceReportTab
                servers={servers}
                groups={groups}
                onRefresh={() => loadAllData(true)}
                currentLanguage={currentLanguage}
              />
            )}

            {/* TAB CONTENT: SLA EXCLUSIONS & APPROVALS (MULTI-STAGE APPROVAL) */}
            {activeTab === "exclusions" && (
              <ExclusionsTab
                servers={servers}
                exclusions={exclusions}
                currentUser={currentUser}
                userRole={userRole}
                exServerId={exServerId}
                setExServerId={setExServerId}
                exGroupName={exGroupName}
                setExGroupName={setExGroupName}
                exMinutes={exMinutes}
                setExMinutes={setExMinutes}
                exReason={exReason}
                setExReason={setExReason}
                actionLoading={actionLoading}
                handleExclusionSubmit={handleExclusionSubmit}
                handleExclusionDecide={handleExclusionDecide}
                handleOpenEditExclusion={handleOpenEditExclusion}
                handleDeleteExclusionClick={handleDeleteExclusionClick}
              />
            )}

            {/* TAB CONTENT: SLA LOGS */}
            {activeTab === "audit" && currentUser?.role === "super_admin" && (
              <AuditLogsTab auditLogs={auditLogs} />
            )}

            {/* TAB CONTENT: USER MANAGEMENT */}
            {activeTab === "users" && (
              <UsersManagementTab
                users={users}
                editingUser={editingUser}
                userFormName={userFormName}
                setUserFormName={setUserFormName}
                userFormUsername={userFormUsername}
                setUserFormUsername={setUserFormUsername}
                userFormEmail={userFormEmail}
                setUserFormEmail={setUserFormEmail}
                userFormRole={userFormRole}
                setUserFormRole={setUserFormRole}
                userFormJabatan={userFormJabatan}
                setUserFormJabatan={setUserFormJabatan}
                userFormPassword={userFormPassword}
                setUserFormPassword={setUserFormPassword}
                userFormTwoFactorEnforced={userFormTwoFactorEnforced}
                setUserFormTwoFactorEnforced={setUserFormTwoFactorEnforced}
                actionLoading={actionLoading}
                onAddOrEditUser={handleAddOrEditUser}
                onStartEditUser={handleStartEditUser}
                onCancelEditUser={handleCancelEditUser}
                onDeleteUser={handleDeleteUser}
                onReset2fa={handleResetUser2fa}
                isSuperAdmin={currentUser?.role === "super_admin"}
              />
            )}

            {/* TAB CONTENT: GROUP MANAGEMENT */}
            {activeTab === "groups" && (
              <GroupsManagementTab
                groups={groups}
                osList={osList}
                locations={locations}
                servers={servers}
                editingGroup={editingGroup}
                editingOs={editingOs}
                editingLocation={editingLocation}
                groupNameInput={groupNameInput}
                setGroupNameInput={setGroupNameInput}
                groupDescInput={groupDescInput}
                setGroupDescInput={setGroupDescInput}
                osNameInput={osNameInput}
                setOsNameInput={setOsNameInput}
                osDescInput={osDescInput}
                setOsDescInput={setOsDescInput}
                locationNameInput={locationNameInput}
                setLocationNameInput={setLocationNameInput}
                locationDescInput={locationDescInput}
                setLocationDescInput={setLocationDescInput}
                actionLoading={actionLoading}
                onAddOrEditGroup={handleAddOrEditGroup}
                onStartEditGroup={handleStartEditGroup}
                onCancelEditGroup={handleCancelEditGroup}
                onDeleteGroup={handleDeleteGroup}
                onAddOrEditOS={handleAddOrEditOS}
                onStartEditOS={handleStartEditOS}
                onCancelEditOS={handleCancelEditOS}
                onDeleteOS={handleDeleteOS}
                onAddOrEditLocation={handleAddOrEditLocation}
                onStartEditLocation={handleStartEditLocation}
                onCancelEditLocation={handleCancelEditLocation}
                onDeleteLocation={handleDeleteLocation}
                onRemoveServerFromGroup={handleRemoveServerFromGroup}
              />
            )}

            {/* ========================================= */}
            {/* TAB: HISTORY DOWN MONITOR & INCIDENTS     */}
            {/* ========================================= */}
            {activeTab === "downtime_history" && (
              <DowntimeHistoryTab
                downtimeHistories={downtimeHistories}
                downtimeMetrics={downtimeMetrics}
                downtimeCountByServer={downtimeCountByServer}
                formatDateTimeWIB={formatDateTimeWIB}
                onSaveIncidentReason={handleSaveIncidentReason}
                onDeleteDowntimeRecord={handleDeleteDowntimeRecord}
              />
            )}

            {/* ========================================= */}
            {/* TAB: GUEST MODE PREVIEW FOR SUPERADMIN    */}
            {/* ========================================= */}
            {activeTab === "guest_mode" && (
              <GuestDashboardView
                servers={servers}
                currentUser={currentUser || { id: "guest", name: "Public Guest", username: "guest", email: "guest@public", role: "guest", jabatan: "staf", createdAt: "" }}
                onLogout={() => setActiveTab("overview")}
                currentLanguage={currentLanguage}
                theme={theme}
                downtimeHistories={downtimeHistories}
                systemSettings={systemSettings}
              />
            )}

            {/* ========================================= */}
            {/* TAB: SYSTEM SETTINGS MANAGEMENT          */}
            {/* ========================================= */}
            {activeTab === "settings" && (
              <SystemSettingsTab
                currentUser={currentUser}
                onLanguageChange={(newLang) => {
                  setCurrentLanguage(newLang);
                }}
                onSaveNotification={(type, msg) => {
                  addSystemNotification(type, "system", "System Settings", msg);
                }}
                onSettingsUpdated={(newSettings) => {
                  setSystemSettings(newSettings);
                  systemSettingsRef.current = newSettings;
                  // Apply accent color immediately
                  const accent = newSettings.general?.accentColor || "indigo";
                  const accentClasses = ["accent-indigo","accent-blue","accent-violet","accent-emerald","accent-rose","accent-amber"];
                  accentClasses.forEach(c => document.documentElement.classList.remove(c));
                  document.documentElement.classList.add(`accent-${accent}`);
                  // Apply language
                  const lang = (newSettings.general?.language as Language) || "id";
                  setCurrentLanguage(lang);
                  document.documentElement.setAttribute("lang", lang === "id" ? "id" : "en");
                  try {
                    localStorage.setItem("app_language", lang);
                    window.dispatchEvent(new CustomEvent("app_language_change", { detail: lang }));
                  } catch (_) {}
                  // Update default landing tab in storage
                  if (newSettings.general?.defaultLandingTab) {
                    try {
                      localStorage.setItem("app_active_tab", newSettings.general.defaultLandingTab);
                    } catch (_) {}
                  }
                }}
              />
            )}

        {/* ========================================================= */}
        {/* VIEW 14: BANDWIDTH MONITOR & SPEEDTEST (INTERNET & LOKAL) */}
        {/* ========================================================= */}
        {activeTab === "bandwidth" && (
          <BandwidthTab
            servers={servers}
            bandwidthTab={bandwidthTab}
            setBandwidthTab={setBandwidthTab}
            bandwidthHistory={bandwidthHistory}
            handleRunInternetSpeedtest={handleRunInternetSpeedtest}
            isRunningInternetTest={isRunningInternetTest}
            selectedLocalSourceIp={selectedLocalSourceIp}
            setSelectedLocalSourceIp={setSelectedLocalSourceIp}
            selectedLocalTargetIp={selectedLocalTargetIp}
            setSelectedLocalTargetIp={setSelectedLocalTargetIp}
            handleRunLocalSpeedtest={handleRunLocalSpeedtest}
            isRunningLocalTest={isRunningLocalTest}
          />
        )}

        {/* ========================================================= */}
        {/* VIEW 15: SECURITY SHIELD & LOGIN AUDIT & 2FA DASHBOARD   */}
        {/* ========================================================= */}
        {activeTab === "security_audit" && (
          <SecurityAuditTab 
            isSuperAdmin={currentUser?.role === "super_admin"} 
            currentLanguage={currentLanguage} 
          />
        )}

        {/* ========================================================= */}
        {/* VIEW 16: SYNTHETIC HTTP & PROMETHEUS METRICS EXPORTER     */}
        {/* ========================================================= */}
        {activeTab === "synthetic_http" && (
          <HttpSyntheticTab
            onNotify={(msg, type) => triggerNotification(type === "error" ? "error" : "success", msg)}
            currentLanguage={currentLanguage}
          />
        )}
        </>
    )}
  </main>

      {/* ========================================= */}
      {/* DIALOG MODAL: RIWAYAT DOWN SERVER SPECIFIC */}
      {/* ========================================= */}
      <ServerDowntimeHistoryModal
        isOpen={isDowntimeHistoryModalOpen}
        onClose={() => {
          setIsDowntimeHistoryModalOpen(false);
          setSelectedServerForHistory(null);
        }}
        server={selectedServerForHistory}
        downtimeHistories={downtimeHistories}
        editingDowntimeNoteId={editingDowntimeNoteId}
        setEditingDowntimeNoteId={setEditingDowntimeNoteId}
        editingDowntimeNoteText={editingDowntimeNoteText}
        setEditingDowntimeNoteText={setEditingDowntimeNoteText}
        handleSaveIncidentReason={handleSaveIncidentReason}
        formatDateTimeWIB={formatDateTimeWIB}
      />

      {/* ========================================= */}
      {/* 1. DIALOG MODAL: TAMBAH SERVER BARU */}
      {/* ========================================= */}
      {isAddServerOpen && (
        <div id="add-server-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#141416] w-full max-w-lg rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-base font-bold text-white">
                {activeTab === "nti"
                  ? "Add NTI Enviromux Device"
                  : activeTab === "ups"
                  ? "Add UPS Power System Unit"
                  : "Add Monitored Server Node"}
              </h3>
              <button 
                onClick={() => setIsAddServerOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddServer} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 font-semibold block">
                  {activeTab === "nti" ? "NTI Unit Name" : activeTab === "ups" ? "UPS Unit Name" : "Server Name"}
                </label>
                <input 
                  type="text" 
                  placeholder="Server Name"
                  required
                  value={newServerName}
                  onChange={(e) => setNewServerName(e.target.value)}
                  className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border focus:outline-none transition-all ${
                    isNewNameDuplicate 
                      ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-200" 
                      : "border-slate-800 focus:border-indigo-500"
                  }`}
                />
                {isNewNameDuplicate && (
                  <span className="text-[10px] text-rose-400 font-medium block mt-1">
                    Warning: Server name &quot;{newServerName}&quot; is already registered and cannot be duplicated.
                  </span>
                )}
              </div>

              {activeTab === "nti" || activeTab === "ups" ? (
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold block">
                    {activeTab === "nti" ? "NTI Device IP Address" : "UPS Device IP Address"}
                  </label>
                  <input 
                    type="text" 
                    placeholder="Device IP Address" 
                    required
                    value={newServerIp}
                    onChange={(e) => {
                      setNewServerIp(e.target.value);
                      setTestResult(null);
                    }}
                    className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border focus:outline-none transition-all font-mono ${
                      isNewIpDuplicate 
                        ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-200" 
                        : "border-slate-800 focus:border-indigo-500"
                    }`}
                  />
                  {isNewIpDuplicate ? (
                    <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                      <span>{isId ? `Peringatan: IP Address "${newServerIp}" sudah terdaftar dalam sistem.` : `Warning: IP address "${newServerIp}" is already registered in the system.`}</span>
                    </div>
                  ) : newServerIp && !isValidIPv4(newServerIp) ? (
                    <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      <span>{isId ? "Format IP Address tidak valid (Gunakan format IPv4 x.x.x.x)." : "Invalid IP Address format (Use valid IPv4 x.x.x.x)."}</span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">IP Address / Domain Name</label>
                      <input 
                        type="text" 
                        placeholder="IP Address / Domain Name" 
                        required
                        value={newServerIp}
                        onChange={(e) => {
                          setNewServerIp(e.target.value);
                          setTestResult(null);
                        }}
                        className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border focus:outline-none transition-all ${
                          isNewIpDuplicate 
                            ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-200" 
                            : "border-slate-800 focus:border-indigo-500"
                        }`}
                      />
                      {isNewIpDuplicate ? (
                        <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                          <span>{isId ? `Peringatan: IP Address "${newServerIp}" sudah terdaftar dalam sistem.` : `Warning: IP / Domain "${newServerIp}" is already registered in the system.`}</span>
                        </div>
                      ) : newServerIp && !isValidIPv4(newServerIp) ? (
                        <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                          <span>{isId ? "Format IP Address / Host tidak valid (Gunakan format IPv4 x.x.x.x atau domain valid)." : "Invalid IP Address / Domain Name format (Use valid IPv4 x.x.x.x or valid domain)."}</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">Cluster Group</label>
                      <CustomSelectDropdown
                        value={newServerGroup}
                        onChange={(val) => setNewServerGroup(val)}
                        options={uniqueGroups}
                        placeholder="Select Cluster Group..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">Operating System</label>
                      <CustomSelectDropdown
                        value={newServerOs}
                        onChange={(val) => setNewServerOs(val)}
                        options={allOsOptions}
                        placeholder={isId ? "Pilih Sistem Operasi..." : "Select Operating System..."}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">{isId ? "Lokasi" : "Location"}</label>
                      <CustomSelectDropdown
                        value={newServerLocation}
                        onChange={(val) => setNewServerLocation(val)}
                        options={allLocationOptions}
                        placeholder={isId ? "Pilih Lokasi..." : "Select Location..."}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-slate-400 font-semibold block">Select Monitoring Protocol</label>
                    <div className="grid grid-cols-3 gap-2 bg-[#1e1e21] p-1 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => { setNewServerType("ping"); setTestResult(null); }}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          newServerType === 'ping' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ICMP Ping
                      </button>
                      <button
                        type="button"
                        onClick={() => { setNewServerType("zabbix_agent"); setTestResult(null); }}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          newServerType === 'zabbix_agent' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <ZabbixLogo className="w-3.5 h-3.5" />
                        <span>Zabbix Agent</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setNewServerType("snmp"); setTestResult(null); }}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          newServerType === 'snmp' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        SNMP Traps
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Dynamic Parameter form inputs based on selected type */}
              {((activeTab as string) === "nti" || (activeTab as string) === "ups" || ((activeTab as string) !== "nti" && (activeTab as string) !== "ups" && (newServerType === "zabbix" || newServerType === "zabbix_agent" || newServerType === "snmp"))) && (
                <div className="p-4 bg-[#21262d] rounded-xl border border-[#30363d] space-y-4">
                  {((activeTab as string) === "nti" || (activeTab as string) === "ups") && (
                    <>
                      <div className="flex items-center gap-1.5 pb-2 border-b border-slate-800/60">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest font-mono">
                          {(activeTab as string) === "ups" ? "UPS POWER SYSTEM SSH TELEMETRY" : "NTI TEMPERATURE SSH TELEMETRY"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 font-sans">
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 font-semibold block">SSH Username</label>
                          <input
                            type="text"
                            required
                            value={ntiSshUser}
                            onChange={(e) => {
                              setNtiSshUser(e.target.value);
                              setTestResult(null);
                            }}
                            className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 font-semibold block">SSH Password</label>
                          <input
                            type="password"
                            required
                            value={ntiSshPass}
                            onChange={(e) => {
                              setNtiSshPass(e.target.value);
                              setTestResult(null);
                            }}
                            className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 font-sans">
                        <label className="text-[11px] text-slate-400 font-semibold block">SSH Port</label>
                        <input
                          type="number"
                          required
                          value={ntiSshPort}
                          onChange={(e) => {
                            setNtiSshPort(parseInt(e.target.value) || 22);
                            setTestResult(null);
                          }}
                          className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </>
                  )}

                  {activeTab !== "nti" && activeTab !== "ups" && (newServerType === "zabbix" || newServerType === "zabbix_agent") && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-slate-400 font-semibold block">Zabbix Port</label>
                      <input 
                        type="number" 
                        required
                        value={zabbixPort}
                        onChange={(e) => {
                          setZabbixPort(parseInt(e.target.value) || 10050);
                          setTestResult(null);
                        }}
                        className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}

                  {activeTab !== "nti" && activeTab !== "ups" && newServerType === "snmp" && (
                    <div className="grid grid-cols-2 gap-3 font-sans">
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-slate-400 font-semibold block">SNMP Port</label>
                        <input 
                          type="number" 
                          required
                          value={snmpPort}
                          onChange={(e) => {
                            setSnmpPort(parseInt(e.target.value) || 161);
                            setTestResult(null);
                          }}
                          placeholder="161"
                          className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-slate-400 font-semibold block">Community String</label>
                        <input 
                          type="text" 
                          required
                          value={snmpCommunity}
                          onChange={(e) => {
                            setSnmpCommunity(e.target.value);
                            setTestResult(null);
                          }}
                          placeholder="public"
                          className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Connection Test Result Message */}
              {testResult && (
                <div className={`p-3 rounded-xl text-xs flex items-start gap-2 border font-medium ${
                  testResult.success ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                    testResult.success ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}></span>
                  <span>{testResult.message}</span>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-800/60">
                <div className="text-[11px]">
                  {testResult && (
                    <span className={testResult.success ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
                      {testResult.success ? "✓ Connection verified" : "⚠️ Connection test note: " + testResult.message}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddServerOpen(false);
                      setTestResult(null);
                    }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  >
                    {isId ? "Batal" : "Cancel"}
                  </button>

                  {testResult && testResult.success ? (
                    <button
                      type="submit"
                      disabled={actionLoading || isNewNameDuplicate || isNewIpDuplicate || !newServerName.trim() || !newServerIp.trim() || !isValidIPv4(newServerIp)}
                      title={
                        isNewIpDuplicate
                          ? (isId ? "IP Address sudah terdaftar dalam sistem" : "IP address is already registered in the system")
                          : isNewNameDuplicate
                          ? (isId ? "Nama Server sudah terdaftar dalam sistem" : "Server name is already registered in the system")
                          : ""
                      }
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed flex items-center justify-center disabled:opacity-50 shadow-md shadow-emerald-600/30 transition-all active:scale-95 animate-fade-in"
                    >
                      <span>{actionLoading ? (isId ? "Menyimpan..." : "Saving...") : (isId ? "Simpan Node" : "Save Node")}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleTestConnection(false)}
                      disabled={isTesting || isNewNameDuplicate || isNewIpDuplicate || !newServerName.trim() || !newServerIp.trim() || !isValidIPv4(newServerIp)}
                      title={
                        isNewIpDuplicate
                          ? (isId ? "IP Address sudah terdaftar! Tombol dinonaktifkan." : "IP address is already registered! Button disabled.")
                          : isNewNameDuplicate
                          ? (isId ? "Nama Server sudah terdaftar!" : "Server name is already registered!")
                          : !newServerIp.trim() || !isValidIPv4(newServerIp)
                          ? (isId ? "Masukkan IP/Host yang valid terlebih dahulu" : "Enter a valid IP/Host first")
                          : (isId ? "Klik untuk menguji konektivitas sebelum menyimpan" : "Click to test connectivity before saving")
                      }
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white disabled:text-slate-500 rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5 disabled:opacity-50 shadow-md shadow-indigo-600/30 transition-all active:scale-95"
                    >
                      {isTesting ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                          <span>{isId ? "Menguji Koneksi..." : "Testing Connection..."}</span>
                        </>
                      ) : (
                        <span>{testResult ? (isId ? "Uji Ulang Koneksi" : "Retry Connection Test") : (isId ? "Uji Koneksi" : "Test Connection")}</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* 1B. DIALOG MODAL: EDIT NODE SERVER */}
      {/* ========================================= */}
      {isEditServerOpen && editingServer && (
        <div id="edit-server-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#141416] w-full max-w-lg rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-400" />
                {editingServer.monitoringType === "nti" 
                  ? "Edit NTI Enviromux Device" 
                  : editingServer.monitoringType === "ups" 
                  ? "Edit UPS Power System Unit" 
                  : "Edit Monitored Server Node"}
              </h3>
              <button 
                onClick={() => {
                  setIsEditServerOpen(false);
                  setEditingServer(null);
                }}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateServer} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 font-semibold block">
                  {editingServer.monitoringType === "nti" ? "NTI Unit Name" : editingServer.monitoringType === "ups" ? "UPS Unit Name" : "Server Name"}
                </label>
                <input 
                  type="text" 
                  placeholder="Server Name" 
                  required
                  value={editServerName}
                  onChange={(e) => setEditServerName(e.target.value)}
                  className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border focus:outline-none transition-all ${
                    isEditNameDuplicate 
                      ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-200" 
                      : "border-slate-800 focus:border-indigo-500"
                  }`}
                />
                {isEditNameDuplicate && (
                  <span className="text-[10px] text-rose-400 font-medium block mt-1">
                    Warning: Server name &quot;{editServerName}&quot; is already in use by another server.
                  </span>
                )}
              </div>

              {editingServer.monitoringType === "nti" || editingServer.monitoringType === "ups" ? (
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold block">
                    {editingServer.monitoringType === "nti" ? "NTI Device IP Address" : "UPS Device IP Address"}
                  </label>
                  <input 
                    type="text" 
                    placeholder="Device IP Address" 
                    required
                    value={editServerIp}
                    onChange={(e) => {
                      setEditServerIp(e.target.value);
                      setEditTestStatus("idle");
                      setEditTestMessage("");
                    }}
                    className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border focus:outline-none transition-all font-mono ${
                      isEditIpDuplicate 
                        ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-200" 
                        : "border-slate-800 focus:border-indigo-500"
                    }`}
                  />
                  {isEditIpDuplicate ? (
                    <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                      <span>{isId ? `Peringatan: IP Address "${editServerIp}" sudah terdaftar pada server lain.` : `Warning: IP address "${editServerIp}" is already in use by another server.`}</span>
                    </div>
                  ) : editServerIp && !isValidIPv4(editServerIp) ? (
                    <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      <span>{isId ? "Format IP Address tidak valid (Gunakan format IPv4 x.x.x.x)." : "Invalid IP Address format (Use valid IPv4 x.x.x.x)."}</span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">IP Address / Domain Name</label>
                      <input 
                        type="text" 
                        placeholder="IP Address / Domain Name" 
                        required
                        value={editServerIp}
                        onChange={(e) => {
                          setEditServerIp(e.target.value);
                          setEditTestStatus("idle");
                          setEditTestMessage("");
                        }}
                        className={`w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-sm border focus:outline-none transition-all ${
                          isEditIpDuplicate 
                            ? "border-rose-500/80 focus:border-rose-500 bg-rose-950/20 text-rose-200" 
                            : "border-slate-800 focus:border-indigo-500"
                        }`}
                      />
                      {isEditIpDuplicate ? (
                        <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                          <span>{isId ? `Peringatan: IP Address "${editServerIp}" sudah terdaftar pada server lain.` : `Warning: IP / Domain "${editServerIp}" is already in use by another server.`}</span>
                        </div>
                      ) : editServerIp && !isValidIPv4(editServerIp) ? (
                        <div className="flex items-center gap-1.5 mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                          <span>{isId ? "Format IP Address / Host tidak valid (Gunakan format IPv4 x.x.x.x atau domain valid)." : "Invalid IP Address / Domain Name format (Use valid IPv4 x.x.x.x or valid domain)."}</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">Cluster Group</label>
                      <CustomSelectDropdown
                        value={editServerGroup}
                        onChange={(val) => setEditServerGroup(val)}
                        options={uniqueGroups}
                        placeholder="Select Cluster Group..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">Operating System</label>
                      <CustomSelectDropdown
                        value={editServerOs}
                        onChange={(val) => setEditServerOs(val)}
                        options={allOsOptions}
                        placeholder={isId ? "Pilih Sistem Operasi..." : "Select Operating System..."}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 font-semibold block">{isId ? "Lokasi" : "Location"}</label>
                      <CustomSelectDropdown
                        value={editServerLocation}
                        onChange={(val) => setEditServerLocation(val)}
                        options={allLocationOptions}
                        placeholder={isId ? "Pilih Lokasi..." : "Select Location..."}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-slate-400 font-semibold block">Select Monitoring Protocol</label>
                    <div className="grid grid-cols-3 gap-2 bg-[#1e1e21] p-1 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setEditServerType("ping");
                          setEditTestStatus("idle");
                          setEditTestMessage("");
                        }}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          editServerType === 'ping' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ICMP Ping
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditServerType("zabbix_agent");
                          setEditTestStatus("idle");
                          setEditTestMessage("");
                        }}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          editServerType === 'zabbix_agent' || (editServerType as any) === 'edit_zabbix_agent' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <ZabbixLogo className="w-3.5 h-3.5" />
                        <span>Zabbix Agent</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditServerType("snmp");
                          setEditTestStatus("idle");
                          setEditTestMessage("");
                        }}
                        className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          editServerType === 'snmp' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        SNMP Traps
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Checkbox Tandai Node Inactive */}
              <div className="p-3.5 bg-[#21262d] rounded-xl border border-[#30363d] flex items-start gap-3">
                <input 
                  type="checkbox"
                  id="edit-server-inactive-checkbox"
                  checked={editServerIsInactive}
                  onChange={(e) => setEditServerIsInactive(e.target.checked)}
                  className="mt-0.5 w-4.5 h-4.5 rounded border-slate-700 bg-slate-900 text-indigo-500 focus:ring-indigo-500 focus:ring-offset-slate-900 cursor-pointer shrink-0"
                />
                <label htmlFor="edit-server-inactive-checkbox" className="text-xs cursor-pointer select-none">
                  <span className="font-extrabold text-slate-200 block">
                    Mark as Inactive Node (Deactivated)
                  </span>
                  <span className="text-[10px] text-slate-400 block leading-tight mt-0.5">
                    When checked, this node is moved to INACTIVE NODES and completely excluded from SLA calculations.
                  </span>
                </label>
              </div>

              {/* Dynamic Parameter form inputs based on selected type */}
              {((editingServer.monitoringType as string) === "nti" || (editingServer.monitoringType as string) === "ups" || ((editingServer.monitoringType as string) !== "nti" && (editingServer.monitoringType as string) !== "ups" && (editServerType === "zabbix" || editServerType === "zabbix_agent" || editServerType === "snmp"))) && (
                <div className="p-4 bg-[#21262d] rounded-xl border border-[#30363d] space-y-4">
                  {((editingServer.monitoringType as string) === "nti" || (editingServer.monitoringType as string) === "ups") && (
                    <>
                      <div className="flex items-center gap-1.5 pb-2 border-b border-slate-800/60">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest font-mono">
                          {(editingServer.monitoringType as string) === "ups" ? "UPS POWER SYSTEM SSH TELEMETRY" : "NTI TEMPERATURE SSH TELEMETRY"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 font-sans">
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 font-semibold block">SSH Username</label>
                          <input
                            type="text"
                            required
                            value={ntiSshUser}
                            onChange={(e) => {
                              setNtiSshUser(e.target.value);
                              setEditTestStatus("idle");
                              setEditTestMessage("");
                            }}
                            className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] text-slate-400 font-semibold block">SSH Password</label>
                          <input
                            type="password"
                            required
                            value={ntiSshPass}
                            onChange={(e) => {
                              setNtiSshPass(e.target.value);
                              setEditTestStatus("idle");
                              setEditTestMessage("");
                            }}
                            className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 font-sans">
                        <label className="text-[11px] text-slate-400 font-semibold block">SSH Port</label>
                        <input
                          type="number"
                          required
                          value={ntiSshPort}
                          onChange={(e) => {
                            setNtiSshPort(parseInt(e.target.value) || 22);
                            setEditTestStatus("idle");
                            setEditTestMessage("");
                          }}
                          className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                        />
                      </div>
                    </>
                  )}

                  {editingServer.monitoringType !== "nti" && editingServer.monitoringType !== "ups" && (editServerType === "zabbix" || editServerType === "zabbix_agent") && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-slate-400 font-semibold block">Zabbix Port</label>
                      <input 
                        type="number" 
                        required
                        value={editZabbixPort}
                        onChange={(e) => {
                          setEditZabbixPort(parseInt(e.target.value) || 10050);
                          setEditTestStatus("idle");
                          setEditTestMessage("");
                        }}
                        className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}

                  {editingServer.monitoringType !== "nti" && editingServer.monitoringType !== "ups" && editServerType === "snmp" && (
                    <div className="grid grid-cols-2 gap-3 font-sans">
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-slate-400 font-semibold block">SNMP Port</label>
                        <input 
                          type="number" 
                          required
                          value={editSnmpPort}
                          onChange={(e) => {
                            setEditSnmpPort(parseInt(e.target.value) || 161);
                            setEditTestStatus("idle");
                            setEditTestMessage("");
                          }}
                          placeholder="161"
                          className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-slate-400 font-semibold block">Community String</label>
                        <input 
                          type="text" 
                          required
                          value={editSnmpCommunity}
                          onChange={(e) => {
                            setEditSnmpCommunity(e.target.value);
                            setEditTestStatus("idle");
                            setEditTestMessage("");
                          }}
                          placeholder="public"
                          className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-lg text-xs border border-slate-800 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Connection Test Result Message */}
              {editTestStatus !== "idle" && (
                <div className={`p-3 rounded-xl text-xs flex items-start gap-2 border font-medium ${
                  editTestStatus === "loading" ? "bg-indigo-500/5 text-indigo-400 border-indigo-500/10" :
                  editTestStatus === "success" ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/10" :
                  "bg-rose-500/5 text-rose-400 border-rose-500/10"
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                    editTestStatus === "loading" ? "bg-indigo-400 animate-pulse" :
                    editTestStatus === "success" ? "bg-emerald-400" : "bg-rose-400"
                  }`}></span>
                  <span>{editTestMessage}</span>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-800/60">
                <div className="text-[11px] min-w-0 flex-1">
                  {editTestStatus !== "idle" && (
                    <span className={`truncate block font-medium ${editTestStatus === "success" ? "text-emerald-400" : editTestStatus === "error" ? "text-rose-400" : "text-indigo-400 animate-pulse"}`}>
                      {editTestStatus === "success" ? "✓ " + (isId ? "Koneksi terverifikasi" : "Connection verified") : editTestStatus === "error" ? "⚠️ " + editTestMessage : (isId ? "Menguji koneksi..." : "Testing connection...")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditServerOpen(false);
                      setEditingServer(null);
                    }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                  >
                    {isId ? "Batal" : "Cancel"}
                  </button>

                  {editTestStatus === "success" || editServerIsInactive ? (
                    <button
                      type="submit"
                      disabled={actionLoading || isEditNameDuplicate || isEditIpDuplicate || !editServerName.trim() || !editServerIp.trim() || !isValidIPv4(editServerIp)}
                      title={
                        isEditIpDuplicate
                          ? (isId ? "IP Address sudah digunakan oleh node server lain" : "IP address is already registered on another node")
                          : isEditNameDuplicate
                          ? (isId ? "Nama Server sudah digunakan oleh node server lain" : "Server name is already registered on another node")
                          : ""
                      }
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed flex items-center justify-center disabled:opacity-50 shadow-md shadow-emerald-600/30 transition-all active:scale-95 animate-fade-in"
                    >
                      <span>{actionLoading ? (isId ? "Menyimpan..." : "Saving...") : (isId ? "Simpan Perubahan" : "Save Changes")}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleTestConnection(true)}
                      disabled={actionLoading || editTestStatus === "loading" || isEditNameDuplicate || isEditIpDuplicate || !editServerName.trim() || !editServerIp.trim() || !isValidIPv4(editServerIp)}
                      title={
                        isEditIpDuplicate
                          ? (isId ? "IP Address sudah digunakan node server lain! Tombol dinonaktifkan." : "IP address is already in use by another node! Button disabled.")
                          : isEditNameDuplicate
                          ? (isId ? "Nama Server sudah digunakan oleh node server lain!" : "Server name is already used by another node!")
                          : !editServerIp.trim() || !isValidIPv4(editServerIp)
                          ? (isId ? "Masukkan IP/Host yang valid terlebih dahulu" : "Enter a valid IP/Host first")
                          : (isId ? "Klik untuk menguji koneksi sebelum menyimpan" : "Click to test connection before saving")
                      }
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white disabled:text-slate-500 rounded-xl text-xs font-bold cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5 disabled:opacity-50 shadow-md shadow-indigo-600/30 transition-all active:scale-95"
                    >
                      {editTestStatus === "loading" ? (
                        <>
                          <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin"></span>
                          <span>{isId ? "Menguji Koneksi..." : "Testing Connection..."}</span>
                        </>
                      ) : (
                        <span>{editTestStatus === "error" ? (isId ? "Uji Ulang Koneksi" : "Retry Connection Test") : (isId ? "Uji Koneksi" : "Test Connection")}</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* 1C. DIALOG MODAL: SECURE REMOTE SSH TERMINAL */}
      {/* ========================================= */}
      {isTerminalOpen && terminalServer && (
        <div id="remote-terminal-modal" className="fixed inset-0 z-50 flex flex-col p-2 md:p-3 bg-black/95 backdrop-blur-md">
          <div className="bg-[#0b0c10] w-full h-full rounded-2xl border border-slate-800/90 flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="px-6 py-4 bg-[#111216] border-b border-slate-800 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-3.5 h-3.5 rounded-full bg-rose-500/10 flex items-center justify-center border border-rose-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-emerald-400" />
                    Secure SSH Shell Terminal
                  </h3>
                  <p className="text-[10px] text-slate-400 font-mono">admin@{terminalServer.ip} • Port 22 (SSHv2)</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (terminalServer) {
                      handleOpenSftpModal(terminalServer);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold font-mono border border-emerald-400/30 shadow-md shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
                  title="Open Remote SFTP / FTP File Explorer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-emerald-100" />
                  <span>SFTP / FTP File Manager</span>
                </button>

                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-1 rounded-full font-mono font-bold">
                  Status: Connected
                </span>
                <button 
                  onClick={() => {
                    setIsTerminalOpen(false);
                    setTerminalServer(null);
                  }}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer px-2 py-1 text-sm font-bold"
                  title="Close SSH connection"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Full Interactive PuTTY-like XTerm Screen */}
            {terminalSshState === 'ready' ? (
              <XTermView
                serverId={terminalServer.id}
                username={sshUsername}
                password={sshPassword}
              />
            ) : (
              <>
                {/* Terminal Login Screen Body */}
                <div 
                  ref={terminalContainerRef}
                  className="flex-1 p-6 font-mono text-xs overflow-y-auto bg-black/60 scrollbar-thin scrollbar-thumb-slate-800 select-text flex flex-col gap-1.5"
                >
                  {terminalLogs.map((log, idx) => (
                    <div key={idx} className="whitespace-pre-wrap leading-relaxed">
                      {log.type === "input" && (
                        <span className="text-indigo-400 font-semibold">{log.text}</span>
                      )}
                      {log.type === "output" && (
                        <span className="text-slate-200">{log.text}</span>
                      )}
                      {log.type === "system" && (
                        <span className="text-emerald-400/95 font-semibold">{log.text}</span>
                      )}
                      {log.type === "error" && (
                        <span className="text-rose-400 font-bold">{log.text}</span>
                      )}
                    </div>
                  ))}
                  {terminalLogs.length === 0 && (
                    <div className="text-slate-600 italic text-center py-10 font-mono">
                      Enter SSH credentials to begin terminal session...
                    </div>
                  )}
                </div>

                {/* Terminal Input Box */}
                <form onSubmit={handleTerminalSubmit} className="p-4 bg-[#111216] border-t border-slate-800 flex items-center gap-3">
                  <span className="font-mono text-xs text-indigo-400 font-bold shrink-0">
                    {terminalSshState === 'username' ? 'SSH Username: ' : 'SSH Password: '}
                  </span>
                  <input
                    type={terminalSshState === 'password' ? 'password' : 'text'}
                    value={terminalInput}
                    onChange={(e) => setTerminalInput(e.target.value)}
                    placeholder={terminalSshState === 'username' ? "Enter SSH username..." : "Enter SSH password..."}
                    className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-xs font-bold font-mono transition-colors cursor-pointer"
                  >
                    Submit
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* 1D. DIALOG MODAL: FORM KONFIGURASI & LOGIN SSH */}
      {/* ========================================= */}
      <SshLoginModal
        isOpen={isSshModalOpen}
        onClose={() => setIsSshModalOpen(false)}
        server={sshModalServer}
        formSshUsername={formSshUsername}
        setFormSshUsername={setFormSshUsername}
        formSshPort={formSshPort}
        setFormSshPort={setFormSshPort}
        formSshPassword={formSshPassword}
        setFormSshPassword={setFormSshPassword}
        sshTestStatus={sshTestStatus}
        setSshTestStatus={setSshTestStatus}
        sshTestMessage={sshTestMessage}
        onTestConnection={handleTestSshConnection}
        onSaveCredentials={handleSaveOnlySsh}
        currentLanguage={currentLanguage}
      />

      {/* SFTP / FTP Remote File Manager & Visual Editor */}
      <SftpFileManagerModal
        isSftpOpen={isSftpOpen}
        setIsSftpOpen={setIsSftpOpen}
        sftpServer={sftpServer}
        sshUsername={sshUsername}
        sftpPath={sftpPath}
        setSftpPath={setSftpPath}
        sftpItems={sftpItems}
        sftpLoading={sftpLoading}
        loadSftpDir={loadSftpDir}
        handleOpenSftpFileInEditor={handleOpenSftpFileInEditor}
        handleDownloadSftpFile={handleDownloadSftpFile}
        isEditorOpen={isEditorOpen}
        setIsEditorOpen={setIsEditorOpen}
        editorFilePath={editorFilePath}
        editorContent={editorContent}
        setEditorContent={setEditorContent}
        editorLoading={editorLoading}
        handleSaveEditorContent={handleSaveEditorContent}
        currentLanguage={currentLanguage}
      />

      {/* ========================================= */}
      {/* RDP AUTHENTICATION CREDENTIALS MODAL */}
      {/* ========================================= */}
      <RdpCredentialModal
        isOpen={isRdpCredModalOpen}
        onClose={() => {
          setIsRdpCredModalOpen(false);
          setRdpServer(null);
        }}
        server={rdpServer}
        rdpUsername={rdpUsername}
        setRdpUsername={setRdpUsername}
        rdpPassword={rdpPassword}
        setRdpPassword={setRdpPassword}
        rdpDomain={rdpDomain}
        setRdpDomain={setRdpDomain}
        rdpSaveCreds={rdpSaveCreds}
        setRdpSaveCreds={setRdpSaveCreds}
        rdpCredError={rdpCredError}
        onSubmit={handleConnectRdpWithCredentials}
        onDownloadRdp={handleDownloadRdpFile}
        currentLanguage={systemSettings?.general?.language || currentLanguage}
        systemLanguage={systemSettings?.general?.language}
      />

      {/* ========================================= */}
      {/* REAL APACHE GUACAMOLE RDP CANVAS MODAL */}
      {/* ========================================= */}
      {isRdpOpen && rdpServer && (
        <div id="remote-rdp-modal" className="fixed inset-0 z-50 flex items-center justify-center p-0 bg-black">
          <div className="bg-[#0b0c10] w-full h-full flex flex-col overflow-hidden relative select-none">
            <GuacamoleRdpViewport
              server={rdpServer}
              username={rdpUsername}
              password={rdpPassword}
              domain={rdpDomain}
              onClose={() => {
                setIsRdpOpen(false);
                setRdpServer(null);
              }}
              onDownloadRdp={handleDownloadRdpFile}
              onEditCredentials={() => {
                setIsRdpOpen(false);
                setIsRdpCredModalOpen(true);
              }}
              currentLanguage={systemSettings?.general?.language || currentLanguage}
            />
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* 2. DIALOG MODAL: DAFTAR CRON JOB BARU */}
      {/* ========================================= */}
      <AddCronModal
        isOpen={isAddCronOpen}
        onClose={() => setIsAddCronOpen(false)}
        servers={servers}
        newCronName={newCronName}
        setNewCronName={setNewCronName}
        newCronServerId={newCronServerId}
        setNewCronServerId={setNewCronServerId}
        newCronSchedule={newCronSchedule}
        setNewCronSchedule={setNewCronSchedule}
        actionLoading={actionLoading}
        onSubmit={handleAddCron}
        currentLanguage={currentLanguage}
      />



      {/* ========================================= */}
      {/* 4. PRINT REPORT CONTENT (HIDDEN FROM WEB VIEW, ONLY VISIBLE ON PRINT CMD) */}
      {/* ========================================= */}
      {activeTab === "sla" && (
        <div className="print-only print-report-container bg-white text-slate-900 space-y-8 font-sans w-full">
        
        {/* Print Header */}
        <div className="border-b-2 border-slate-800 pb-6 flex justify-between items-start">
          <div className="pr-4 flex-1">
            <h2 className="text-2xl font-extrabold text-slate-900 uppercase tracking-tight">
              {isId ? "Laporan SLA Ketersediaan Infrastruktur Server" : "Server Infrastructure Availability SLA Report"}
            </h2>
            <p className="text-xs text-slate-600 mt-1 font-mono">
              {isId ? "Dihasilkan secara otomatis oleh Sistem ServerGuard Suite" : "Generated automatically by ServerGuard Suite System"}
            </p>
            <div className="mt-2 space-y-0.5 text-xs text-slate-600 font-medium">
              <p>{isId ? "Periode SLA:" : "SLA Period:"} <span className="font-bold text-slate-800">{new Date(selectedSlaStartDate).toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" })} {isId ? "sampai" : "to"} {new Date(selectedSlaEndDate).toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" })}</span></p>
              <p>{isId ? "Grup Kluster:" : "Cluster Groups:"} <span className="font-bold text-slate-800">{selectedSlaGroups.includes("all") ? (isId ? "Semua Grup" : "All Groups") : selectedSlaGroups.join(", ")}</span></p>
              <p>{isId ? "Tanggal Cetak:" : "Print Date:"} {new Date().toLocaleDateString(isId ? "id-ID" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
            </div>
          </div>
          <div className="text-right font-mono shrink-0">
            <div className="text-3xl font-bold text-blue-600">{filteredAverageSla}%</div>
            <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
              {isId ? "Rata-rata Ketersediaan Sistem (%)" : "Average System Availability (%)"}
            </p>
          </div>
        </div>

        {/* Data Center SLA Formula Banner */}
        {selectedSlaGroups.includes("all") && (
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs font-mono text-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 print-avoid-break">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900">{isId ? "Rumus Ketersediaan Data Center:" : "Data Center Availability Formula:"}</span>
              <span className="inline-block whitespace-nowrap text-blue-700 font-bold text-sm bg-blue-50 px-2.5 py-1 rounded border border-blue-200">% L_dc = ((x - dt) / x) × 100%</span>
            </div>
            <div className="text-[11px] text-slate-600 leading-snug">
              <strong>{isId ? "Keterangan Rumus:" : "Formula Notes:"}</strong><br />
              • <strong>x</strong> = {Math.max(1, Math.ceil((new Date(selectedSlaEndDate).getTime() - new Date(selectedSlaStartDate).getTime()) / (1000 * 60 * 60 * 24)) + 1) * 24} {isId ? "Jam (Total durasi periode operasional)" : "Hours (Operational period duration)"}<br />
              • <strong>dt</strong> = {isId ? "Total durasi downtime dalam periode (Jam)" : "Total downtime duration in period (Hours)"}
            </div>
          </div>
        )}

        {/* Print Content Group by Group */}
        <div className="space-y-8">
          {Object.keys(groupedFilteredSlaServers).map((groupName) => {
            const groupServers = groupedFilteredSlaServers[groupName];
            const groupAvgGrossSla = parseFloat((groupServers.reduce((acc, s) => acc + getServerGrossSla(s), 0) / groupServers.length).toFixed(4));
            const groupAvgNetSla = parseFloat((groupServers.reduce((acc, s) => acc + getServerNetSla(s), 0) / groupServers.length).toFixed(4));
            const totalPeriodHours = Math.max(1, Math.ceil((new Date(selectedSlaEndDate).getTime() - new Date(selectedSlaStartDate).getTime()) / (1000 * 60 * 60 * 24)) + 1) * 24;

            return (
              <div key={groupName} className="print-avoid-break space-y-3">
                <div className="flex justify-between items-end border-b border-slate-300 pb-1">
                  <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-wide">{groupName}</h3>
                  <div className="text-xs space-x-4">
                    <span className="font-semibold text-blue-600">{isId ? "Rata-rata Kotor:" : "Gross Avg:"} {parseFloat(groupAvgGrossSla.toFixed(4))}%</span>
                    <span className="font-bold text-emerald-600">{isId ? "Rata-rata Bersih:" : "Net Avg:"} {parseFloat(groupAvgNetSla.toFixed(4))}%</span>
                  </div>
                </div>

                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                      <th className="py-2 px-3">{isId ? "Nama Server Node" : "Server Node Name"}</th>
                      <th className="py-2 px-3">{isId ? "Alamat IP" : "IP Address"}</th>
                      <th className="py-2 px-3 text-center">{isId ? "Total Jam (x)" : "Total Hours (x)"}</th>
                      <th className="py-2 px-3 text-center">{isId ? "Downtime (dt)" : "Downtime (dt)"}</th>
                      <th className="py-2 px-3 text-center">{isId ? "SLA Kotor %" : "Gross SLA %"}</th>
                      <th className="py-2 px-3 text-center">{isId ? "Pengecualian Disetujui (Menit)" : "Approved Exclusions (Minutes)"}</th>
                      <th className="py-2 px-3 text-center">{isId ? "Status Pengecualian" : "Exclusion Status"}</th>
                      <th className="py-2 px-3 text-right">{isId ? "SLA Bersih Disesuaikan (%)" : "Adjusted Net SLA (%)"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {groupServers.map((s, index) => {
                      const downtimeMins = getServerGrossDowntimeMinutes(s);
                      const grossPercent = getServerGrossSla(s);
                      const netPercent = getServerNetSla(s);
                      const excludedMins = getServerExcludedDowntimeMinutes(s);
                      const sEx = exclusions.find(ex => ex.serverId === s.id);

                      return (
                        <React.Fragment key={index}>
                          <tr className="text-slate-600 border-b border-slate-200">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              <div>{s.name}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono">{s.ip}</td>
                            <td className="py-2.5 px-3 text-center font-mono text-slate-700 font-semibold">{totalPeriodHours} {isId ? "Jam" : "Hours"}</td>
                            <td className={`py-2.5 px-3 text-center font-medium ${downtimeMins > 0 ? "text-amber-700 font-bold" : "text-slate-400"}`}>
                              {formatMinutesToDuration(downtimeMins)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono text-blue-600 font-medium">{grossPercent}%</td>
                            <td className={`py-2.5 px-3 text-center font-mono text-xs font-semibold ${excludedMins > 0 ? "text-emerald-700 font-bold" : "text-slate-400"}`}>
                              {excludedMins > 0 ? `${excludedMins} ${isId ? "menit" : "mins"}` : (isId ? "0 menit" : "0 mins")}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              {sEx ? (
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  sEx.status === "approved" ? "bg-emerald-100 text-emerald-800 border border-emerald-200" :
                                  sEx.status === "pending" ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-rose-100 text-rose-800 border border-rose-200"
                                }`}>
                                  {sEx.status === "approved" ? (isId ? "DISETUJUI" : "APPROVED") : sEx.status === "pending" ? (isId ? "MENUNGGU" : "PENDING") : (isId ? "DITOLAK" : "REJECTED")}
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                              netPercent > 99 ? "text-emerald-600" : "text-amber-600"
                            }`}>{netPercent}%</td>
                          </tr>
                          {s.incidentComment && (
                            <tr className="bg-amber-50/40">
                              <td colSpan={8} className="py-2 px-3 text-[11px] text-amber-800 italic border-b border-slate-200">
                                <div className="flex items-center gap-1.5 leading-normal">
                                  <span className="font-bold uppercase tracking-wider text-[8px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded shrink-0 not-italic">{isId ? "Catatan Insiden:" : "Incident Note:"}</span>
                                  <span>"{s.incidentComment}"</span>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>

        {/* Print summary calculations block */}
        {filteredSlaServers.length > 0 && (
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3 print-avoid-break">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-sans">
              {isId ? "Ringkasan Analisis Keandalan Transparan (Perbandingan SLA & KPI)" : "Transparent Reliability Analysis Summary (SLA & KPI Comparison)"}
            </h4>
            <div className="grid grid-cols-3 gap-4 text-xs" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>
              
              <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                <span className="text-slate-500 block font-medium">
                  {isId ? "SLA Kotor (Aktual Tanpa Penyesuaian)" : "Gross SLA (Unadjusted Actual)"}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-blue-600 font-mono">
                    {filteredAverageGrossSla.toFixed(2)}%
                  </span>
                  <span className="text-slate-400">{isId ? "Ketersediaan" : "Availability"}</span>
                </div>
              </div>

              <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                <span className="text-slate-500 block font-medium">
                  {isId ? "SLA Bersih (Skor KPI Resmi)" : "Net SLA (Official KPI Score)"}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-emerald-600 font-mono">
                    {filteredAverageNetSla.toFixed(2)}%
                  </span>
                  <span className="text-slate-400">{isId ? "Skor KPI" : "KPI Score"}</span>
                </div>
              </div>

              <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-1">
                <span className="text-slate-500 block font-medium font-sans">
                  {isId ? "Rata-rata Downtime" : "Average Downtime"}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-amber-600 font-mono">
                    {filteredAverageDowntimePercent}%
                  </span>
                  <span className="font-bold text-slate-700">
                    {formatMinutesToDuration(filteredAverageDowntimeMinutes)}
                  </span>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
      )}

      {/* ========================================= */}
      {/* 5. DIALOG MODAL: EDIT/TAMBAH CATATAN INSIDEN */}
      {/* ========================================= */}
      {/* ========================================= */}
      {/* 4B. DIALOG MODAL: AGENT INSTALLATION GUIDELINES */}
      {/* ========================================= */}
      {showAgentInstallModal && (
        <div id="agent-install-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0b0f17] w-full max-w-2xl rounded-3xl border border-slate-800/80 overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-850 flex justify-between items-center bg-[#0e1320]">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                Secure Agent Installation Guide
              </h3>
              <button
                onClick={() => setShowAgentInstallModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-sm p-1.5 hover:bg-slate-800/50 rounded-xl"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              <p className="text-slate-300 text-sm leading-relaxed">
                Run the command below on your target server to automatically download and install the monitoring agent. Ensure you have root/sudo privileges.
              </p>

              {/* Command Box */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-semibold block">Step 1: Execute Installation Command</span>
                  {copied && (
                    <span className="text-xs text-emerald-400 font-medium animate-pulse flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Copied to clipboard!
                    </span>
                  )}
                </div>
                <div className="relative bg-[#05070a] rounded-2xl border border-slate-800 p-4 font-mono text-xs text-slate-200 overflow-x-auto select-all group">
                  <pre className="pr-36 whitespace-pre-wrap break-all leading-relaxed">
                    {`curl -s "http://192.168.6.91:3000/api/v1/hosts/install" -H "X-API-ID: serverguard-agent" -H "X-API-KEY: ${agentApiKey}" | sudo sh`}
                  </pre>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(`curl -s "http://192.168.6.91:3000/api/v1/hosts/install" -H "X-API-ID: serverguard-agent" -H "X-API-KEY: ${agentApiKey}" | sudo sh`);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-blue-600 hover:bg-blue-500 text-white font-medium px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-blue-600/20 active:scale-95 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                    </svg>
                    Copy Command
                  </button>
                </div>
              </div>

              {/* Warning/Security Section */}
              <div className="bg-[#1e1416]/40 border border-rose-500/20 rounded-2xl p-4 flex gap-3">
                <div className="w-5 h-5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center text-xs font-bold shrink-0">!</div>
                <div>
                  <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider">IMPORTANT</h4>
                  <p className="text-xs text-rose-300/90 leading-relaxed mt-1">
                    After successful installation, execute the command <code className="bg-black/40 px-1 py-0.5 rounded font-mono text-white text-[11px]">cat /dev/null &gt; ~/.bash_history && history -w</code> on the target server so the API Key is permanently cleared from disk history.
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-[#0d121c] border-t border-slate-800/60 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-mono">Agent Status:</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400">Ready to Deploy</span>
              </div>
              <button
                onClick={() => setShowAgentInstallModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {editingServerCommentId && (
        <div id="edit-comment-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm print:hidden">
          <div className="bg-[#141416] w-full max-w-md rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                Outage & Incident Note
              </h3>
              <button 
                onClick={() => setEditingServerCommentId(null)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-mono">Target Server</span>
                <span className="text-sm font-bold text-white block">
                  {servers.find(s => s.id === editingServerCommentId)?.name} ({servers.find(s => s.id === editingServerCommentId)?.ip})
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 font-semibold block">Root Cause & Mitigation Note</label>
                <textarea 
                  placeholder="Document root cause and corrective actions taken (this note will be included in the SLA PDF report)..." 
                  rows={4}
                  value={serverCommentText}
                  onChange={(e) => setServerCommentText(e.target.value)}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-indigo-500 resize-none leading-relaxed"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingServerCommentId(null)}
                  className="flex-1 bg-[#1e1e21] hover:bg-[#252528] text-slate-300 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border border-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveServerComment(editingServerCommentId, serverCommentText)}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-lg shadow-indigo-500/20"
                >
                  Save Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications Container */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none print:hidden">
        <AnimatePresence>
          {toasts.slice(-1).map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 50, scale: 0.9, x: 50 }}
              animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8, x: 100, transition: { duration: 0.2 } }}
              layout
              className="toast-incident-card pointer-events-auto bg-[#18181b]/95 backdrop-blur-md border border-slate-800/80 p-4 rounded-2xl shadow-2xl flex gap-3.5 items-start relative overflow-hidden"
            >
              {/* Left accent border depending on status */}
              <div className={`absolute top-0 bottom-0 left-0 w-1.5 ${toast.newStatus === "online" ? "bg-emerald-500" : toast.newStatus === "offline" ? "bg-rose-500" : "bg-amber-500"}`} />
              
              {/* Icon */}
              <div className="pl-1.5 pt-0.5 shrink-0">
                {toast.newStatus === "online" ? (
                  <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                ) : toast.newStatus === "offline" ? (
                  <div className="p-2 bg-rose-500/10 rounded-xl text-rose-400 border border-rose-500/20 animate-bounce">
                    <XCircle className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="p-2 bg-amber-500/10 rounded-xl text-amber-400 border border-amber-500/20 animate-pulse">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                )}
              </div>

              {/* Text content */}
              <div className="flex-1 min-w-0 pr-4">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${toast.newStatus === "online" ? "text-emerald-400" : "text-slate-500"}`}>
                    {toast.newStatus === "online" ? (currentLanguage === "id" ? "Pemulihan Node (ONLINE)" : "Node Recovery (ONLINE)") : t("toast_incident_title", "Node Incident Alert")}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {toast.timestamp}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white mt-1 truncate">
                  {toast.serverName}
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {currentLanguage === "id" ? (
                    toast.newStatus === "online" ? (
                      <>
                        Status server <span className="font-bold text-white">{toast.serverName}</span> telah <span className="text-emerald-400 font-semibold font-mono text-[11px] bg-emerald-500/10 px-1 py-0.5 rounded border border-emerald-500/20">PULIH & ONLINE</span> kembali dari status sebelumnya ({toast.oldStatus}).
                      </>
                    ) : (
                      <>
                        Status server berubah dari <span className="text-emerald-400 font-semibold font-mono text-[11px] bg-emerald-500/5 px-1 py-0.5 rounded">online</span> menjadi <span className={`font-semibold font-mono text-[11px] px-1 py-0.5 rounded ${toast.newStatus === "offline" ? "bg-rose-500/10 text-rose-400" : "bg-amber-500/10 text-amber-400"}`}>{toast.newStatus}</span>.
                      </>
                    )
                  ) : (
                    toast.newStatus === "online" ? (
                      <>
                        Server <span className="font-bold text-white">{toast.serverName}</span> has <span className="text-emerald-400 font-semibold font-mono text-[11px] bg-emerald-500/10 px-1 py-0.5 rounded border border-emerald-500/20">RECOVERED & ONLINE</span> back from {toast.oldStatus}.
                      </>
                    ) : (
                      <>
                        Server status changed from <span className="text-emerald-400 font-semibold font-mono text-[11px] bg-emerald-500/5 px-1 py-0.5 rounded">online</span> to <span className={`font-semibold font-mono text-[11px] px-1 py-0.5 rounded ${toast.newStatus === "offline" ? "bg-rose-500/10 text-rose-400" : "bg-amber-500/10 text-amber-400"}`}>{toast.newStatus}</span>.
                      </>
                    )
                  )}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    onClick={() => {
                      navigateTab("servers");
                    }}
                    className="text-[10px] bg-[#27272a] hover:bg-[#3f3f46] text-indigo-400 hover:text-indigo-300 border border-slate-800 px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1"
                  >
                    {t("btn_manage_server", "Manage Server")} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="absolute top-3 right-3 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer p-0.5 hover:bg-slate-800/40 rounded-lg text-xs"
                title="Close"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* 6. DIALOG MODAL: SERVICE & PORT DISCOVERY */}
      {serviceDiscoveryServer && (
        <div id="service-discovery-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#0b0f17] w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-[#0e1320]">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                  Service & Port Discovery Auto-Scan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {serviceDiscoveryServer.name} ({serviceDiscoveryServer.ip})
                </p>
              </div>
              <button
                onClick={() => setServiceDiscoveryServer(null)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-sm p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800/50 rounded-xl"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4">
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 p-3.5 rounded-2xl">
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Node Monitoring Method</span>
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase font-mono">{serviceDiscoveryServer.monitoringType}</span>
                </div>
                <button
                  onClick={() => handleRescanServices(serviceDiscoveryServer.id)}
                  disabled={isRescanningServices}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-50 active:scale-98"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRescanningServices ? 'animate-spin' : ''}`} />
                  {isRescanningServices ? 'Scanning Ports...' : 'Rescan Services'}
                </button>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-300 uppercase tracking-wider mb-2.5">
                  Active Services & Ports Detected
                </h4>
                {serviceDiscoveryServer.activeServices && serviceDiscoveryServer.activeServices.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {serviceDiscoveryServer.activeServices.map((svc, sIdx) => (
                      <div key={sIdx} className="bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 px-3 py-1.5 rounded-xl flex items-center gap-2 font-mono text-xs text-cyan-800 dark:text-cyan-300 font-bold">
                        <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
                        {svc}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 p-4 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400">
                    No active service ports detected yet. Click 'Rescan Services' to run live port scan.
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-300 uppercase tracking-wider mb-2.5">
                  Detected Service & Port Details
                </h4>
                {(() => {
                  const services = serviceDiscoveryServer.detectedServices || [];
                  if (services.length === 0) {
                    return (
                      <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 p-4 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400">
                        No service ports scanned on this server yet.
                      </div>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {services.map((svc, sIdx) => {
                        const isDown = svc.status === 'down' || svc.status === 'inactive';
                        return (
                          <div key={sIdx} className={`p-3 rounded-xl border flex items-center justify-between font-mono text-xs ${
                            isDown
                              ? "bg-rose-50/60 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/30 text-rose-900 dark:text-rose-200"
                              : "bg-emerald-50/60 dark:bg-emerald-500/5 border-emerald-200/80 dark:border-emerald-500/20 text-slate-900 dark:text-slate-200"
                          }`}>
                            <div>
                              <div className={`font-bold flex items-center gap-1.5 ${isDown ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-white"}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isDown ? "bg-rose-500 animate-pulse" : "bg-emerald-500 animate-pulse"}`}></span>
                                {svc.name}
                              </div>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Port {svc.port} • {svc.category || 'TCP'}</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isDown
                                ? "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300"
                                : "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                            }`}>
                              {isDown ? "DOWN" : `${svc.latency || 1}ms`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-[#0e1320] border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setServiceDiscoveryServer(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* MODAL UBAH PASSWORD PENGGUNA */}
      {/* ========================================= */}
      {isChangePassOpen && currentUser && (
        <div id="change-password-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in font-sans">
          <div className="change-pass-modal-card bg-white dark:bg-[#141416] w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl space-y-0 text-slate-900 dark:text-slate-100">
            <div className="change-pass-modal-header px-6 py-5 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center bg-slate-50 dark:bg-[#1a1a1e]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">Change Account Password</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">User: <strong className="text-slate-800 dark:text-slate-200">{currentUser.name}</strong> ({currentUser.username})</p>
                </div>
              </div>
              <button 
                onClick={() => setIsChangePassOpen(false)}
                className="change-pass-close-btn w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleChangePasswordSubmit} className="p-6 space-y-4">
              {/* New Password */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-400">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPass ? "text" : "password"}
                    value={changePassNew}
                    onChange={(e) => setChangePassNew(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3.5 pr-10 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-500 font-mono"
                    placeholder="Enter new password (min 4 characters)..."
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 cursor-pointer"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-400">Confirm New Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? "text" : "password"}
                    value={changePassConfirm}
                    onChange={(e) => setChangePassConfirm(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3.5 pr-10 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-500 font-mono"
                    placeholder="Re-enter new password..."
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 cursor-pointer"
                  >
                    {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsChangePassOpen(false)}
                  className="change-pass-cancel-btn flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer border border-slate-200 dark:border-transparent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50 shadow-md shadow-blue-500/20"
                >
                  {actionLoading ? "Saving..." : "Save New Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* MODAL EDIT EKSKLUSI SLA (SUPER ADMIN) */}
      {/* ========================================= */}
      {editingExclusion && currentUser?.role === "super_admin" && (
        <div id="edit-exclusion-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in font-sans">
          <div className="bg-white dark:bg-[#141416] w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl space-y-0 text-slate-900 dark:text-slate-100">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center bg-slate-50 dark:bg-[#1a1a1e]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">Edit SLA Exclusion Record</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Edit authorization & excluded duration for Super Admin</p>
                </div>
              </div>
              <button 
                onClick={() => setEditingExclusion(null)}
                className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateExclusionSubmit} className="p-6 space-y-4">
              {/* Target Info */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                <span className="text-[10px] text-slate-500 font-semibold uppercase block mb-0.5">Exclusion Target:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {editingExclusion.serverName ? `${editingExclusion.serverName}` : (editingExclusion.groupName === "all" ? "All Server Groups" : `Group: ${editingExclusion.groupName}`)}
                </span>
              </div>

              {/* Excluded Minutes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-400">Excluded Downtime Duration (Minutes)</label>
                <input
                  type="number"
                  min="0"
                  value={editExMinutes}
                  onChange={(e) => setEditExMinutes(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3.5 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500 font-mono font-bold"
                  required
                />
              </div>

              {/* Justification Reason */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-400">Justification Reason / Audit Trail</label>
                <textarea
                  value={editExReason}
                  onChange={(e) => setEditExReason(e.target.value)}
                  rows={3}
                  className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 p-3 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
                  placeholder="Explain justification for exclusion..."
                  required
                />
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-400">Authorization Status</label>
                <select
                  value={editExStatus}
                  onChange={(e) => setEditExStatus(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-[#1e1e21] text-slate-900 dark:text-slate-200 py-2.5 px-3.5 rounded-xl text-xs border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-indigo-500 font-semibold"
                >
                  <option value="approved">APPROVED</option>
                  <option value="rejected">REJECTED</option>
                  <option value="pending">PENDING</option>
                </select>
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingExclusion(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer border border-slate-200 dark:border-transparent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================= */}
      {/* MODAL JADWAL PEMELIHARAAN (MAINTENANCE)   */}
      {/* ========================================= */}
      <MaintenanceModal
        isOpen={isMaintenanceModalOpen}
        onClose={() => setIsMaintenanceModalOpen(false)}
        servers={servers}
      />

      {/* ========================================= */}
      {/* MODAL 2FA / TOTP GOOGLE AUTHENTICATOR     */}
      {/* ========================================= */}
      <TwoFactorAuthModal
        isOpen={is2faModalOpen}
        onClose={() => {
          if (!is2faMandatory) {
            setIs2faModalOpen(false);
          }
        }}
        currentUser={currentUser}
        isMandatory={is2faMandatory}
        currentLanguage={currentLanguage}
        onUserUpdated={(updatedUser) => {
          setCurrentUser(updatedUser);
          sessionStorage.setItem("serverguard_user", JSON.stringify(updatedUser));
          if (updatedUser.twoFactorEnabled) {
            setIs2faMandatory(false);
          }
          loadAllData(true);
        }}
      />


    </div>
  );
}

