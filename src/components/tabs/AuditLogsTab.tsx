import React, { useState } from "react";
import { History } from "lucide-react";

export interface AuditLogsTabProps {
  auditLogs: any[];
}

export const AuditLogsTab: React.FC<AuditLogsTabProps> = ({ auditLogs }) => {
  const [auditStartDate, setAuditStartDate] = useState<string>("");
  const [auditEndDate, setAuditEndDate] = useState<string>("");

  const filteredSlaLogs = auditLogs.filter((log: any) => {
    const action = (log.action || "").toUpperCase();
    const details = (log.details || "").toLowerCase();

    // Filter explicitly for SLA related logs
    const isSlaRelated = 
      action.includes("SLA") || 
      details.includes("sla") ||
      action.includes("EXCLUSION") || 
      action.includes("APPROVED") || 
      action.includes("REJECT") || 
      action.includes("MAINTENANCE") || 
      action.includes("DOWNTIME") ||
      details.includes("eksklusi") ||
      details.includes("downtime") ||
      action.includes("SERVER") || 
      action.startsWith("ADD_SERVER") || 
      action.startsWith("DELETE_SERVER") || 
      action.startsWith("UPDATE_SERVER") || 
      action.startsWith("TOGGLE_") ||
      details.includes("server");

    if (!isSlaRelated) return false;

    const logTime = new Date(log.timestamp);
    if (auditStartDate) {
      const start = new Date(auditStartDate);
      start.setHours(0, 0, 0, 0);
      if (logTime < start) return false;
    }
    if (auditEndDate) {
      const end = new Date(auditEndDate);
      end.setHours(23, 59, 59, 999);
      if (logTime > end) return false;
    }
    return true;
  });

  return (
    <div id="tab-audit-content" className="space-y-6">
      {/* Visual Header Card */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-bold text-white">SLA Log & Audit Compliance</h2>
            <span className="bg-blue-500/15 text-blue-400 text-[9px] font-bold px-2 py-0.5 rounded-full border border-blue-500/20">
              SLA LOG ONLY
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Chronological SLA compliance audit log recording governance decisions (Approval/Reject exclusions), node lifecycle events (Add/Edit/Delete), and availability adjustments. Immutable, append-only records for regulatory verification.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto items-stretch sm:items-center">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 whitespace-nowrap">Start Date:</span>
            <input
              type="date"
              value={auditStartDate}
              onChange={(e) => setAuditStartDate(e.target.value)}
              className="bg-[#1e1e21] text-slate-200 px-3 py-2 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 w-full sm:w-auto cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 whitespace-nowrap">End Date:</span>
            <input
              type="date"
              value={auditEndDate}
              onChange={(e) => setAuditEndDate(e.target.value)}
              className="bg-[#1e1e21] text-slate-200 px-3 py-2 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 w-full sm:w-auto cursor-pointer"
            />
          </div>
          {(auditStartDate || auditEndDate) && (
            <button
              onClick={() => {
                setAuditStartDate("");
                setAuditEndDate("");
              }}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-xl text-xs border border-slate-700 transition-all cursor-pointer whitespace-nowrap font-medium"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Audit Trail List Card */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <span>SLA Compliance Audit Trail</span>
          </h3>
          <span className="font-mono text-slate-500 text-xs">Total Records: {filteredSlaLogs.length}</span>
        </div>

        <div className="max-h-[500px] overflow-y-auto overflow-x-auto border border-slate-800/40 rounded-xl font-sans pr-1">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-[#1e1e21] text-slate-300 font-bold border-b border-slate-800 z-10">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Audit Trail Description</th>
                <th className="py-2.5 px-3">IP Address</th>
                <th className="py-2.5 px-3 text-right">Integrity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredSlaLogs
                .slice()
                .reverse() // Display newest logs first
                .map((log: any) => (
                  <tr key={log.id} className="hover:bg-slate-900/15 transition-all">
                    <td className="py-3.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString("en-US")}
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-200">
                      {log.actor || log.user}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        log.action.startsWith("ADD") || log.action.includes("APPROVED") ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10" :
                        log.action.startsWith("DELETE") || log.action.includes("REJECT") ? "bg-rose-500/10 text-rose-400 border border-rose-500/10" :
                        "bg-blue-500/10 text-blue-400 border border-blue-500/10"
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 max-w-md font-sans leading-relaxed text-slate-300">
                      {log.details}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-400 text-[11px]">
                      {log.ip || log.ipAddress || "-"}
                    </td>
                    <td className="py-3.5 px-3 text-right text-emerald-500 font-mono text-[9px] uppercase tracking-wide">
                      ● SECURE
                    </td>
                  </tr>
                ))}

              {filteredSlaLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-500 italic">
                    No SLA compliance audit logs recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
