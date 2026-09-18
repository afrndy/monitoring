import React, { useState, useEffect } from "react";
import {
  Globe,
  Plus,
  Play,
  Pause,
  Trash2,
  Edit2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Zap,
  Code as Code2,
  Copy,
  Check,
  Search,
  Radio,
  BarChart2,
  ExternalLink,
} from "lucide-react";
import { HttpMonitorTarget } from "../../types";
import {
  getSyntheticMonitors,
  addSyntheticMonitor,
  updateSyntheticMonitor,
  deleteSyntheticMonitor,
  testSyntheticProbe,
} from "../../lib/api";
import { useLanguage } from "../../i18n";

export interface HttpSyntheticTabProps {
  onNotify?: (message: string, type?: "success" | "error" | "info" | "warning") => void;
  currentLanguage?: "en" | "id";
}

export const HttpSyntheticTab: React.FC<HttpSyntheticTabProps> = ({ onNotify, currentLanguage }) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const [monitors, setMonitors] = useState<HttpMonitorTarget[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Modal states
  const [showPrometheusInfo, setShowPrometheusInfo] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingMonitor, setEditingMonitor] = useState<HttpMonitorTarget | null>(null);
  const [formData, setFormData] = useState<Partial<HttpMonitorTarget>>({
    name: "",
    url: "https://",
    method: "GET",
    intervalSeconds: 30,
    timeoutMs: 5000,
    expectedStatusCode: 200,
    keywordAssertion: "",
    headers: {},
    body: "",
    alertOnFailure: true,
    notifyTelegram: true,
    notifyDiscord: false,
    notifySlack: false,
    notifyEmail: false,
  });

  // Custom headers JSON string for modal
  const [headersJson, setHeadersJson] = useState("{}");

  // Test probe state
  const [testingProbe, setTestingProbe] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  // Prometheus copy state
  const [copiedPrometheus, setCopiedPrometheus] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);

  const fetchMonitors = async () => {
    try {
      const data = await getSyntheticMonitors();
      setMonitors(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error(err);
      setMonitors([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMonitors();
    const timer = setInterval(fetchMonitors, 10000); // Polling every 10s
    return () => clearInterval(timer);
  }, []);

  const handleOpenAddModal = () => {
    setEditingMonitor(null);
    setFormData({
      name: "",
      url: "https://",
      method: "GET",
      intervalSeconds: 30,
      timeoutMs: 5000,
      expectedStatusCode: 200,
      keywordAssertion: "",
      headers: {},
      body: "",
      alertOnFailure: true,
      notifyTelegram: true,
      notifyDiscord: false,
      notifySlack: false,
      notifyEmail: false,
    });
    setHeadersJson("{}");
    setTestResult(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (m: HttpMonitorTarget) => {
    setEditingMonitor(m);
    setFormData({
      name: m.name,
      url: m.url,
      method: m.method,
      intervalSeconds: m.intervalSeconds,
      timeoutMs: m.timeoutMs,
      expectedStatusCode: m.expectedStatusCode,
      keywordAssertion: m.keywordAssertion || "",
      headers: m.headers || {},
      body: m.body || "",
      alertOnFailure: m.alertOnFailure,
      notifyTelegram: m.notifyTelegram,
      notifyDiscord: m.notifyDiscord,
      notifySlack: m.notifySlack,
      notifyEmail: m.notifyEmail,
    });
    setHeadersJson(JSON.stringify(m.headers || {}, null, 2));
    setTestResult(null);
    setIsModalOpen(true);
  };

  const handleSaveMonitor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let parsedHeaders = {};
      try {
        if (headersJson.trim()) {
          parsedHeaders = JSON.parse(headersJson);
        }
      } catch (err) {
        if (onNotify) onNotify(isId ? "Format JSON Headers tidak valid" : "Invalid JSON Headers format", "error");
        return;
      }

      const payload = {
        ...formData,
        headers: parsedHeaders,
      };

      if (editingMonitor) {
        await updateSyntheticMonitor(editingMonitor.id, payload);
        if (onNotify) onNotify(isId ? "Synthetic monitor berhasil diperbarui" : "Synthetic monitor updated successfully", "success");
      } else {
        await addSyntheticMonitor(payload);
        if (onNotify) onNotify(isId ? "Synthetic monitor baru berhasil ditambahkan" : "New synthetic monitor added successfully", "success");
      }

      setIsModalOpen(false);
      fetchMonitors();
    } catch (err: any) {
      if (onNotify) onNotify(err.message || (isId ? "Gagal menyimpan monitor" : "Failed to save monitor"), "error");
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(isId ? `Hapus monitor "${name}"?` : `Delete monitor "${name}"?`)) return;
    try {
      await deleteSyntheticMonitor(id);
      if (onNotify) onNotify(isId ? `Monitor "${name}" telah dihapus` : `Monitor "${name}" deleted`, "info");
      fetchMonitors();
    } catch (err: any) {
      if (onNotify) onNotify(err.message || (isId ? "Gagal menghapus monitor" : "Failed to delete monitor"), "error");
    }
  };

  const handleTogglePause = async (m: HttpMonitorTarget) => {
    try {
      const nextPaused = !m.isPaused;
      await updateSyntheticMonitor(m.id, { isPaused: nextPaused });
      if (onNotify) {
        onNotify(
          nextPaused 
            ? (isId ? `Monitor ${m.name} dijeda` : `Monitor ${m.name} paused`)
            : (isId ? `Monitor ${m.name} diaktifkan kembali` : `Monitor ${m.name} resumed`),
          "info"
        );
      }
      fetchMonitors();
    } catch (err: any) {
      if (onNotify) onNotify(err.message || (isId ? "Gagal mengubah status monitor" : "Failed to update monitor status"), "error");
    }
  };

  const handleTestProbe = async () => {
    if (!formData.url) return;
    setTestingProbe(true);
    setTestResult(null);
    try {
      let parsedHeaders = {};
      try {
        if (headersJson.trim()) parsedHeaders = JSON.parse(headersJson);
      } catch (e) {}

      const res = await testSyntheticProbe({
        url: formData.url,
        method: formData.method,
        headers: parsedHeaders,
        body: formData.body,
        expectedStatusCode: formData.expectedStatusCode,
        keywordAssertion: formData.keywordAssertion,
        timeoutMs: formData.timeoutMs,
      });
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        success: false,
        statusCode: 0,
        responseTimeMs: 0,
        dnsTimeMs: 0,
        tlsTimeMs: 0,
        ttfbMs: 0,
        errorMessage: err.message || "Probe request failed",
      });
    } finally {
      setTestingProbe(false);
    }
  };

  const handleQuickProbe = async (m: HttpMonitorTarget) => {
    try {
      if (onNotify) onNotify(isId ? `Menguji probe ${m.name}...` : `Testing probe ${m.name}...`, "info");
      const res = await testSyntheticProbe({
        url: m.url,
        method: m.method,
        headers: m.headers,
        body: m.body,
        expectedStatusCode: m.expectedStatusCode,
        keywordAssertion: m.keywordAssertion,
        timeoutMs: m.timeoutMs,
      });
      if (res.success) {
        if (onNotify) onNotify(isId ? `Probe ${m.name} SUKSES (${res.responseTimeMs}ms, HTTP ${res.statusCode})` : `Probe ${m.name} SUCCESS (${res.responseTimeMs}ms, HTTP ${res.statusCode})`, "success");
      } else {
        if (onNotify) onNotify(isId ? `Probe ${m.name} GAGAL: ${res.errorMessage || `HTTP ${res.statusCode}`}` : `Probe ${m.name} FAILED: ${res.errorMessage || `HTTP ${res.statusCode}`}`, "error");
      }
      fetchMonitors();
    } catch (err: any) {
      if (onNotify) onNotify(`Probe error: ${err.message}`, "error");
    }
  };

  const copyToClipboard = (text: string, isPrometheusUrl = true) => {
    navigator.clipboard.writeText(text);
    if (isPrometheusUrl) {
      setCopiedPrometheus(true);
      setTimeout(() => setCopiedPrometheus(false), 2000);
    } else {
      setCopiedConfig(true);
      setTimeout(() => setCopiedConfig(false), 2000);
    }
    if (onNotify) onNotify(isId ? "Tersalin ke clipboard!" : "Copied to clipboard!", "info");
  };

  // Summary Metrics
  const safeMonitors = Array.isArray(monitors) ? monitors : [];
  const totalCount = safeMonitors.length;
  const upCount = safeMonitors.filter((m) => m.status === "up" && !m.isPaused).length;
  const degradedCount = safeMonitors.filter((m) => m.status === "degraded" && !m.isPaused).length;
  const downCount = safeMonitors.filter((m) => m.status === "down" && !m.isPaused).length;
  const pausedCount = safeMonitors.filter((m) => m.isPaused).length;

  const validLatencies = safeMonitors.filter((m) => m.lastResponseTimeMs && !m.isPaused).map((m) => m.lastResponseTimeMs!);
  const avgLatency = validLatencies.length ? Math.round(validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length) : 0;

  const filteredMonitors = safeMonitors.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.url.toLowerCase().includes(searchQuery.toLowerCase());
    if (filterStatus === "all") return matchesSearch;
    if (filterStatus === "up") return matchesSearch && m.status === "up" && !m.isPaused;
    if (filterStatus === "down") return matchesSearch && m.status === "down" && !m.isPaused;
    if (filterStatus === "degraded") return matchesSearch && m.status === "degraded" && !m.isPaused;
    if (filterStatus === "paused") return matchesSearch && m.isPaused;
    return matchesSearch;
  });

  const prometheusScrapeSnippet = `scrape_configs:
  - job_name: 'serverguard'
    scrape_interval: 15s
    metrics_path: '/metrics'
    static_configs:
      - targets: ['${window.location.hostname || "localhost"}:${window.location.port || "3000"}']`;

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner - Clean Light/Dark Theme matching ServerGuard Design System */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#141416] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Synthetic API & Microservices Prober
              <span className="text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-bold">
                OpenMetrics Ready
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isId 
                ? "Uji ketersediaan API, dekomposisi latensi HTTP/TLS/DNS/TTFB, dan validasi body response secara otomatis."
                : "Automated active probes measuring DNS, TLS handshake, TTFB & HTTP body response validation."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPrometheusInfo(!showPrometheusInfo)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer shadow-sm"
          >
            <BarChart2 className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            <span>Prometheus Metrics Exporter</span>
          </button>

          <button
            type="button"
            onClick={fetchMonitors}
            disabled={loading}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            title={isId ? "Segarkan data probe" : "Refresh probe data"}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-indigo-500" : ""}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20 cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isId ? "Tambah Probe Baru" : "Add New Probe"}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm transition-all">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" /> Total Probe
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">{totalCount}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{isId ? "Endpoints dipantau" : "Monitored endpoints"}</div>
        </div>

        <div className="bg-white dark:bg-[#141416] border border-emerald-200 dark:border-emerald-900/40 rounded-2xl p-4 shadow-sm transition-all">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mb-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Healthy (Up)
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{upCount}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{isId ? "Status 2xx / Sukses" : "Status 2xx / Success"}</div>
        </div>

        <div className="bg-white dark:bg-[#141416] border border-amber-200 dark:border-amber-900/40 rounded-2xl p-4 shadow-sm transition-all">
          <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold mb-1 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Degraded
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">{degradedCount}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{isId ? "Latensi tinggi" : "High latency"}</div>
        </div>

        <div className="bg-white dark:bg-[#141416] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-4 shadow-sm transition-all">
          <div className="text-xs text-rose-600 dark:text-rose-400 font-semibold mb-1 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" /> Down / Fail
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono">{downCount}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{isId ? "Error / Timeout" : "Error / Timeout"}</div>
        </div>

        <div className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm transition-all">
          <div className="text-xs text-blue-600 dark:text-blue-400 font-semibold mb-1 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Avg Latency
          </div>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">{avgLatency} <span className="text-xs font-normal text-slate-400">ms</span></div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{isId ? "Total roundtrip" : "Total roundtrip"}</div>
        </div>

        <div className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm transition-all">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1 flex items-center gap-1.5">
            <Pause className="w-3.5 h-3.5 text-amber-500" /> Paused
          </div>
          <div className="text-2xl font-black text-slate-700 dark:text-slate-300 font-mono">{pausedCount}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{isId ? "Dihentikan manual" : "Manually paused"}</div>
        </div>
      </div>

      {/* Prometheus Exporter Info Banner */}
      <div className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm transition-colors">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 flex items-center justify-center shrink-0">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Prometheus OpenMetrics Exporter Endpoint
                <span className="text-[10px] px-2 py-0.5 rounded bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 font-mono font-bold">
                  GET /metrics
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isId
                  ? "ServerGuard mengekspos semua metrik server, NTI, UPS, SLA %, Synthetic HTTP probes, & Jailed IPs untuk di-scrape oleh Prometheus / Grafana."
                  : "ServerGuard exposes all server metrics, NTI, UPS, SLA %, Synthetic HTTP probes, & Jailed IPs to be scraped by Prometheus / Grafana."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
            <a
              href="/metrics"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
              <span>{isId ? "Buka / metrics" : "Open / metrics"}</span>
            </a>
            <button
              type="button"
              onClick={() => copyToClipboard(`${window.location.origin}/metrics`, true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 border border-orange-500/30 text-xs font-semibold transition-all cursor-pointer"
            >
              {copiedPrometheus ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedPrometheus ? (isId ? "Tersalin!" : "Copied!") : (isId ? "Salin URL" : "Copy URL")}</span>
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(prometheusScrapeSnippet, false)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer"
            >
              {copiedConfig ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Code2 className="w-3.5 h-3.5" />}
              <span>{copiedConfig ? (isId ? "Tersalin!" : "Copied!") : (isId ? "Salin scrape_config" : "Copy scrape_config")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-[#141416] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={isId ? "Cari endpoint URL / nama..." : "Search endpoint URL / name..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-100 dark:bg-[#1a1a1e] text-xs text-slate-800 dark:text-slate-200 pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors font-mono"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
          {(["all", "up", "degraded", "down", "paused"] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition shrink-0 cursor-pointer ${
                filterStatus === st
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-300 dark:border-slate-700"
              }`}
            >
              {st === "all" ? (isId ? "Semua" : "All") : st === "up" ? (isId ? "Up" : "Up") : st === "degraded" ? (isId ? "Degraded" : "Degraded") : st === "down" ? (isId ? "Down" : "Down") : (isId ? "Paused" : "Paused")} {st === "all" ? `(${totalCount})` : ""}
            </button>
          ))}
        </div>
      </div>

      {/* Target Probes Grid / Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 text-slate-500 dark:text-slate-400 bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-slate-800">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-500 mb-3" />
          <p className="text-xs font-medium">{isId ? "Memuat daftar synthetic monitor..." : "Loading synthetic monitors..."}</p>
        </div>
      ) : filteredMonitors.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-3">
            <Globe className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isId ? "Belum ada endpoint yang dipantau" : "No monitored endpoints yet"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mb-4">
            {isId ? "Tambahkan synthetic HTTP probe untuk memantau status API, microservice, atau website secara real-time." : "Add synthetic HTTP probes to monitor API status, microservices, or websites in real-time."}
          </p>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20 cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            {isId ? "Tambah Probe Sekarang" : "Add New Probe"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredMonitors.map((m) => {
            const isPaused = m.isPaused;
            const statusColor = isPaused
              ? "text-slate-500 bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700"
              : m.status === "up"
              ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40"
              : m.status === "degraded"
              ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/40"
              : "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40";

            const methodColor =
              m.method === "GET"
                ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/40"
                : m.method === "POST"
                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40"
                : m.method === "PUT"
                ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/40"
                : "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800/40";

            return (
              <div
                key={m.id}
                className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                {/* Left side: Status & Target Info */}
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div className={`p-3 rounded-2xl border shrink-0 ${statusColor}`}>
                    {isPaused ? (
                      <Pause className="w-5 h-5" />
                    ) : m.status === "up" ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : m.status === "degraded" ? (
                      <AlertTriangle className="w-5 h-5" />
                    ) : (
                      <XCircle className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border uppercase font-mono ${methodColor}`}>
                        {m.method}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{m.name}</h4>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase ${statusColor}`}>
                        {isPaused ? "Paused" : m.status}
                      </span>
                      {m.uptimePercent !== undefined && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono font-bold">
                          {m.uptimePercent.toFixed(1)}% SLA
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                      <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a
                        href={m.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline truncate"
                      >
                        {m.url}
                      </a>
                    </div>

                    {/* Assertion details */}
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Interval: <strong className="text-slate-700 dark:text-slate-300 font-mono">{m.intervalSeconds}s</strong></span>
                      <span>Expected HTTP: <strong className="text-slate-700 dark:text-slate-300 font-mono">{m.expectedStatusCode}</strong></span>
                      {m.keywordAssertion && (
                        <span className="truncate">
                          Body contains: <strong className="text-slate-700 dark:text-slate-300 font-mono">"{m.keywordAssertion}"</strong>
                        </span>
                      )}
                      {m.lastError && (
                        <span className="text-rose-600 dark:text-rose-400 truncate font-mono">
                          Error: {m.lastError}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Center: Timing Latency Decomposition */}
                <div className="flex flex-wrap items-center gap-3 lg:border-l lg:border-r border-slate-200 dark:border-slate-800 lg:px-6">
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-medium font-mono">DNS</div>
                    <div className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                      {m.lastDnsTimeMs !== undefined ? `${m.lastDnsTimeMs}ms` : "-"}
                    </div>
                  </div>
                  <div className="text-slate-300 dark:text-slate-700">/</div>
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-medium font-mono">TLS</div>
                    <div className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                      {m.lastTlsTimeMs !== undefined ? `${m.lastTlsTimeMs}ms` : "-"}
                    </div>
                  </div>
                  <div className="text-slate-300 dark:text-slate-700">/</div>
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-medium font-mono">TTFB</div>
                    <div className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                      {m.lastTtfbMs !== undefined ? `${m.lastTtfbMs}ms` : "-"}
                    </div>
                  </div>
                  <div className="text-slate-300 dark:text-slate-700">=</div>
                  <div className="text-center bg-indigo-50 dark:bg-slate-800/80 px-2.5 py-1 rounded-xl border border-indigo-200 dark:border-slate-700">
                    <div className="text-[10px] text-indigo-600 dark:text-indigo-400 uppercase font-bold font-mono">Total</div>
                    <div className="text-xs font-mono font-black text-indigo-700 dark:text-indigo-300">
                      {m.lastResponseTimeMs !== undefined ? `${m.lastResponseTimeMs}ms` : "-"}
                    </div>
                  </div>
                </div>

                {/* History Sparkline */}
                {m.history && m.history.length > 0 && (
                  <div className="hidden xl:flex flex-col gap-1 items-end w-36">
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium font-mono">Response History</div>
                    <div className="flex items-end gap-1 h-6 w-full justify-end">
                      {m.history.slice(-15).map((h, idx) => {
                        const heightPct = Math.min(100, Math.max(15, (h.responseTimeMs / 500) * 100));
                        const barColor =
                          h.status === "up"
                            ? "bg-emerald-500"
                            : h.status === "degraded"
                            ? "bg-amber-500"
                            : "bg-rose-500";
                        return (
                          <div
                            key={idx}
                            className={`w-1.5 rounded-t-sm ${barColor} hover:opacity-80 transition`}
                            style={{ height: `${heightPct}%` }}
                            title={`${h.responseTimeMs}ms (${new Date(h.timestamp).toLocaleTimeString()})`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Right side: Actions */}
                <div className="flex items-center gap-2 self-end lg:self-center shrink-0">
                  <button
                    onClick={() => handleQuickProbe(m)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                    title={isId ? "Uji Probe Sekarang" : "Test Probe Now"}
                  >
                    <Play className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                  </button>

                  <button
                    onClick={() => handleTogglePause(m)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                    title={isPaused ? (isId ? "Aktifkan Monitor" : "Resume Monitor") : (isId ? "Jeda Monitor" : "Pause Monitor")}
                  >
                    {isPaused ? <Play className="w-4 h-4 text-amber-500" /> : <Pause className="w-4 h-4 text-amber-500" />}
                  </button>

                  <button
                    onClick={() => handleOpenEditModal(m)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                    title={isId ? "Edit Monitor" : "Edit Monitor"}
                  >
                    <Edit2 className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                  </button>

                  <button
                    onClick={() => handleDelete(m.id, m.name)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/30 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                    title={isId ? "Hapus Monitor" : "Delete Monitor"}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Monitor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-[#141416] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 text-slate-900 dark:text-white transition-colors">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800/80 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  <Globe className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingMonitor
                    ? (isId ? "Edit Synthetic Monitor" : "Edit Synthetic Monitor")
                    : (isId ? "Tambah Synthetic Monitor Baru" : "Add New Synthetic Monitor")}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition cursor-pointer text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveMonitor} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isId ? "Nama Monitor *" : "Monitor Name *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isId ? "Contoh: API Gateway Production / Auth Service" : "e.g. Production API Gateway / Auth Service"}
                    value={formData.name || ""}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    HTTP Method
                  </label>
                  <select
                    value={formData.method || "GET"}
                    onChange={(e) => setFormData({ ...formData, method: e.target.value as any })}
                    className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="HEAD">HEAD</option>
                    <option value="PUT">PUT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isId ? "Target URL Endpoint *" : "Target Endpoint URL *"}
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://api.example.com/v1/health"
                  value={formData.url || ""}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isId ? "Interval Polling (Detik)" : "Polling Interval (Seconds)"}
                  </label>
                  <select
                    value={formData.intervalSeconds || 30}
                    onChange={(e) => setFormData({ ...formData, intervalSeconds: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value={10}>{isId ? "Setiap 10 detik" : "Every 10 seconds"}</option>
                    <option value={30}>{isId ? "Setiap 30 detik (Standar)" : "Every 30 seconds (Standard)"}</option>
                    <option value={60}>{isId ? "Setiap 1 menit" : "Every 1 minute"}</option>
                    <option value={300}>{isId ? "Setiap 5 menit" : "Every 5 minutes"}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isId ? "Status HTTP Diharapkan" : "Expected HTTP Status"}
                  </label>
                  <input
                    type="number"
                    value={formData.expectedStatusCode || 200}
                    onChange={(e) => setFormData({ ...formData, expectedStatusCode: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isId ? "Batas Waktu Timeout (ms)" : "Timeout Limit (ms)"}
                  </label>
                  <input
                    type="number"
                    value={formData.timeoutMs || 5000}
                    onChange={(e) => setFormData({ ...formData, timeoutMs: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isId ? "Keyword Assertion (Opsional)" : "Keyword Assertion (Optional)"}
                </label>
                <input
                  type="text"
                  placeholder={isId ? 'Harus mengandung teks contoh: "status":"ok" atau "healthy"' : 'Must contain text e.g. "status":"ok" or "healthy"'}
                  value={formData.keywordAssertion || ""}
                  onChange={(e) => setFormData({ ...formData, keywordAssertion: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isId ? "Custom Headers (format JSON)" : "Custom Headers (JSON format)"}
                </label>
                <textarea
                  rows={2}
                  value={headersJson}
                  onChange={(e) => setHeadersJson(e.target.value)}
                  placeholder='{"Authorization": "Bearer token", "Content-Type": "application/json"}'
                  className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              {(formData.method === "POST" || formData.method === "PUT") && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isId ? "Request Body (Payload JSON / Mentah)" : "Request Body (JSON / Raw Payload)"}
                  </label>
                  <textarea
                    rows={3}
                    value={formData.body || ""}
                    onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                    placeholder='{"action": "ping", "client": "serverguard"}'
                    className="w-full bg-slate-50 dark:bg-[#1a1a1e] border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              {/* Notification Channels */}
              <div className="bg-slate-50 dark:bg-[#1a1a1e] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  {isId ? "Notifikasi saat Gangguan / Recovery" : "Incident & Recovery Alert Dispatching"}
                </label>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.notifyTelegram)}
                      onChange={(e) => setFormData({ ...formData, notifyTelegram: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-0"
                    />
                    Telegram Bot
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.notifyDiscord)}
                      onChange={(e) => setFormData({ ...formData, notifyDiscord: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-0"
                    />
                    Discord Webhook
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.notifySlack)}
                      onChange={(e) => setFormData({ ...formData, notifySlack: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-0"
                    />
                    Slack
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.notifyEmail)}
                      onChange={(e) => setFormData({ ...formData, notifyEmail: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-0"
                    />
                    Email
                  </label>
                </div>
              </div>

              {/* Live Test Probe Box */}
              <div className="bg-slate-50 dark:bg-[#1a1a1e] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    {isId ? "Uji Coba Langsung Probe" : "Live Probe Test"}
                  </span>
                  <button
                    type="button"
                    onClick={handleTestProbe}
                    disabled={testingProbe || !formData.url}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer shadow-sm"
                  >
                    {testingProbe ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                    {testingProbe ? (isId ? "Menguji..." : "Testing...") : (isId ? "Uji Sekarang" : "Test Now")}
                  </button>
                </div>

                {testResult && (
                  <div
                    className={`mt-2 p-3 rounded-xl border text-xs font-mono space-y-1 ${
                      testResult.success
                        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>Status: {testResult.success ? "SUCCESS" : "FAILED"}</span>
                      <span>HTTP Code: {testResult.statusCode}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      DNS: {testResult.dnsTimeMs}ms | TLS: {testResult.tlsTimeMs}ms | TTFB: {testResult.ttfbMs}ms | Total: {testResult.responseTimeMs}ms
                    </div>
                    {testResult.errorMessage && (
                      <div className="text-rose-600 dark:text-rose-400 mt-1 font-bold">Error: {testResult.errorMessage}</div>
                    )}
                    {testResult.responseBodySnippet && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                        Snippet: {testResult.responseBodySnippet}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition cursor-pointer"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition cursor-pointer active:scale-95"
                >
                  {editingMonitor ? (isId ? "Perbarui Monitor" : "Update Monitor") : (isId ? "Simpan Monitor" : "Save Monitor")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
