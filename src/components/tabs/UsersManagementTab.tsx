import React from "react";
import { AppUser } from "../../types";
import { Pencil, Trash2, ShieldCheck, ShieldAlert, KeyRound, Lock, UserCheck, Users } from "lucide-react";
import { useLanguage } from "../../i18n";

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
  userFormTwoFactorEnforced?: boolean;
  setUserFormTwoFactorEnforced?: (val: boolean) => void;
  actionLoading: boolean;
  onAddOrEditUser: (e: React.FormEvent) => void;
  onStartEditUser: (user: AppUser) => void;
  onCancelEditUser: () => void;
  onDeleteUser: (id: string, name: string) => void;
  onReset2fa?: (userId: string, username: string) => void;
  isSuperAdmin?: boolean;
  currentLanguage?: "en" | "id";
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
  userFormTwoFactorEnforced = false,
  setUserFormTwoFactorEnforced,
  actionLoading,
  onAddOrEditUser,
  onStartEditUser,
  onCancelEditUser,
  onDeleteUser,
  onReset2fa,
  isSuperAdmin = true,
  currentLanguage,
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  return (
    <div id="tab-users-content" className="space-y-6 animate-fadeIn">
      {/* Bento Grid layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Form Card */}
        <div className="bg-white dark:bg-[#141416] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 h-fit transition-colors">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingUser ? (isId ? "Edit Pengguna" : "Edit User") : (isId ? "Tambah Pengguna Baru" : "Add New User")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {editingUser 
                  ? (isId ? "Perbarui informasi akun dan hak akses pengguna." : "Update registered user details and access permissions.") 
                  : (isId ? "Daftarkan akun pengguna baru ke dalam database monitoring." : "Register a new user or administrator into the monitoring database.")}
              </p>
            </div>
          </div>

          <form onSubmit={onAddOrEditUser} className="space-y-4 pt-2 font-sans">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
                {isId ? "Nama Lengkap" : "Full Name"}
              </label>
              <input
                type="text"
                required
                value={userFormName}
                onChange={(e) => setUserFormName(e.target.value)}
                placeholder={isId ? "Contoh: John Doe" : "e.g. John Doe"}
                className="w-full bg-slate-50 dark:bg-[#1a1a1e] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-indigo-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
                Username
              </label>
              <input
                type="text"
                required
                value={userFormUsername}
                onChange={(e) => setUserFormUsername(e.target.value)}
                placeholder={isId ? "Contoh: johndoe" : "e.g. johndoe"}
                className="w-full bg-slate-50 dark:bg-[#1a1a1e] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-indigo-500 font-medium font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
                {isId ? "Alamat Email" : "Email Address"}
              </label>
              <input
                type="email"
                required
                value={userFormEmail}
                onChange={(e) => setUserFormEmail(e.target.value)}
                placeholder="user@example.com"
                className="w-full bg-slate-50 dark:bg-[#1a1a1e] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-indigo-500 font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
                  Role
                </label>
                <select
                  value={userFormRole}
                  onChange={(e) => setUserFormRole(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-[#1a1a1e] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer font-medium"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="admin">Admin</option>
                  <option value="user">User</option>
                  <option value="guest">Guest</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
                  {isId ? "Jabatan" : "Designation"}
                </label>
                <select
                  value={userFormJabatan}
                  onChange={(e) => setUserFormJabatan(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-[#1a1a1e] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer font-medium"
                >
                  <option value="staf">{isId ? "Staf" : "Staff"}</option>
                  <option value="kasub">{isId ? "Kasub / Head" : "Head of Sub-Division"}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
                {editingUser ? (isId ? "Password Baru (Opsional)" : "New Password (Optional)") : "Password"}
              </label>
              <input
                type="password"
                value={userFormPassword}
                onChange={(e) => setUserFormPassword(e.target.value)}
                placeholder={editingUser ? (isId ? "Kosongkan jika tidak diubah" : "Leave blank to keep current") : (isId ? "Masukkan password" : "Enter password")}
                className="w-full bg-slate-50 dark:bg-[#1a1a1e] text-slate-900 dark:text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-indigo-500 font-medium"
              />
            </div>

            {/* 2FA Enforcement Checkbox for Super Admin */}
            {isSuperAdmin && setUserFormTwoFactorEnforced && (
              <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl border border-indigo-200/60 dark:border-indigo-800/40">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={userFormTwoFactorEnforced}
                    onChange={(e) => setUserFormTwoFactorEnforced(e.target.checked)}
                    className="mt-0.5 rounded text-indigo-600 focus:ring-0 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                      {isId ? "Wajibkan 2FA (Enforce 2FA)" : "Enforce 2FA for this user"}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {isId
                        ? "Pengguna wajib mengaktifkan 2FA Google Authenticator saat login pertama kali."
                        : "User will be required to set up Google Authenticator 2FA upon signing in."}
                    </p>
                  </div>
                </label>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-md shadow-indigo-600/20 active:scale-95 disabled:opacity-50"
              >
                {actionLoading 
                  ? (isId ? "Memproses..." : "Processing...") 
                  : editingUser 
                  ? (isId ? "Simpan Perubahan" : "Save Changes") 
                  : (isId ? "Simpan Pengguna" : "Save User")}
              </button>
              {editingUser && (
                <button
                  type="button"
                  onClick={onCancelEditUser}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 py-2.5 px-3 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 transition-all cursor-pointer"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* List Card */}
        <div className="bg-white dark:bg-[#141416] p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 lg:col-span-2 transition-colors">
          <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isId ? "Daftar Pengguna Terdaftar" : "Registered Users"}
              </h3>
            </div>
            <span className="font-mono text-slate-500 dark:text-slate-400 text-xs font-semibold">
              {isId ? `Total: ${users.length}` : `Total: ${users.length}`}
            </span>
          </div>

          <div className="overflow-x-auto font-sans">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">{isId ? "Nama Lengkap" : "Full Name"}</th>
                  <th className="py-2.5 px-3">{isId ? "Username / Email" : "Username / Email"}</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">2FA Status</th>
                  <th className="py-2.5 px-3">{isId ? "Tgl Dibuat" : "Created Date"}</th>
                  <th className="py-2.5 px-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-all">
                    <td className="py-3.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {u.name}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 font-semibold">@{u.username}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase font-mono border ${
                        u.role === "super_admin" 
                          ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30" 
                          : u.role === "admin" 
                          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" 
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                      }`}>
                        {u.role === "super_admin" ? "SUPER ADMIN" : u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {u.twoFactorEnabled ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <ShieldCheck className="w-3 h-3" />
                            Active
                          </span>
                        ) : u.twoFactorEnforced ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                            <ShieldAlert className="w-3 h-3" />
                            Enforced
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            Off
                          </span>
                        )}

                        {/* Reset 2FA Button (Super Admin only, when 2FA is active) */}
                        {isSuperAdmin && u.twoFactorEnabled && onReset2fa && (
                          <button
                            onClick={() => onReset2fa(u.id, u.username)}
                            className="px-2 py-0.5 rounded-md bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                            title={isId ? "Reset 2FA Pengguna" : "Reset User 2FA"}
                          >
                            <KeyRound className="w-3 h-3" />
                            Reset
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-500 dark:text-slate-400 text-[10px] whitespace-nowrap">
                      {new Date(u.createdAt).toLocaleDateString(isId ? "id-ID" : "en-US", {
                        day: "numeric",
                        month: "short",
                        year: "numeric"
                      })}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onStartEditUser(u)}
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                          title={isId ? "Edit Pengguna" : "Edit User"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteUser(u.id, u.name)}
                          className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                          title={isId ? "Hapus Pengguna" : "Delete User"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400 italic">
                      {isId ? "Tidak ada pengguna terdaftar." : "No registered users found."}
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
