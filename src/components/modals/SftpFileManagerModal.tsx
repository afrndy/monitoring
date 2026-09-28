import React from "react";
import { Server } from "../../types";
import { FolderOpen, ArrowUp, Folder, RefreshCw, FileCode, Pencil, Download, Save } from "lucide-react";
import { useLanguage } from "../../i18n";

export interface SftpFileManagerModalProps {
  isSftpOpen: boolean;
  setIsSftpOpen: (open: boolean) => void;
  sftpServer: Server | null;
  sshUsername: string;
  sftpPath: string;
  setSftpPath: (path: string) => void;
  sftpItems: any[];
  sftpLoading: boolean;
  loadSftpDir: (server: Server, path: string) => void;
  handleOpenSftpFileInEditor: (path: string) => void;
  handleDownloadSftpFile: (path: string, fileName: string) => void;
  isEditorOpen: boolean;
  setIsEditorOpen: (open: boolean) => void;
  editorFilePath: string;
  editorContent: string;
  setEditorContent: (content: string) => void;
  editorLoading: boolean;
  handleSaveEditorContent: () => void;
  currentLanguage?: string;
}

export const SftpFileManagerModal: React.FC<SftpFileManagerModalProps> = ({
  isSftpOpen,
  setIsSftpOpen,
  sftpServer,
  sshUsername,
  sftpPath,
  setSftpPath,
  sftpItems,
  sftpLoading,
  loadSftpDir,
  handleOpenSftpFileInEditor,
  handleDownloadSftpFile,
  isEditorOpen,
  setIsEditorOpen,
  editorFilePath,
  editorContent,
  setEditorContent,
  editorLoading,
  handleSaveEditorContent,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  return (
    <>
      {isSftpOpen && sftpServer && (
        <div id="sftp-file-manager-modal" className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/80 backdrop-blur-md">
          <div className="bg-[#0c0d12] w-full max-w-5xl h-[85vh] rounded-3xl border border-slate-300 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="px-6 py-4 bg-[#12131a] border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 rounded-2xl text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {isId ? "Manajer Berkas Jarak Jauh SFTP / FTP" : "SFTP / FTP Remote File Manager"}
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-mono font-bold">
                      {isId ? "Protokol SFTP (Port 22)" : "SFTP Protocol (Port 22)"}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Host: <span className="text-slate-800 dark:text-slate-200 font-bold">{sftpServer.name}</span> ({sftpServer.ip}) • User: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{sshUsername || "root"}</span>
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsSftpOpen(false)}
                className="text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer px-3 py-1.5 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {/* Path Navigation Bar */}
            <div className="px-6 py-3 bg-slate-100 dark:bg-[#161722] border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-2.5 shrink-0">
              <button
                onClick={() => {
                  if (sftpPath !== "/") {
                    const parent = sftpPath.substring(0, sftpPath.lastIndexOf("/")) || "/";
                    loadSftpDir(sftpServer, parent);
                  }
                }}
                disabled={sftpPath === "/"}
                className="px-3.5 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm active:scale-95"
                title={isId ? "Ke Direktori Induk (Up Level)" : "Up Level Directory"}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>{isId ? "Naik" : "Up"}</span>
              </button>

              <div className="flex-1 flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 rounded-xl px-3 py-1.5 shadow-sm focus-within:border-blue-500">
                <Folder className="w-4 h-4 text-amber-500 dark:text-amber-400 mr-2 shrink-0" />
                <input 
                  type="text" 
                  value={sftpPath}
                  onChange={(e) => setSftpPath(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      loadSftpDir(sftpServer, sftpPath);
                    }
                  }}
                  className="w-full bg-transparent text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 focus:outline-none placeholder:text-slate-400"
                  placeholder="/var/www/html"
                />
              </div>

              <button
                onClick={() => loadSftpDir(sftpServer, sftpPath)}
                disabled={sftpLoading}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-md shadow-blue-500/20 active:scale-95"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${sftpLoading ? "animate-spin" : ""}`} />
                <span>{isId ? "Segarkan" : "Refresh"}</span>
              </button>
            </div>

            {/* Remote File Table View */}
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-800">
              {sftpLoading ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-slate-400">
                  <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
                  <p className="text-xs font-mono">
                    {isId ? `Membaca isi direktori SFTP/FTP jarak jauh (${sftpPath})...` : `Reading remote SFTP/FTP directory contents (${sftpPath})...`}
                  </p>
                </div>
              ) : sftpItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-slate-500">
                  <FolderOpen className="w-10 h-10 text-slate-400 mb-2" />
                  <p className="text-xs font-mono">
                    {isId ? "Direktori kosong atau tidak ada berkas ditemukan." : "Directory is empty or no files were found."}
                  </p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase text-[10px]">
                      <th className="py-2.5 px-3">{isId ? "Nama Berkas / Folder" : "File / Folder Name"}</th>
                      <th className="py-2.5 px-3">{isId ? "Tipe" : "Type"}</th>
                      <th className="py-2.5 px-3 text-right">{isId ? "Ukuran" : "Size"}</th>
                      <th className="py-2.5 px-3">{isId ? "Hak Akses" : "Permissions"}</th>
                      <th className="py-2.5 px-3">{isId ? "Diubah" : "Modified"}</th>
                      <th className="py-2.5 px-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40">
                    {sftpItems.map((item, idx) => (
                      <tr 
                        key={idx}
                        className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                        onDoubleClick={() => {
                          if (item.isDirectory) {
                            loadSftpDir(sftpServer, item.path);
                          } else {
                            handleOpenSftpFileInEditor(item.path);
                          }
                        }}
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          {item.isDirectory ? (
                            <Folder className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                          ) : (
                            <FileCode className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
                          )}
                          <span className={item.isDirectory ? "text-amber-600 dark:text-amber-300 font-bold hover:underline" : "text-slate-800 dark:text-slate-200"}>
                            {item.name}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                          {item.isDirectory ? (isId ? "Direktori" : "Directory") : (isId ? "Berkas" : "File")}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                          {item.isDirectory ? "-" : item.size > 1024 * 1024 ? `${(item.size / (1024 * 1024)).toFixed(1)} MB` : item.size > 1024 ? `${(item.size / 1024).toFixed(1)} KB` : `${item.size} B`}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                          {item.permissions || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                          {item.date || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {item.isDirectory ? (
                              <button
                                onClick={() => loadSftpDir(sftpServer, item.path)}
                                className="px-2.5 py-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer shadow-sm"
                              >
                                {isId ? "Buka" : "Open"}
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => handleOpenSftpFileInEditor(item.path)}
                                  className="px-2.5 py-1 action-btn-edit rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-all shadow-sm"
                                  title={isId ? "Edit Berkas dengan Visual Code Editor" : "Edit File with Visual Code Editor"}
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => handleDownloadSftpFile(item.path, item.name)}
                                  className="px-2.5 py-1 action-btn-ssh rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-all shadow-sm"
                                  title={isId ? "Unduh Berkas ke Komputer Lokal" : "Download Remote File to Local Computer"}
                                >
                                  <Download className="w-3 h-3" />
                                  <span>{isId ? "Unduh" : "Download"}</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 bg-slate-100 dark:bg-[#111216] border-t border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
              <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                {isId ? "Total item: " : "Total items: "}
                <strong className="text-slate-900 dark:text-white font-bold">{sftpItems.length}</strong>
                {isId ? " (Folder & Berkas)" : " (Folders & Files)"}
              </span>
              <button
                onClick={() => setIsSftpOpen(false)}
                className="px-4 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-sm"
              >
                {isId ? "Tutup" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual File Editor Modal */}
      {isEditorOpen && (
        <div id="visual-file-editor-modal" className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
          <div className="bg-[#0b0c10] w-full max-w-4xl h-[80vh] rounded-3xl border border-slate-800 flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="px-6 py-4 bg-[#111216] border-b border-slate-800 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <FileCode className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    {isId ? "Editor Berkas Visual (Beta)" : "Visual File Editor (Beta)"}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-mono">{editorFilePath}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveEditorContent}
                  disabled={editorLoading}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-600/10"
                >
                  <Save className="w-3.5 h-3.5" />
                  {editorLoading ? (isId ? "Menyimpan..." : "Saving...") : (isId ? "Simpan Berkas" : "Save File")}
                </button>
                <button 
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
              </div>
            </div>

            {/* Editor Textarea body */}
            <div className="flex-1 p-1 bg-black/40 flex">
              <textarea
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
                placeholder={isId ? "# Tulis konfigurasi atau konten skrip di sini..." : "# Write configuration or script contents here..."}
                className="w-full h-full bg-transparent text-slate-300 font-mono text-xs p-5 focus:outline-none resize-none overflow-y-auto leading-relaxed"
                style={{ tabSize: 4 }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
