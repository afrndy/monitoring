import React from "react";
import { AppUser } from "../../types";
import { Pencil, Trash2 } from "lucide-react";

export interface UsersManagementTabProps {
  users: AppUser[];
  editingUser: AppUser | null;
  userFormName: string;
  setUserFormName: (val: string) => void;
  userFormUsername: string;
  setUserFormUsername: (val: string) => void;
  userFormEmail: string;
  setUserFormEmail: (val: string) => void;
  userFormRole: "super_admin" | "admin" | "user" | "guest";
  setUserFormRole: (val: "super_admin" | "admin" | "user" | "guest") => void;
  userFormJabatan: "staf" | "kasub";
  setUserFormJabatan: (val: "staf" | "kasub") => void;
  userFormPassword: string;
  setUserFormPassword: (val: string) => void;
  actionLoading: boolean;
  onAddOrEditUser: (e: React.FormEvent) => void;
  onStartEditUser: (user: AppUser) => void;
  onCancelEditUser: () => void;
  onDeleteUser: (id: string, name: string) => void;
}

export const UsersManagementTab: React.FC<UsersManagementTabProps> = ({
  users,
  editingUser,
  userFormName,
  setUserFormName,
  userFormUsername,
  setUserFormUsername,
  userFormEmail,
  setUserFormEmail,
  userFormRole,
  setUserFormRole,
  userFormJabatan,
  setUserFormJabatan,
  userFormPassword,
  setUserFormPassword,
  actionLoading,
  onAddOrEditUser,
  onStartEditUser,
  onCancelEditUser,
  onDeleteUser
}) => {
  return (
    <div id="tab-users-content" className="space-y-6">
      {/* User Form & User List bento grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Form Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4 h-fit">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <span>{editingUser ? "Edit User" : "Add New User"}</span>
          </h3>
          <p className="text-xs text-slate-400">
            {editingUser ? "Update registered user details and access permissions." : "Register a new user or administrator into the monitoring database."}
          </p>

          <form onSubmit={onAddOrEditUser} className="space-y-4 pt-2 font-sans">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={userFormName}
                onChange={(e) => setUserFormName(e.target.value)}
                placeholder="Enter full name"
                className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">Username</label>
              <input
                type="text"
                required
                value={userFormUsername}
                onChange={(e) => setUserFormUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={userFormEmail}
                onChange={(e) => setUserFormEmail(e.target.value)}
                placeholder="Enter email address"
                className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">Role</label>
                <select
                  value={userFormRole}
                  onChange={(e) => setUserFormRole(e.target.value as "super_admin" | "admin" | "user")}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer font-medium font-sans"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="admin">Admin</option>
                  <option value="user">User</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">Designation</label>
                <select
                  value={userFormJabatan}
                  onChange={(e) => setUserFormJabatan(e.target.value as "staf" | "kasub")}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer font-medium font-sans"
                >
                  <option value="staf">Staff</option>
                  <option value="kasub">Head of Sub-Division</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">Password</label>
              <input
                type="password"
                value={userFormPassword}
                onChange={(e) => setUserFormPassword(e.target.value)}
                placeholder="Enter user password"
                className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-blue-600/10 active:scale-95 disabled:opacity-50 font-sans"
              >
                {actionLoading ? "Processing..." : editingUser ? "Save Changes" : "Save User"}
              </button>
              {editingUser && (
                <button
                  type="button"
                  onClick={onCancelEditUser}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 py-2 px-3 rounded-xl text-xs border border-slate-700 transition-all cursor-pointer font-sans"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* List Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-4 lg:col-span-2">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Registered Users</span>
            </h3>
            <span className="font-mono text-slate-500 text-xs">Total: {users.length}</span>
          </div>

          <div className="overflow-x-auto font-sans">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-bold">
                  <th className="py-2.5 px-3">Full Name</th>
                  <th className="py-2.5 px-3">Username / Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Designation</th>
                  <th className="py-2.5 px-3">Date Created</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-900/15 transition-all">
                    <td className="py-3.5 px-3 font-semibold text-white whitespace-nowrap">
                      {u.name}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-mono text-[11px] text-slate-300">@{u.username}</div>
                      <div className="text-[10px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                        u.role === "super_admin" 
                          ? "bg-blue-500/20 text-blue-300 border border-blue-500/30" 
                          : u.role === "admin" 
                          ? "bg-blue-500/10 text-blue-400 border border-blue-500/10" 
                          : "bg-slate-500/10 text-slate-400 border border-slate-500/10"
                      }`}>
                        {u.role === "super_admin" ? "SUPER ADMIN" : u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                        u.jabatan === "kasub" ? "bg-amber-500/10 text-amber-400 border border-amber-500/10" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10"
                      }`}>
                        {u.jabatan === "kasub" ? "Kasub" : "Staff"}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-500 text-[10px] whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString("en-US", {
                        day: "numeric",
                        month: "short",
                        year: "numeric"
                      })}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onStartEditUser(u)}
                          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteUser(u.id, u.name)}
                          className="p-1.5 hover:bg-rose-500/10 rounded-lg text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-500 italic">
                      No registered users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
};
