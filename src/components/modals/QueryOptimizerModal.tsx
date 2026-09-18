import React, { useState } from "react";
import { 
  Sparkles, 
  Copy, 
  Check, 
  AlertTriangle, 
  CheckCircle2, 
  Zap, 
  Layers, 
  TrendingUp, 
  Info
} from "lucide-react";
import { OptimizationAnalysis } from "../../utils/queryOptimizer";
import { useLanguage } from "../../i18n";

export interface QueryOptimizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: OptimizationAnalysis | null;
  currentLanguage?: "en" | "id";
}

export const QueryOptimizerModal: React.FC<QueryOptimizerModalProps> = ({
  isOpen,
  onClose,
  analysis,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const isId = (currentLanguage || language) === "id";

  const [copiedIndex, setCopiedIndex] = useState(false);
  const [copiedOptimizedSql, setCopiedOptimizedSql] = useState(false);

  if (!isOpen || !analysis) return null;

  const handleCopyIndex = () => {
    navigator.clipboard.writeText(analysis.suggestedIndexSql);
    setCopiedIndex(true);
    setTimeout(() => setCopiedIndex(false), 2000);
  };

  const handleCopyOptimizedSql = () => {
    navigator.clipboard.writeText(analysis.optimizedSql);
    setCopiedOptimizedSql(true);
    setTimeout(() => setCopiedOptimizedSql(false), 2000);
  };

  const isCritical = analysis.severity === "critical";
  const isWarning = analysis.severity === "warning";

  return (
    <div id="query-optimizer-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#141416] w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden shadow-2xl space-y-4 p-6 relative text-slate-800 dark:text-slate-200 transition-colors">
        {/* Modal Header */}
        <div className="flex justify-between items-start border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-500 dark:text-amber-400 border border-amber-500/20 shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isId ? "Database Query Optimizer & Index Advisor" : "Database Query Optimizer & Index Advisor"}
                </h3>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  {analysis.engine}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {isId ? "Target Tabel:" : "Target Table:"} <span className="font-bold text-slate-800 dark:text-slate-200">{analysis.tableName}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs font-bold"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Modal Content */}
        <div className="overflow-y-auto space-y-4 pr-1 max-h-[calc(85vh-160px)]">
          {/* 1. Original Query Box */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 font-mono">
              {isId ? "Pernyataan SQL Mentah Yang Dianalisis:" : "Raw SQL Statement Analyzed:"}
            </label>
            <div className="bg-slate-900 dark:bg-[#0c0c0e] text-amber-200 font-mono text-xs p-3 rounded-xl border border-slate-800 select-all leading-relaxed overflow-x-auto break-all shadow-inner">
              {analysis.query}
            </div>
          </div>

          {/* 2. Diagnosis & Bottleneck Card */}
          <div className={`p-4 rounded-2xl border transition-colors ${
            isCritical 
              ? "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40" 
              : isWarning
              ? "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40"
              : "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40"
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {isCritical ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              ) : isWarning ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <h4 className={`text-xs font-bold ${
                isCritical ? "text-rose-700 dark:text-rose-300" : isWarning ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"
              }`}>
                {analysis.title}
              </h4>
            </div>

            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
              {analysis.bottlenecks.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-slate-400 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-500 dark:text-slate-400">{isId ? "Estimasi Akselerasi:" : "Estimated Acceleration:"}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                {analysis.expectedImprovement}
              </span>
            </div>
          </div>

          {/* 3. Recommended CREATE INDEX Action */}
          <div className="bg-slate-50 dark:bg-[#1a1a1e] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase font-mono">
                  {isId ? "Rekomendasi Skrip Index Database" : "Recommended Database Index Script"}
                </span>
              </div>
              <button
                onClick={handleCopyIndex}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-sm"
              >
                {copiedIndex ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIndex ? (isId ? "Tersalin!" : "Copied!") : "Copy Index SQL"}</span>
              </button>
            </div>

            <div className="bg-slate-900 dark:bg-[#0c0c0e] text-emerald-300 font-mono text-xs p-3 rounded-xl border border-slate-800 select-all leading-relaxed break-all">
              {analysis.suggestedIndexSql}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
              <Info className="w-3.5 h-3.5 inline mr-1 text-blue-500" />
              {analysis.explanation}
            </p>
          </div>

          {/* 4. Optimized Query Rewrite */}
          {analysis.optimizedSql !== analysis.query && (
            <div className="bg-slate-50 dark:bg-[#1a1a1e] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white uppercase font-mono">
                    {isId ? "Saran Penulisan Ulang Query (Query Rewrite)" : "Query Rewrite Recommendation"}
                  </span>
                </div>
                <button
                  onClick={handleCopyOptimizedSql}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer active:scale-95"
                >
                  {copiedOptimizedSql ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOptimizedSql ? (isId ? "Tersalin!" : "Copied!") : "Copy SQL"}</span>
                </button>
              </div>

              <div className="bg-slate-900 dark:bg-[#0c0c0e] text-amber-200/90 font-mono text-xs p-3 rounded-xl border border-slate-800 select-all leading-relaxed break-all">
                {analysis.optimizedSql}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <span className="text-[11px] text-slate-400 font-mono">
            {isId ? `Optimasi Berdasarkan Heuristik Mesin Relasional ${analysis.engine}` : `Optimized using relational engine heuristics for ${analysis.engine}`}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            {isId ? "Tutup" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
};
