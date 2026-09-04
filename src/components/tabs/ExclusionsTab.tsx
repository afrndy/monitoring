import React from "react";
import { Server } from "../../types";
import { ShieldCheck, Pencil, Trash2 } from "lucide-react";

export interface ExclusionsTabProps {
  servers: Server[];
  exclusions: any[];
  currentUser?: any;
  userRole: string;
  exServerId: string;
  setExServerId: (val: string) => void;
  exGroupName: string;
  setExGroupName: (val: string) => void;
  exMinutes: number;
  setExMinutes: (val: number) => void;
  exReason: string;
  setExReason: (val: string) => void;
  actionLoading: boolean;
  handleExclusionSubmit: (e: React.FormEvent) => void;
  handleExclusionDecide: (id: string, decision: "approved" | "rejected") => void;
  handleOpenEditExclusion: (ex: any) => void;
  handleDeleteExclusionClick: (id: string) => void;
}

export const ExclusionsTab: React.FC<ExclusionsTabProps> = ({
  servers,
  exclusions,
  currentUser,
  userRole,
  exServerId,
  setExServerId,
  setExGroupName,
  exMinutes,
  setExMinutes,
  exReason,
  setExReason,
  actionLoading,
  handleExclusionSubmit,
  handleExclusionDecide,
  handleOpenEditExclusion,
  handleDeleteExclusionClick
}) => {
  return (
    <div id="tab-exclusions-content" className="space-y-6">
      {/* Introduction Header */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-400" />
          Unified SLA Exclusion Management (Multi-Stage Approval)
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          When uncontrollable events (Force Majeure, ISP fiber cuts, planned upstream maintenance) occur, IT staff can submit SLA exclusion requests. A two-stage approval workflow ensures KPI availability adjustments only take effect when authorized by Sub-Division Head or IT Manager.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form / Action Panel based on selected role */}
        <div className="lg:col-span-4 space-y-6">
          {/* Render Form for Staff & Super Admin/Admin */}
          {(userRole === "staff" || currentUser?.role === "super_admin" || currentUser?.role === "admin") && (
            <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>SLA Exclusion Request Form</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Staff and Admins submit proposed downtime durations (in minutes) to be excluded for registered server nodes.</p>
              </div>

              <form onSubmit={handleExclusionSubmit} className="space-y-4 font-sans">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold block">Select Registered Server Node</label>
                  <select
                    value={exServerId}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      setExServerId(selectedId);
                      if (selectedId && selectedId !== "all") {
                        const srv = servers.find(s => s.id === selectedId);
                        if (srv) setExGroupName(srv.group);
                      } else if (selectedId === "all") {
                        setExGroupName("all");
                      } else {
                        setExGroupName("");
                      }
                    }}
                    className="w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                    required
                  >
                    <option value="">-- Select Registered Server Node --</option>
                    {(currentUser?.role === "super_admin" || currentUser?.role === "admin") && (
                      <option value="all">All Registered Server Nodes (Global Cluster)</option>
                    )}
                    {servers.filter(s => !s.isInactive).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.ip}) - [{s.group}]
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-500 leading-tight">
                    {exServerId === "all" 
                      ? "SLA exclusion will apply to ALL registered servers."
                      : "SLA exclusion will apply specifically to this selected server node."}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold block">Excluded Downtime Duration (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    value={exMinutes}
                    onChange={(e) => setExMinutes(parseInt(e.target.value) || 0)}
                    className="w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-mono"
                    placeholder="Enter duration in minutes (e.g. 60)"
                    required
                  />
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Enter total downtime duration (in minutes) proposed to be excluded from SLA calculations (e.g. 120 mins grid power outage).
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold block">Justification & Audit Trail Reason</label>
                  <textarea
                    rows={4}
                    value={exReason}
                    onChange={(e) => setExReason(e.target.value)}
                    className="w-full bg-[#1e1e21] text-slate-200 py-2.5 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 leading-relaxed resize-none"
                    placeholder="Provide detailed justification (e.g. Scheduled power outage by electricity provider for 120 minutes at 14:00)..."
                    required
                  ></textarea>
                </div>

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-xl font-bold text-xs cursor-pointer transition-all disabled:opacity-50"
                >
                  {actionLoading ? "Submitting..." : "Submit Exclusion Request (PENDING)"}
                </button>
              </form>
            </div>
          )}

          {/* Render Manager Panel for Manager & Super Admin/Admin */}
          {(userRole === "manager" || currentUser?.role === "super_admin" || currentUser?.role === "admin") && (
            <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4 font-sans">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                  <span>Manager & Super Admin Authorization Panel</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">SLA request validation authority with immutable audit protections.</p>
              </div>
              
              <div className="text-xs text-slate-400 space-y-3 leading-normal">
                <p>
                  As <strong>IT Manager / Super Admin</strong>, you have authority to:
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[11px]">
                  <li>Approve proposed SLA downtime exclusion minutes.</li>
                  <li>Reject requests, preserving unadjusted actual downtime for KPI SLA calculations.</li>
                </ul>
                <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-2xl text-[10px]">
                  Every authorization decision is permanently recorded in the immutable compliance audit log.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Pending Approvals list and History Table */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Pending Requests */}
          <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                  Pending SLA Exclusion Requests
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Active exclusion submissions awaiting managerial verification.</p>
              </div>
              <span className="bg-amber-500/10 text-amber-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20 font-mono">
                {exclusions.filter(ex => ex.status === "pending").length} Pending
              </span>
            </div>

            <div className="space-y-4">
              {exclusions.filter(ex => ex.status === "pending").map((ex) => {
                const isSpecificServer = Boolean(ex.serverId || (ex.serverName && !ex.serverName.startsWith("Grup") && ex.serverName !== "Semua Grup Server"));
                const targetDisplay = isSpecificServer 
                  ? `${ex.serverName} (Group: ${ex.groupName})`
                  : (ex.groupName === "all" ? "All Server Groups" : `Group: ${ex.groupName}`);
                const minutesDisplay = ex.excludedMinutes ? `${ex.excludedMinutes} Mins` : `${ex.requestedSla}%`;
                return (
                  <div key={ex.id} className="p-4 bg-slate-900/40 rounded-2xl border border-slate-800/80 space-y-3 font-sans">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-800/40">
                      <div>
                        <span className="text-xs font-bold text-white flex items-center gap-2">
                          {targetDisplay}
                        </span>
                      </div>
                      <div className="text-[11px] space-x-2">
                        <span className="text-slate-500 font-medium">Excluded Downtime:</span>
                        <span className="font-bold text-emerald-400 font-mono">{minutesDisplay}</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-400 bg-black/20 p-3 rounded-xl border border-slate-800/60 leading-relaxed font-sans">
                      <span className="font-semibold block text-[10px] uppercase text-slate-500 mb-1">Staff Justification:</span>
                      "{ex.reason}"
                    </div>

                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-1 text-[10px] text-slate-500">
                      <span>Submitted by: <strong className="text-slate-400">{ex.requestedBy || "Staff IT"}</strong> on {new Date(ex.createdAt).toLocaleString("en-US")}</span>
                      
                      {(currentUser?.jabatan === "kasub" || currentUser?.role === "super_admin") ? (
                        <div className="flex gap-2 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => handleExclusionDecide(ex.id, "rejected")}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg cursor-pointer transition-colors text-xs"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExclusionDecide(ex.id, "approved")}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg cursor-pointer transition-colors text-xs"
                          >
                            Approve
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-semibold text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                          Awaiting Sub-Division Head / IT Manager Approval
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {exclusions.filter(ex => ex.status === "pending").length === 0 && (
                <div className="text-center py-8 text-xs text-slate-500 italic">
                  No pending SLA exclusion requests.
                </div>
              )}
            </div>
          </div>

          {/* History exclusions */}
          <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-white">SLA Exclusion Authorization History</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Record of all finalized exclusion submissions (Approved or Rejected).</p>
              </div>
            </div>

            <div className="overflow-x-auto font-sans">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-bold">
                    <th className="py-2.5 px-3">Target Group / Node</th>
                    <th className="py-2.5 px-3 text-center">Excluded Mins</th>
                    <th className="py-2.5 px-3">Justification</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Authorized Date</th>
                    {currentUser?.role === "super_admin" && (
                      <th className="py-2.5 px-3 text-center">Super Admin Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {exclusions.filter(ex => ex.status !== "pending").map((ex) => {
                    const isSpecificServer = Boolean(ex.serverId || (ex.serverName && !ex.serverName.startsWith("Grup") && ex.serverName !== "Semua Grup Server"));
                    const targetDisplay = isSpecificServer 
                      ? `${ex.serverName} (Group: ${ex.groupName})`
                      : (ex.groupName === "all" ? "All Server Groups" : `Group: ${ex.groupName}`);
                    const minutesDisplay = ex.excludedMinutes ? `${ex.excludedMinutes} Mins` : `${ex.requestedSla}%`;
                    return (
                      <tr key={ex.id} className="hover:bg-slate-900/20 transition-all">
                        <td className="py-3 px-3 font-medium">
                          <span className="block text-slate-200">{targetDisplay}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-emerald-400 font-bold">
                          {minutesDisplay}
                        </td>
                        <td className="py-3 px-3 max-w-xs truncate" title={ex.reason}>{ex.reason}</td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            ex.status === "approved" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/15 text-rose-400 border border-rose-500/20"
                          }`}>
                            {ex.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-500 font-mono text-[10px]">
                          <div>{ex.decidedAt ? new Date(ex.decidedAt).toLocaleDateString("en-US") : "-"}</div>
                          <div className="text-[9px]">{ex.approvedBy || "Manager"}</div>
                        </td>
                        {currentUser?.role === "super_admin" && (
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditExclusion(ex)}
                                className="p-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded-lg transition-colors border border-blue-500/20 cursor-pointer"
                                title="Edit SLA Exclusion"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteExclusionClick(ex.id)}
                                className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors border border-rose-500/20 cursor-pointer"
                                title="Delete SLA Exclusion"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}

                  {exclusions.filter(ex => ex.status !== "pending").length === 0 && (
                    <tr>
                      <td colSpan={currentUser?.role === "super_admin" ? 6 : 5} className="text-center py-6 text-slate-500 italic">
                        No SLA exclusion authorization history found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
