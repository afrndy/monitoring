import React, { useState, useEffect, useRef, useCallback } from "react";
import Guacamole from "guacamole-common-js";
import { Server } from "../../types";
import { 
  Signal, 
  X, 
  AlertTriangle, 
  RefreshCw, 
  FileText, 
  ArrowRight,
  Download,
  Key,
  ExternalLink,
  Maximize2,
  Minimize2,
  Maximize,
  Monitor
} from "lucide-react";

export interface GuacamoleRdpViewportProps {
  server: Server;
  username?: string;
  password?: string;
  domain?: string;
  onClose: () => void;
  onDownloadRdp: (server: Server) => void;
  onEditCredentials: () => void;
}

export const GuacamoleRdpViewport: React.FC<GuacamoleRdpViewportProps> = ({ 
  server, 
  username = "Administrator", 
  password = "", 
  domain = "", 
  onClose, 
  onDownloadRdp, 
  onEditCredentials 
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clientRef = useRef<any>(null);
  const tunnelRef = useRef<any>(null);
  const keyboardRef = useRef<any>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const pingTimerRef = useRef<any>(null);

  const cleanIp = server.ip.split(":")[0];

  const [statusText, setStatusText] = useState<string>(`Menghubungkan ke Guacamole RDP Gateway (${cleanIp}:3389)...`);
  const [authFailed, setAuthFailed] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [resolution, setResolution] = useState({ width: 1920, height: 1080 });
  const [latencyMs] = useState<number>(2);
  const [scaleMode, setScaleMode] = useState<"fill" | "fit" | "native">("fill");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [typedText, setTypedText] = useState<string>("");
  const [isTextInputOpen, setIsTextInputOpen] = useState<boolean>(false);

  const handleLaunchNativeRdp = () => {
    window.location.href = `rdp://${cleanIp}:3389`;
  };

  const handleSendTypedText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText || !clientRef.current) return;
    for (let i = 0; i < typedText.length; i++) {
      const code = typedText.charCodeAt(i);
      const keysym = code >= 0x20 && code <= 0x7e ? code : code;
      try {
        clientRef.current.sendKeyEvent(1, keysym);
        clientRef.current.sendKeyEvent(0, keysym);
      } catch (_) {}
    }
    setTypedText("");
    setIsTextInputOpen(false);
  };

  const connectGuacamoleRdp = useCallback(async () => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";
    setAuthFailed(false);
    setErrorMessage("");
    setStatusText(`Menghubungkan ke Guacamole RDP Gateway (${cleanIp}:3389)...`);

    try {
      const cleanUser = String(username || "Administrator").replace(/^[.\\/]+/, "").trim();
      const rawPassword = password || "";
      const cleanDomain = String(domain || "").trim();

      const cw = container.clientWidth || window.innerWidth;
      const ch = container.clientHeight || (window.innerHeight - 45);
      const screenWidth = Math.max(cw, 1280);
      const screenHeight = Math.max(ch, 720);

      const res = await fetch("/api/v1/rdp-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId: server.id,
          hostname: cleanIp,
          ip: cleanIp,
          port: 3389,
          username: cleanUser,
          password: rawPassword,
          domain: cleanDomain,
          width: screenWidth,
          height: screenHeight,
          dpi: 96
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Gagal membuat token autentikasi RDP dari server.");
      }

      const data = await res.json();
      const token = data.token;

      if (!token) {
        throw new Error("Token autentikasi RDP tidak valid.");
      }

      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const tunnelUrl = `${wsProtocol}//${window.location.host}/guacamole`;

      console.log("[RDP FRONTEND] Connecting to Tunnel URL:", tunnelUrl);
      const tunnel = new Guacamole.WebSocketTunnel(tunnelUrl);
      tunnelRef.current = tunnel;

      const client = new Guacamole.Client(tunnel);
      clientRef.current = client;

      const display = client.getDisplay();
      display.showCursor(true);

      const displayElement = display.getElement();
      displayElement.style.width = "100%";
      displayElement.style.height = "100%";
      displayElement.style.display = "flex";
      displayElement.style.alignItems = "center";
      displayElement.style.justifyContent = "center";
      displayElement.style.overflow = "hidden";
      displayElement.style.cursor = "none";
      container.appendChild(displayElement);

      display.onresize = (w: number, h: number) => {
        if (w > 0 && h > 0) {
          setResolution({ width: Math.round(w), height: Math.round(h) });
          scaleDisplay();
        }
      };

      const mouse = new Guacamole.Mouse(displayElement);
      if (typeof (mouse as any).setCursor === "function") {
        (mouse as any).setCursor = () => {};
      }

      mouse.onmousedown = mouse.onmouseup = mouse.onmousemove = (mouseState: any) => {
        client.sendMouseState(mouseState);
      };

      const keyboard = new Guacamole.Keyboard(window);
      keyboardRef.current = keyboard;
      keyboard.onkeydown = (keysym: number) => {
        if (clientRef.current) {
          clientRef.current.sendKeyEvent(1, keysym);
        }
        return false;
      };
      keyboard.onkeyup = (keysym: number) => {
        if (clientRef.current) {
          clientRef.current.sendKeyEvent(0, keysym);
        }
        return false;
      };

      tunnel.onerror = (error: any) => {
        console.error("[GUAC TUNNEL ERROR]", error);
        setAuthFailed(true);
        const code = typeof error === "object" ? error?.code : null;
        if (code === 512 || code === 0x0200) {
          setErrorMessage("Autentikasi RDP Gagal: Username atau password ditolak oleh Windows Server target. Klik 'Ubah Kredensial' untuk memasukkan ulang.");
        } else if (code === 514 || code === 0x0202) {
          setErrorMessage(`Connection Timeout (Code 514): Windows Server (${cleanIp}:3389) tidak merespons. Pastikan Remote Desktop aktif di server dan port 3389 tidak terhalang Windows Firewall.`);
        } else if (code === 519 || code === 0x0207) {
          setErrorMessage(`Target Server ${cleanIp}:3389 tidak dapat dijangkau (Upstream Unavailable). Pastikan jaringan terhubung atau gunakan tombol Download .RDP di bawah.`);
        } else {
          setErrorMessage(`WebSocket Tunnel Guacamole: Koneksi gateway web RDP tidak merespons (${typeof error === "object" ? (error?.message || JSON.stringify(error)) : (error || "Tunnel Error")}). Anda dapat menggunakan opsi Download .RDP untuk meremote langsung via aplikasi Windows Remote Desktop (mstsc.exe).`);
        }
        setStatusText("Guacamole RDP Tunnel Error.");
      };

      client.onerror = (error: any) => {
        console.error("[GUAC CLIENT ERROR]", error);
        setAuthFailed(true);
        const code = error?.code;
        if (code === 512 || code === 0x0200) {
          setErrorMessage("Autentikasi RDP Gagal: Kredensial ditolak oleh Windows Server target.");
        } else if (code === 514 || code === 0x0202) {
          setErrorMessage(`Connection Timeout: Windows Server (${cleanIp}:3389) tidak merespons RDP handshake.`);
        } else if (code === 519 || code === 0x0207) {
          setErrorMessage(`Target Server ${cleanIp}:3389 tidak dapat dijangkau.`);
        } else {
          setErrorMessage(`Koneksi RDP Web ditolak: ${error?.message || ("Connection refused by target " + cleanIp)} (Kode: ${code || "Unknown"}). Silakan gunakan opsi buka via mstsc.exe bawaan Windows.`);
        }
        setStatusText("RDP Connection Failed.");
      };

      if (pingTimerRef.current) clearInterval(pingTimerRef.current);
      pingTimerRef.current = setInterval(() => {
        if (tunnelRef.current) {
          try {
            tunnelRef.current.sendMessage("nop");
          } catch (_) {}
        }
      }, 3000);

      client.onstatechange = (state: number) => {
        if (state === 3) {
          setAuthFailed(false);
          setStatusText(`RDP Live Session Connected: ${server.name} (${cleanIp}:3389)`);
          document.body.style.cursor = "none";
          setTimeout(() => {
            if (hiddenInputRef.current) {
              hiddenInputRef.current.focus();
            }
          }, 300);
          setTimeout(() => {
            setStatusText("");
          }, 3500);
        } else if (state === 5) {
          setStatusText("Guacamole RDP Session Disconnected.");
          document.body.style.cursor = "";
        }
      };

      client.connect(`token=${encodeURIComponent(token)}`);
    } catch (err: any) {
      setAuthFailed(true);
      setErrorMessage(`Gagal terhubung ke Target RDP (${cleanIp}): ${err.message}`);
    }
  }, [server, cleanIp, username, password, domain]);

  useEffect(() => {
    connectGuacamoleRdp();
    return () => {
      document.body.style.cursor = "";
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      if (keyboardRef.current) {
        try {
          keyboardRef.current.onkeydown = null;
          keyboardRef.current.onkeyup = null;
          if (typeof keyboardRef.current.reset === "function") {
            keyboardRef.current.reset();
          }
        } catch (_) {}
      }
      if (clientRef.current) {
        try { clientRef.current.disconnect(); } catch (_) {}
      }
      if (tunnelRef.current) {
        try { tunnelRef.current.disconnect(); } catch (_) {}
      }
    };
  }, [connectGuacamoleRdp]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const scaleDisplay = useCallback(() => {
    const container = containerRef.current;
    if (!container || !clientRef.current) return;
    const display = clientRef.current.getDisplay();
    if (!display) return;

    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;

    const dw = display.getWidth() || 1280;
    const dh = display.getHeight() || 720;
    const el = display.getElement();

    if (scaleMode === "fill") {
      // Scale to cover full width and full height (edge-to-edge without letterbox bars)
      const scale = Math.max(cw / dw, ch / dh);
      display.scale(scale);
      if (el) {
        el.style.width = Math.round(dw * scale) + "px";
        el.style.height = Math.round(dh * scale) + "px";
      }
    } else if (scaleMode === "native") {
      display.scale(1);
      if (el) {
        el.style.width = dw + "px";
        el.style.height = dh + "px";
      }
    } else {
      // "fit" proportional aspect ratio
      const scale = Math.min(cw / dw, ch / dh);
      if (scale > 0 && isFinite(scale)) {
        display.scale(scale);
        if (el) {
          el.style.width = Math.round(dw * scale) + "px";
          el.style.height = Math.round(dh * scale) + "px";
        }
      }
    }
  }, [scaleMode]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      scaleDisplay();
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, [scaleDisplay]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => scaleDisplay());
    observer.observe(container);
    window.addEventListener("resize", scaleDisplay);

    scaleDisplay();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", scaleDisplay);
    };
  }, [scaleDisplay]);

  return (
    <div className="flex-1 flex flex-col bg-black overflow-hidden relative select-none font-sans focus:outline-none">
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex flex-wrap justify-between items-center text-xs font-mono text-slate-200 z-30 shrink-0 cursor-auto shadow-lg gap-2">
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <Signal className="w-3.5 h-3.5 animate-pulse" />
            <span>{latencyMs}ms • {server.name} ({cleanIp}:3389)</span>
          </div>
          <span className="text-slate-700 hidden sm:inline">|</span>
          <span className="text-slate-300 font-bold hidden sm:inline">{resolution.width}x{resolution.height}</span>
          <span className="text-slate-700 hidden md:inline">|</span>
          <span className="text-indigo-400 font-semibold hidden md:inline">{scaleMode === "fill" ? "FULLSCREEN (FILL)" : "ASPECT RATIO (FIT)"}</span>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setScaleMode(prev => prev === "fill" ? "fit" : "fill")}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border ${
              scaleMode === "fill"
                ? "bg-indigo-600/30 text-indigo-300 border-indigo-500/50 hover:bg-indigo-600/40"
                : "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
            }`}
            title={scaleMode === "fill" ? "Tampilan Penuh Layar (Klik untuk beralih ke mode Fit proporsional)" : "Tampilan Fit Proporsional (Klik untuk mode Layar Penuh)"}
          >
            <Monitor className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden md:inline">{scaleMode === "fill" ? "Mode: Penuh (Full)" : "Mode: Fit (Proporsi)"}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
            title="Layar Penuh Browser (Fullscreen)"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline">Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline">Fullscreen</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsTextInputOpen(true)}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
            title="Ketik atau paste teks langsung ke remote desktop"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Paste Teks</span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadRdp(server)}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
            title="Download file .RDP untuk dibuka via Remote Desktop Connection (mstsc.exe)"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Download .RDP</span>
          </button>

          <button
            type="button"
            onClick={handleLaunchNativeRdp}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
            title="Buka via Remote Desktop Client Native (rdp://)"
          >
            <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden md:inline">Native RDP</span>
          </button>

          <button
            type="button"
            onClick={onEditCredentials}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
            title="Ubah username & password RDP"
          >
            <Key className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Kredensial</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
          >
            <X className="w-3.5 h-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>

      <div
        id="rdp-viewport"
        tabIndex={0}
        onClick={() => hiddenInputRef.current?.focus()}
        className="flex-1 relative bg-black flex items-center justify-center overflow-hidden cursor-none focus:outline-none"
      >
        <input
          id="rdp-hidden-input"
          ref={hiddenInputRef}
          type="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="absolute opacity-0 w-0 h-0 pointer-events-none"
        />
        <div ref={containerRef} className="w-full h-full flex items-center justify-center bg-black overflow-hidden cursor-none" />

        {authFailed && (
          <div 
            className="rdp-modal-overlay absolute inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4 md:p-6 text-center animate-fadeIn cursor-default select-text pointer-events-auto overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div 
              className="max-w-xl w-full bg-[#161824] border border-rose-500/40 rounded-2xl p-6 space-y-4 shadow-2xl cursor-default pointer-events-auto text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center justify-center text-rose-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm md:text-base font-bold text-white">Koneksi Remote Desktop (RDP) Bermasalah</h4>
                  <p className="text-xs text-slate-400 font-mono">Target: {server.name} ({cleanIp}:3389) • User: {username || "Administrator"}</p>
                </div>
              </div>

              <div className="p-3.5 bg-slate-900/90 border border-rose-500/20 rounded-xl space-y-2">
                <p className="text-xs text-rose-300 font-mono leading-relaxed break-words">
                  {errorMessage || `Tidak dapat membuka canvas Web RDP ke ${cleanIp}:3389.`}
                </p>
                <div className="text-[11px] text-slate-400 space-y-1 pt-1 border-t border-slate-800">
                  <p className="font-semibold text-slate-300">💡 Alternatif & Tips:</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-400">
                    <li>Klik <strong>Download .RDP (mstsc)</strong> di bawah untuk meremote langsung dengan aplikasi Microsoft Remote Desktop bawaan Windows.</li>
                    <li>Pastikan fitur <strong>Allow Remote connections</strong> di Windows Server target sudah diaktifkan.</li>
                    <li>Pastikan port <strong>3389</strong> tidak diblokir oleh Windows Firewall / Router.</li>
                  </ul>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDownloadRdp(server);
                    }}
                    className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .RDP (mstsc)</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLaunchNativeRdp();
                    }}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Native RDP</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditCredentials();
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Key className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Ubah Kredensial</span>
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      connectGuacamoleRdp();
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose();
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-3.5 py-2 rounded-xl border border-slate-700 transition-all cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {isTextInputOpen && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#12141f] border border-indigo-500/40 w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4 text-slate-200">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <h4 className="font-bold text-sm text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-sky-400" />
                  Ketik / Paste Teks ke Windows RDP
                </h4>
                <button
                  type="button"
                  onClick={() => setIsTextInputOpen(false)}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSendTypedText} className="space-y-3">
                <p className="text-xs text-slate-400">
                  Ketik atau tempel (paste) teks/password di bawah untuk dikirimkan langsung ke kursor aktif di Windows RDP.
                </p>
                <textarea
                  rows={4}
                  autoFocus
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Ketik atau tempel teks di sini..."
                  className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 rounded-xl p-3 text-xs text-white font-mono focus:outline-none shadow-inner"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTextInputOpen(false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Kirim Teks</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {statusText && (
          <div className="absolute bottom-4 left-4 z-20 bg-slate-900/90 border border-slate-700/90 px-3 py-1.5 rounded-xl text-xs font-mono text-emerald-400 backdrop-blur-md shadow-2xl flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            <span>{statusText}</span>
          </div>
        )}
      </div>
    </div>
  );
};
