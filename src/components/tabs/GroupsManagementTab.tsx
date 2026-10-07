import React, { useState, useRef, useEffect } from "react";
import { Server, ServerLocation } from "../../types";
import { 
  Server as ServerIcon, 
  Layers, 
  Search, 
  ChevronDown, 
  Check, 
  Pencil, 
  Trash2,
  MapPin,
  Cpu
} from "lucide-react";
import { useLanguage } from "../../i18n";
import { isServerInactive, isUpsServer, isNtiServer, matchServerSearch } from "../common/ServerHelpers";

export interface GroupsManagementTabProps {
  groups: any[];
  osList: any[];
  locations: ServerLocation[];
  servers: Server[];
  editingGroup: any | null;
  editingOs: any | null;
  editingLocation: ServerLocation | null;
  groupNameInput: string;
  setGroupNameInput: (val: string) => void;
  groupDescInput: string;
  setGroupDescInput: (val: string) => void;
  osNameInput: string;
  setOsNameInput: (val: string) => void;
  osDescInput: string;
  setOsDescInput: (val: string) => void;
  locationNameInput: string;
  setLocationNameInput: (val: string) => void;
  locationDescInput: string;
  setLocationDescInput: (val: string) => void;
  actionLoading: boolean;
  onAddOrEditGroup: (e: React.FormEvent) => void;
  onStartEditGroup: (g: any) => void;
  onCancelEditGroup: () => void;
  onDeleteGroup: (id: string, name: string) => void;
  onAddOrEditOS: (e: React.FormEvent) => void;
  onStartEditOS: (os: any) => void;
  onCancelEditOS: () => void;
  onDeleteOS: (id: string, name: string) => void;
  onAddOrEditLocation: (e: React.FormEvent) => void;
  onStartEditLocation: (loc: ServerLocation) => void;
  onCancelEditLocation: () => void;
  onDeleteLocation: (id: string, name: string) => void;
  onRemoveServerFromGroup: (srv: Server) => void;
  currentLanguage?: string;
}

export const GroupsManagementTab: React.FC<GroupsManagementTabProps> = ({
  groups,
  osList,
  locations,
  servers,
  editingGroup,
  editingOs,
  editingLocation,
  groupNameInput,
  setGroupNameInput,
  groupDescInput,
  setGroupDescInput,
  osNameInput,
  setOsNameInput,
  osDescInput,
  setOsDescInput,
  locationNameInput,
  setLocationNameInput,
  locationDescInput,
  setLocationDescInput,
  actionLoading,
  onAddOrEditGroup,
  onStartEditGroup,
  onCancelEditGroup,
  onDeleteGroup,
  onAddOrEditOS,
  onStartEditOS,
  onCancelEditOS,
  onDeleteOS,
  onAddOrEditLocation,
  onStartEditLocation,
  onCancelEditLocation,
  onDeleteLocation,
  onRemoveServerFromGroup,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";
  const [selectedGroupManagementFilter, setSelectedGroupManagementFilter] = useState<string>("all");
  const [groupManagementSearchQuery, setGroupManagementSearchQuery] = useState<string>("");
  const [isGroupManagementDropdownOpen, setIsGroupManagementDropdownOpen] = useState<boolean>(false);
  const groupManagementDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        groupManagementDropdownRef.current &&
        !groupManagementDropdownRef.current.contains(event.target as Node)
      ) {
        setIsGroupManagementDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div id="tab-groups-content" className="space-y-6">
      {/* 1. CLUSTER GROUP BENTO GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Group Form Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col justify-between h-[390px]">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-400" />
              <span>{editingGroup ? (isId ? "Ubah Grup Kluster" : "Edit Cluster Group") : (isId ? "Tambah Grup Kluster Baru" : "Add New Cluster Group")}</span>
            </h3>
            <p className="text-xs text-slate-400">
              {editingGroup 
                ? (isId ? "Perbarui nama atau deskripsi grup kluster server." : "Modify name or description of the server cluster group.") 
                : (isId ? "Buat kategori grup baru untuk pengelompokan server terstruktur." : "Create a new group category for structured server organization.")}
            </p>
          </div>

          <form onSubmit={onAddOrEditGroup} className="space-y-4 pt-2 font-sans flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5 font-sans">{isId ? "Nama Grup" : "Group Name"}</label>
                <input
                  type="text"
                  required
                  value={groupNameInput}
                  onChange={(e) => setGroupNameInput(e.target.value)}
                  placeholder={isId ? "Masukkan nama grup kluster" : "Enter cluster group name"}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5 font-sans">{isId ? "Deskripsi Singkat" : "Short Description"}</label>
                <textarea
                  value={groupDescInput}
                  onChange={(e) => setGroupDescInput(e.target.value)}
                  placeholder={isId ? "Masukkan deskripsi grup" : "Enter group description"}
                  rows={3}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans resize-none"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-blue-600/10 active:scale-95 disabled:opacity-50 font-sans"
              >
                {actionLoading ? (isId ? "Memproses..." : "Processing...") : editingGroup ? (isId ? "Simpan Perubahan" : "Save Changes") : (isId ? "Simpan Grup" : "Save Group")}
              </button>
              {editingGroup && (
                <button
                  type="button"
                  onClick={onCancelEditGroup}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs border border-slate-700 transition-all cursor-pointer font-sans"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Group List Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col h-[390px] lg:col-span-2">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800 shrink-0 mb-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>{isId ? "Daftar Grup Kluster Terdaftar" : "Registered Cluster Groups"}</span>
            </h3>
            <span className="font-mono text-slate-500 text-xs">{isId ? "Total:" : "Total:"} {groups.length}</span>
          </div>

          <div className="overflow-y-auto font-sans flex-1 pr-1 border border-slate-800/40 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[#1e1e21] text-slate-300 font-bold border-b border-slate-800 z-10">
                <tr>
                  <th className="py-2.5 px-3">{isId ? "Nama Grup" : "Group Name"}</th>
                  <th className="py-2.5 px-3">{isId ? "Deskripsi" : "Description"}</th>
                  <th className="py-2.5 px-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {groups.filter(g => g.name !== "Unassigned" && g.name !== "Tidak Ada Group").map((g) => (
                  <tr key={g.id} className="hover:bg-slate-900/40 transition-all">
                    <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
                      {g.name}
                    </td>
                    <td className="py-3 px-3 text-slate-400 max-w-xs truncate">
                      {g.description || "-"}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onStartEditGroup(g)}
                          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                          title={isId ? "Ubah" : "Edit"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteGroup(g.id, g.name)}
                          className="p-1.5 hover:bg-rose-500/10 rounded-lg text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                          title={isId ? "Hapus" : "Delete"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {groups.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center py-8 text-slate-500 italic">
                      {isId ? "Belum ada grup kluster yang didaftarkan." : "No cluster groups registered."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 2. LOCATION / DATA CENTER BENTO GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Location Form Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col justify-between h-[390px]">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-cyan-400" />
              <span>{editingLocation ? (isId ? "Ubah Lokasi" : "Edit Location") : (isId ? "Tambah Lokasi Baru" : "Add New Location")}</span>
            </h3>
            <p className="text-xs text-slate-400">
              {editingLocation 
                ? (isId ? "Perbarui nama atau deskripsi lokasi data center." : "Modify name or description of the data center location.") 
                : (isId ? "Daftarkan lokasi rak, lantai, atau fasilitas data center." : "Register rack, floor, or data center facility locations.")}
            </p>
          </div>

          <form onSubmit={onAddOrEditLocation} className="space-y-4 pt-2 font-sans flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5 font-sans">{isId ? "Nama Lokasi / Data Center" : "Location Name"}</label>
                <input
                  type="text"
                  required
                  value={locationNameInput}
                  onChange={(e) => setLocationNameInput(e.target.value)}
                  placeholder={isId ? "Contoh: DC Utama, Site DRC, Rack 01" : "e.g. Main DC, DRC Site, Rack 01"}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-cyan-500 font-medium font-sans"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5 font-sans">{isId ? "Deskripsi Singkat" : "Short Description"}</label>
                <textarea
                  value={locationDescInput}
                  onChange={(e) => setLocationDescInput(e.target.value)}
                  placeholder={isId ? "Masukkan deskripsi lokasi / alamat" : "Enter location description / address"}
                  rows={3}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-cyan-500 font-medium font-sans resize-none"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-cyan-600/10 active:scale-95 disabled:opacity-50 font-sans"
              >
                {actionLoading ? (isId ? "Memproses..." : "Processing...") : editingLocation ? (isId ? "Simpan Perubahan" : "Save Changes") : (isId ? "Simpan Lokasi" : "Save Location")}
              </button>
              {editingLocation && (
                <button
                  type="button"
                  onClick={onCancelEditLocation}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs border border-slate-700 transition-all cursor-pointer font-sans"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Location List Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col h-[390px] lg:col-span-2">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800 shrink-0 mb-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>{isId ? "Daftar Lokasi Terdaftar" : "Registered Locations"}</span>
            </h3>
            <span className="font-mono text-slate-500 text-xs">{isId ? "Total:" : "Total:"} {locations.length}</span>
          </div>

          <div className="overflow-y-auto font-sans flex-1 pr-1 border border-slate-800/40 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[#1e1e21] text-slate-300 font-bold border-b border-slate-800 z-10">
                <tr>
                  <th className="py-2.5 px-3">{isId ? "Nama Lokasi" : "Location Name"}</th>
                  <th className="py-2.5 px-3">{isId ? "Deskripsi" : "Description"}</th>
                  <th className="py-2.5 px-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {locations.map((loc) => (
                  <tr key={loc.id} className="hover:bg-slate-900/40 transition-all">
                    <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{loc.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-400 max-w-xs truncate">
                      {loc.description || "-"}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onStartEditLocation(loc)}
                          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                          title={isId ? "Ubah" : "Edit"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteLocation(loc.id, loc.name)}
                          className="p-1.5 hover:bg-rose-500/10 rounded-lg text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                          title={isId ? "Hapus" : "Delete"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {locations.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center py-8 text-slate-500 italic">
                      {isId ? "Belum ada lokasi yang didaftarkan." : "No locations registered."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Operating System Form & OS List bento grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* OS Form Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col justify-between h-[390px]">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span>{editingOs ? (isId ? "Ubah Sistem Operasi" : "Edit Operating System") : (isId ? "Tambah Sistem Operasi Baru" : "Add New Operating System")}</span>
            </h3>
            <p className="text-xs text-slate-400 font-sans">
              {editingOs 
                ? (isId ? "Perbarui nama atau deskripsi spesifikasi OS terdaftar." : "Modify registered operating system name or description.") 
                : (isId ? "Daftarkan spesifikasi OS baru untuk inventaris server yang akurat." : "Register a new OS specification for accurate server inventory records.")}
            </p>
          </div>

          <form onSubmit={onAddOrEditOS} className="space-y-4 pt-2 font-sans flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5 font-sans">{isId ? "Nama OS / Versi" : "OS Name / Version"}</label>
                <input
                  type="text"
                  required
                  value={osNameInput}
                  onChange={(e) => setOsNameInput(e.target.value)}
                  placeholder={isId ? "Masukkan nama OS / versi" : "Enter OS name / version"}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5 font-sans">{isId ? "Deskripsi Singkat" : "Short Description"}</label>
                <textarea
                  value={osDescInput}
                  onChange={(e) => setOsDescInput(e.target.value)}
                  placeholder={isId ? "Masukkan deskripsi OS" : "Enter OS description"}
                  rows={3}
                  className="w-full bg-[#1e1e21] text-slate-200 py-2 px-3 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium font-sans resize-none font-sans"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={actionLoading}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-emerald-600/10 active:scale-95 disabled:opacity-50 font-sans"
              >
                {actionLoading ? (isId ? "Memproses..." : "Processing...") : editingOs ? (isId ? "Simpan Perubahan" : "Save Changes") : (isId ? "Simpan OS" : "Save OS")}
              </button>
              {editingOs && (
                <button
                  type="button"
                  onClick={onCancelEditOS}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 px-3 rounded-xl text-xs border border-slate-700 transition-all cursor-pointer font-sans"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* OS List Card */}
        <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 flex flex-col h-[390px] lg:col-span-2">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800 shrink-0 mb-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>{isId ? "Daftar Sistem Operasi Terdaftar" : "Registered Operating Systems"}</span>
            </h3>
            <span className="font-mono text-slate-500 text-xs">{isId ? "Total:" : "Total:"} {osList.length}</span>
          </div>

          <div className="overflow-y-auto font-sans flex-1 pr-1 border border-slate-800/40 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[#1e1e21] text-slate-300 font-bold border-b border-slate-800 z-10">
                <tr>
                  <th className="py-2.5 px-3">{isId ? "Nama OS / Versi" : "OS Name / Version"}</th>
                  <th className="py-2.5 px-3">{isId ? "Deskripsi" : "Description"}</th>
                  <th className="py-2.5 px-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {osList.map((os) => (
                  <tr key={os.id} className="hover:bg-slate-900/40 transition-all">
                    <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
                      {os.name}
                    </td>
                    <td className="py-3 px-3 text-slate-400 max-w-xs truncate">
                      {os.description || "-"}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onStartEditOS(os)}
                          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                          title={isId ? "Ubah" : "Edit"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteOS(os.id, os.name)}
                          className="p-1.5 hover:bg-rose-500/10 rounded-lg text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                          title={isId ? "Hapus" : "Delete"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {osList.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center py-8 text-slate-500 italic">
                      {isId ? "Belum ada sistem operasi yang didaftarkan." : "No operating systems registered."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-800/80 my-8"></div>

      {/* Node List per Group Section */}
      <div className="bg-[#141416] p-6 rounded-3xl border border-slate-800 space-y-5">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ServerIcon className="w-5 h-5 text-blue-400" />
              <span>{isId ? "Daftar Server & Node per Grup Kluster" : "Nodes & Servers by Cluster Group"}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isId ? "Kelola keanggotaan kluster server dan filter node berdasarkan grup." : "Manage server cluster memberships. Filter nodes by cluster group."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
            {/* Search Bar */}
            <div className="relative flex-1 sm:flex-none sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={groupManagementSearchQuery}
                onChange={(e) => setGroupManagementSearchQuery(e.target.value)}
                placeholder={isId ? "Cari server / IP..." : "Search server / IP..."}
                className="w-full bg-[#18181b] text-slate-200 pl-9 pr-7 py-1.5 rounded-xl text-xs border border-slate-800 focus:outline-none focus:border-blue-500 font-medium placeholder:text-slate-500 font-sans"
              />
              {groupManagementSearchQuery && (
                <button
                  onClick={() => setGroupManagementSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Unassigned Quick Filter Button */}
            <button
              type="button"
              onClick={() => {
                if (selectedGroupManagementFilter === "Unassigned") {
                  setSelectedGroupManagementFilter("all");
                } else {
                  setSelectedGroupManagementFilter("Unassigned");
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border shrink-0 ${
                selectedGroupManagementFilter === "Unassigned"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-lg shadow-amber-500/10"
                  : "bg-[#18181b] hover:bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-800"
              }`}
              title={isId ? "Filter server tanpa grup (Unassigned)" : "Filter servers without group (Unassigned)"}
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>{isId ? "Tanpa Grup" : "Unassigned"}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                selectedGroupManagementFilter === "Unassigned"
                  ? "bg-amber-400 text-slate-950 font-black"
                  : "bg-slate-800 text-amber-400 border border-amber-500/20"
              }`}>
                {servers.filter(s => !isServerInactive(s) && (!s.group || s.group === "Unassigned" || s.group === "Tidak Ada Group") && !isUpsServer(s) && !isNtiServer(s)).length}
              </span>
            </button>

            {/* Group Custom Dropdown Selector */}
            <div className="relative shrink-0" ref={groupManagementDropdownRef}>
              <button
                type="button"
                onClick={() => setIsGroupManagementDropdownOpen(prev => !prev)}
                className="flex items-center gap-2 bg-[#18181b] hover:bg-slate-800/90 text-slate-200 px-3.5 py-1.5 rounded-xl border border-slate-800 text-xs font-bold font-sans transition-all cursor-pointer select-none"
              >
                <Layers className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-slate-400 uppercase tracking-wider hidden sm:inline">{isId ? "Grup:" : "Group:"}</span>
                <span className="font-semibold text-white max-w-[180px] truncate">
                  {selectedGroupManagementFilter === "all"
                    ? (isId 
                        ? `Semua Grup Kluster (${servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length} Node)`
                        : `All Cluster Groups (${servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length} Nodes)`)
                    : selectedGroupManagementFilter === "Unassigned"
                    ? (isId
                        ? `Tanpa Grup (${servers.filter(s => !isServerInactive(s) && (!s.group || s.group === "Unassigned" || s.group === "Tidak Ada Group") && !isUpsServer(s) && !isNtiServer(s)).length} Node)`
                        : `Unassigned (${servers.filter(s => !isServerInactive(s) && (!s.group || s.group === "Unassigned" || s.group === "Tidak Ada Group") && !isUpsServer(s) && !isNtiServer(s)).length} Nodes)`)
                    : `${selectedGroupManagementFilter} (${servers.filter(s => !isServerInactive(s) && s.group === selectedGroupManagementFilter && !isUpsServer(s) && !isNtiServer(s)).length} ${isId ? "Node" : "Nodes"})`}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isGroupManagementDropdownOpen ? "rotate-180 text-blue-400" : ""}`} />
              </button>

              {isGroupManagementDropdownOpen && (
                <div className="absolute z-50 right-0 mt-1 w-64 bg-[#18181b] border border-slate-700/90 rounded-2xl shadow-2xl max-h-60 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5 select-none">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGroupManagementFilter("all");
                      setIsGroupManagementDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                      selectedGroupManagementFilter === "all"
                        ? "bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30"
                        : "text-slate-300 hover:bg-slate-800/90 hover:text-white"
                    }`}
                  >
                    <span className="truncate">{isId ? "Semua Grup Kluster" : "All Cluster Groups"} ({servers.filter(s => !isServerInactive(s) && !isUpsServer(s) && !isNtiServer(s)).length} {isId ? "Node" : "Nodes"})</span>
                    {selectedGroupManagementFilter === "all" && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 ml-2" />}
                  </button>

                  {groups
                    .filter(g => g.name !== "Unassigned" && g.name !== "Tidak Ada Group")
                    .map((g) => {
                      const count = servers.filter(s => !isServerInactive(s) && s.group === g.name && !isUpsServer(s) && !isNtiServer(s)).length;
                      const isSelected = selectedGroupManagementFilter === g.name;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setSelectedGroupManagementFilter(g.name);
                            setIsGroupManagementDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30"
                              : "text-slate-300 hover:bg-slate-800/90 hover:text-white"
                          }`}
                        >
                          <span className="truncate">{g.name} ({count} {isId ? "Node" : "Nodes"})</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 ml-2" />}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono shrink-0">
              {isId ? "Menampilkan:" : "Displaying:"} {
                servers.filter(s => {
                  if (isServerInactive(s) || isUpsServer(s) || isNtiServer(s)) return false;
                  if (selectedGroupManagementFilter !== "all") {
                    if (selectedGroupManagementFilter === "Unassigned") {
                      if (s.group && s.group !== "Unassigned" && s.group !== "Tidak Ada Group") return false;
                    } else {
                      if (s.group !== selectedGroupManagementFilter) return false;
                    }
                  }
                  if (groupManagementSearchQuery.trim()) return matchServerSearch(s, groupManagementSearchQuery);
                  return true;
                }).length
              } {isId ? "Node" : "Nodes"}
            </span>
          </div>
        </div>

        {/* Single Unified Scrollable Table Container */}
        <div className="overflow-y-auto max-h-[550px] rounded-2xl border border-slate-800/80 bg-slate-950/40 custom-scrollbar pr-1">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#18181b] text-slate-400 font-semibold text-[11px] uppercase tracking-wider border-b border-slate-800 select-none">
              <tr>
                <th className="py-3 px-4">{isId ? "Nama Server Node" : "Server Node Name"}</th>
                <th className="py-3 px-4">{isId ? "Alamat IP" : "IP Address"}</th>
                <th className="py-3 px-4">{isId ? "Grup Kluster" : "Cluster Group"}</th>
                <th className="py-3 px-4 text-center">{isId ? "Tipe Monitoring" : "Monitoring Type"}</th>
                <th className="py-3 px-4 text-center">{isId ? "Status Node" : "Node Status"}</th>
                <th className="py-3 px-4 text-center">{isId ? "SLA Real-time" : "Real-time SLA"}</th>
                <th className="py-3 px-4 text-center">{isId ? "Aksi" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300 font-medium">
              {servers
                .filter(s => {
                  if (isServerInactive(s) || isUpsServer(s) || isNtiServer(s)) return false;
                  if (selectedGroupManagementFilter !== "all") {
                    if (selectedGroupManagementFilter === "Unassigned") {
                      if (s.group && s.group !== "Unassigned" && s.group !== "Tidak Ada Group") return false;
                    } else {
                      if (s.group !== selectedGroupManagementFilter) return false;
                    }
                  }
                  if (groupManagementSearchQuery.trim()) return matchServerSearch(s, groupManagementSearchQuery);
                  return true;
                })
                .map((srv) => (
                  <tr key={srv.id} className="hover:bg-slate-900/50 transition-all">
                    <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                      {srv.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">{srv.ip}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-[11px] bg-slate-900 text-blue-300 px-2.5 py-0.5 rounded-lg border border-slate-800 font-semibold">
                        {srv.group || (isId ? "Tanpa Grup" : "Unassigned")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center uppercase font-mono text-[10px] text-slate-400 whitespace-nowrap">
                      {srv.monitoringType || "ping"}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        srv.status === "online" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20" :
                        srv.status === "warning" ? "bg-amber-500/15 text-amber-400 border border-amber-500/20" :
                        "bg-rose-500/15 text-rose-400 border border-rose-500/20"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          srv.status === "online" ? "bg-emerald-400" :
                          srv.status === "warning" ? "bg-amber-400 animate-pulse" : "bg-rose-400 animate-pulse"
                        }`}></span>
                        {srv.status === "online" ? (isId ? "ONLINE" : "ONLINE") : srv.status === "warning" ? (isId ? "WARNING" : "WARNING") : (isId ? "DOWN" : "DOWN")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-blue-400 whitespace-nowrap">
                      {srv.sla !== undefined ? `${srv.sla}%` : "100%"}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        {(!srv.group || srv.group === "Unassigned" || srv.group === "Tidak Ada Group") ? (
                          <span className="text-[10px] text-slate-500 font-semibold italic bg-slate-900/60 px-2.5 py-1 rounded-lg border border-slate-800/60 select-none">
                            {isId ? "Tanpa Grup" : "No Group"}
                          </span>
                        ) : (
                          <button
                            onClick={() => onRemoveServerFromGroup(srv)}
                            className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 rounded-lg text-[10px] font-semibold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                            title={isId ? `Keluarkan ${srv.name} dari grup ${srv.group}` : `Remove ${srv.name} from group ${srv.group}`}
                          >
                            <span>{isId ? "Keluarkan dari Grup" : "Remove from Group"}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

              {servers.filter(s => {
                if (isServerInactive(s) || isUpsServer(s) || isNtiServer(s)) return false;
                if (selectedGroupManagementFilter !== "all") {
                  if (selectedGroupManagementFilter === "Unassigned") {
                    if (s.group && s.group !== "Unassigned" && s.group !== "Tidak Ada Group") return false;
                  } else {
                    if (s.group !== selectedGroupManagementFilter) return false;
                  }
                }
                if (groupManagementSearchQuery.trim()) return matchServerSearch(s, groupManagementSearchQuery);
                return true;
              }).length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-500 italic font-sans">
                    {selectedGroupManagementFilter !== "all" 
                      ? (isId 
                          ? `Tidak ada node server yang terkait dengan grup "${selectedGroupManagementFilter}".`
                          : `No server nodes associated with group "${selectedGroupManagementFilter}".`)
                      : (isId ? "Tidak ada node server yang ditemukan." : "No server nodes found.")}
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
