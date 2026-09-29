import React, { useState, useEffect, useRef, useCallback } from "react";
import Guacamole from "guacamole-common-js";
import { Server } from "../../types";
import { 
  Signal, 
  X, 
  AlertTriangle, 
  RefreshCw, 
  FileText, 
  Download, 
  Key, 
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sliders,
  ChevronUp,
  ChevronDown,
  Layers,
  Sparkles,
  Command,
  ArrowRight
} from "lucide-react";
import { useLanguage } from "../../i18n";

export interface GuacamoleRdpViewportProps {
  server: Server;
  username?: string;
  password?: string;
  domain?: string;
  onClose: () => void;
  onDownloadRdp: (server: Server) => void;
  onEditCredentials: () => void;
  currentLanguage?: string;
}

function getKeysymFromEvent(e: KeyboardEvent): number | null {
  const key = e.key;
  const code = e.code;

  if (code.startsWith("Numpad")) {
    switch (code) {
      case "Numpad0": return 0xFFB0;
      case "Numpad1": return 0xFFB1;
      case "Numpad2": return 0xFFB2;
      case "Numpad3": return 0xFFB3;
      case "Numpad4": return 0xFFB4;
      case "Numpad5": return 0xFFB5;
      case "Numpad6": return 0xFFB6;
      case "Numpad7": return 0xFFB7;
      case "Numpad8": return 0xFFB8;
      case "Numpad9": return 0xFFB9;
      case "NumpadAdd": return 0xFFAB;
      case "NumpadSubtract": return 0xFFAD;
      case "NumpadMultiply": return 0xFFAA;
      case "NumpadDivide": return 0xFFAF;
      case "NumpadEnter": return 0xFF8D;
      case "NumpadDecimal": return 0xFFAE;
    }
  }

  switch (key) {
    case "Backspace": return 0xFF08;
    case "Tab": return 0xFF09;
    case "Enter": return 0xFF0D;
    case "Escape": return 0xFF1B;
    case "Delete": return 0xFFFF;
    case "Home": return 0xFF50;
    case "ArrowLeft": return 0xFF51;
    case "ArrowUp": return 0xFF52;
    case "ArrowRight": return 0xFF53;
    case "ArrowDown": return 0xFF54;
    case "PageUp": return 0xFF55;
    case "PageDown": return 0xFF56;
    case "End": return 0xFF57;
    case "Insert": return 0xFF63;
    case "ContextMenu": return 0xFF67;
    case "CapsLock": return 0xFFE5;
    case "NumLock": return 0xFF7F;
    case "ScrollLock": return 0xFF14;
    case "Pause": return 0xFF13;
    case "F1": return 0xFFBE;
    case "F2": return 0xFFBF;
    case "F3": return 0xFFC0;
    case "F4": return 0xFFC1;
    case "F5": return 0xFFC2;
    case "F6": return 0xFFC3;
    case "F7": return 0xFFC4;
    case "F8": return 0xFFC5;
    case "F9": return 0xFFC6;
    case "F10": return 0xFFC7;
    case "F11": return 0xFFC8;
    case "F12": return 0xFFC9;
    case "Shift":
      return code === "ShiftRight" ? 0xFFE2 : 0xFFE1;
    case "Control":
      return code === "ControlRight" ? 0xFFE4 : 0xFFE3;
    case "Alt":
      return code === "AltRight" ? 0xFFEA : 0xFFE9;
    case "AltGraph":
      return 0xFE03;
    case "Meta":
    case "OS":
      return code === "MetaRight" || code === "OSRight" ? 0xFFEC : 0xFFEB;
  }

  if (key.length === 1) {
    const cp = key.codePointAt(0) || key.charCodeAt(0);
    if (cp <= 0x00FF) return cp;
    return 0x01000000 | cp;
  }

  return null;
}

export const GuacamoleRdpViewport: React.FC<GuacamoleRdpViewportProps> = ({ 
  server, 
  username = "Administrator", 
  password = "", 
  domain = "", 
  onClose, 
  onDownloadRdp, 
  onEditCredentials,
  currentLanguage
}) => {
  const { language } = useLanguage();
  const activeLang = currentLanguage || language;
  const isId = activeLang === "id";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const clientRef = useRef<any>(null);
  const tunnelRef = useRef<any>(null);
  const pressedKeysRef = useRef<Set<number>>(new Set());
  const pingTimerRef = useRef<any>(null);
  const resizeDebounceRef = useRef<any>(null);

  const cleanIp = server.ip.split(":")[0];

  const [statusText, setStatusText] = useState<string>(isId ? `Menghubungkan ke Guacamole RDP Gateway (${cleanIp}:3389)...` : `Connecting to Guacamole RDP Gateway (${cleanIp}:3389)...`);
  const [authFailed, setAuthFailed] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [resolution, setResolution] = useState({ width: 1920, height: 1080 });
  const [latencyMs, setLatencyMs] = useState<number>(2);
  const [scaleMode, setScaleMode] = useState<"dynamic" | "stretch" | "fit" | "native">("dynamic");
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState<boolean>(false);
  const [showShortcutsMenu, setShowShortcutsMenu] = useState<boolean>(false);
  const [showResolutionMenu, setShowResolutionMenu] = useState<boolean>(false);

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

  const sendShortcut = (combo: "cad" | "win" | "win_r" | "win_d" | "taskmgr" | "f5" | "restart_explorer") => {
    if (!clientRef.current) return;
    try {
      if (combo === "restart_explorer") {
        // Send Win + R
        clientRef.current.sendKeyEvent(1, 0xFFEB);
        clientRef.current.sendKeyEvent(1, 0x0072); // 'r'
        setTimeout(() => {
          clientRef.current.sendKeyEvent(0, 0x0072);
          clientRef.current.sendKeyEvent(0, 0xFFEB);
          // Type explorer.exe and press Enter
          setTimeout(() => {
            const text = "explorer.exe";
            for (let i = 0; i < text.length; i++) {
              const code = text.charCodeAt(i);
              clientRef.current.sendKeyEvent(1, code);
              clientRef.current.sendKeyEvent(0, code);
            }
            setTimeout(() => {
              clientRef.current.sendKeyEvent(1, 0xFF0D); // Enter
              clientRef.current.sendKeyEvent(0, 0xFF0D);
            }, 100);
          }, 300);
        }, 100);
      } else if (combo === "f5") {
        clientRef.current.sendKeyEvent(1, 0xFFC2); // F5
        setTimeout(() => clientRef.current.sendKeyEvent(0, 0xFFC2), 80);
      } else if (combo === "cad") {
        clientRef.current.sendKeyEvent(1, 0xFFE3); // Ctrl
        clientRef.current.sendKeyEvent(1, 0xFFE9); // Alt
        clientRef.current.sendKeyEvent(1, 0xFFFF); // Delete
        setTimeout(() => {
          clientRef.current.sendKeyEvent(0, 0xFFFF);
          clientRef.current.sendKeyEvent(0, 0xFFE9);
          clientRef.current.sendKeyEvent(0, 0xFFE3);
        }, 100);
      } else if (combo === "win") {
        clientRef.current.sendKeyEvent(1, 0xFFEB); // Super/Windows
        setTimeout(() => clientRef.current.sendKeyEvent(0, 0xFFEB), 80);
      } else if (combo === "win_r") {
        clientRef.current.sendKeyEvent(1, 0xFFEB);
        clientRef.current.sendKeyEvent(1, 0x0072); // 'r'
        setTimeout(() => {
          clientRef.current.sendKeyEvent(0, 0x0072);
          clientRef.current.sendKeyEvent(0, 0xFFEB);
        }, 80);
      } else if (combo === "win_d") {
        clientRef.current.sendKeyEvent(1, 0xFFEB);
        clientRef.current.sendKeyEvent(1, 0x0064); // 'd'
        setTimeout(() => {
          clientRef.current.sendKeyEvent(0, 0x0064);
          clientRef.current.sendKeyEvent(0, 0xFFEB);
        }, 80);
      } else if (combo === "taskmgr") {
        clientRef.current.sendKeyEvent(1, 0xFFE3); // Ctrl
        clientRef.current.sendKeyEvent(1, 0xFFE1); // Shift
        clientRef.current.sendKeyEvent(1, 0xFF1B); // Escape
        setTimeout(() => {
          clientRef.current.sendKeyEvent(0, 0xFF1B);
          clientRef.current.sendKeyEvent(0, 0xFFE1);
          clientRef.current.sendKeyEvent(0, 0xFFE3);
        }, 100);
      }
    } catch (_) {}
    setShowShortcutsMenu(false);
  };

  const sendDynamicSize = useCallback((width: number, height: number) => {
    if (!clientRef.current) return;
    try {
      const targetW = Math.max(Math.round(width), 640);
      const targetH = Math.max(Math.round(height), 480);
      if (typeof clientRef.current.sendSize === "function") {
        clientRef.current.sendSize(targetW, targetH);
        setResolution({ width: targetW, height: targetH });
      }
    } catch (_) {}
  }, []);

  const scaleDisplay = useCallback(() => {
    const container = containerRef.current;
    if (!container || !clientRef.current) return;
    const display = clientRef.current.getDisplay();
    if (!display) return;

    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;

    const dw = display.getWidth() || 1920;
    const dh = display.getHeight() || 1080;
    const el = display.getElement();

    let baseScale = 1;
    if (scaleMode === "dynamic") {
      // Auto-fit edge to edge without cutting off taskbar
      baseScale = Math.min(cw / dw, ch / dh);
    } else if (scaleMode === "stretch") {
      // Cover entire screen width and height
      baseScale = Math.max(cw / dw, ch / dh);
    } else if (scaleMode === "fit") {
      // Proportional aspect ratio
      baseScale = Math.min(cw / dw, ch / dh);
    } else {
      // Native 1:1
      baseScale = 1;
    }

    const finalScale = (baseScale > 0 && isFinite(baseScale) ? baseScale : 1) * zoomLevel;
    display.scale(finalScale);

    if (el) {
      if (scaleMode === "stretch") {
        el.style.width = "100%";
        el.style.height = "100%";
      } else {
        el.style.width = Math.round(dw * finalScale) + "px";
        el.style.height = Math.round(dh * finalScale) + "px";
      }
    }
  }, [scaleMode, zoomLevel]);

  const handleApplyPresetResolution = (w: number, h: number) => {
    sendDynamicSize(w, h);
    setShowResolutionMenu(false);
    setTimeout(() => scaleDisplay(), 100);
  };

  const handleSyncDynamicResolution = () => {
    const container = containerRef.current;
    if (!container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw > 300 && ch > 200) {
      sendDynamicSize(cw, ch);
      setScaleMode("dynamic");
      setTimeout(() => scaleDisplay(), 100);
    }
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

      // Standard high-definition initial session resolution
      const screenWidth = 1920;
      const screenHeight = 1080;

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
      displayElement.style.display = "block";
      displayElement.style.position = "relative";
      displayElement.style.margin = "0 auto";
      displayElement.style.cursor = "none";
      displayElement.style.overflow = "hidden";
      container.appendChild(displayElement);

      display.onresize = (w: number, h: number) => {
        if (w > 0 && h > 0) {
          setResolution({ width: Math.round(w), height: Math.round(h) });
          scaleDisplay();
        }
      };

      // Exact pixel-perfect mouse coordinate mapping with boundary clamping
      const sendExactMouse = (e: MouseEvent) => {
        if (!clientRef.current) return;
        const disp = clientRef.current.getDisplay();
        if (!disp) return;
        const el = disp.getElement();
        if (!el) return;

        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const dw = disp.getWidth() || 1920;
        const dh = disp.getHeight() || 1080;

        // Calculate exact pixel position on remote Windows desktop
        let x = ((e.clientX - rect.left) / rect.width) * dw;
        let y = ((e.clientY - rect.top) / rect.height) * dh;

        // Clamping ensures mouse can reach (0, 0) up to the exact bottom pixel (dw-1, dh-1) on the taskbar
        x = Math.max(0, Math.min(dw - 1, Math.round(x)));
        y = Math.max(0, Math.min(dh - 1, Math.round(y)));

        let buttonMask = 0;
        if (e.buttons & 1) buttonMask |= 1; // Left click
        if (e.buttons & 4) buttonMask |= 2; // Middle click
        if (e.buttons & 2) buttonMask |= 4; // Right click

        const mouseState = new Guacamole.Mouse.State(
          x,
          y,
          (buttonMask & 1) !== 0,
          (buttonMask & 2) !== 0,
          (buttonMask & 4) !== 0,
          false,
          false
        );
        clientRef.current.sendMouseState(mouseState);
      };

      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        if (!clientRef.current) return;
        const disp = clientRef.current.getDisplay();
        if (!disp) return;
        const el = disp.getElement();
        if (!el) return;

        const rect = el.getBoundingClientRect();
        const dw = disp.getWidth() || 1920;
        const dh = disp.getHeight() || 1080;

        let x = Math.max(0, Math.min(dw - 1, Math.round(((e.clientX - rect.left) / rect.width) * dw)));
        let y = Math.max(0, Math.min(dh - 1, Math.round(((e.clientY - rect.top) / rect.height) * dh)));

        const isUp = e.deltaY < 0;
        const isDown = e.deltaY > 0;

        clientRef.current.sendMouseState(new Guacamole.Mouse.State(
          x,
          y,
          false,
          false,
          false,
          isUp,
          isDown
        ));

        setTimeout(() => {
          if (clientRef.current) {
            clientRef.current.sendMouseState(new Guacamole.Mouse.State(x, y, false, false, false, false, false));
          }
        }, 30);
      };

      displayElement.addEventListener("mousemove", sendExactMouse);
      displayElement.addEventListener("mousedown", (e) => {
        if (containerRef.current && document.activeElement !== containerRef.current) {
          containerRef.current.focus();
        }
        sendExactMouse(e);
      });
      displayElement.addEventListener("mouseup", sendExactMouse);
      displayElement.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        sendExactMouse(e);
      });
      displayElement.addEventListener("wheel", handleWheel, { passive: false });

      const ensureFocus = () => {
        const activeEl = document.activeElement;
        const isTypingInField = activeEl && (
          (activeEl.tagName === "INPUT" && activeEl.id !== "rdp-hidden-input") ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.getAttribute("contenteditable") === "true"
        );
        if (!isTypingInField && containerRef.current && document.activeElement !== containerRef.current) {
          containerRef.current.focus();
        }
      };

      displayElement.addEventListener("mouseenter", ensureFocus);
      container.addEventListener("mouseenter", ensureFocus);
      container.addEventListener("mousemove", sendExactMouse);
      container.addEventListener("mousedown", (e) => {
        ensureFocus();
        sendExactMouse(e);
      });
      container.addEventListener("mouseup", sendExactMouse);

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
            const start = performance.now();
            tunnelRef.current.sendMessage("nop");
            setLatencyMs(Math.max(1, Math.round(performance.now() - start)));
          } catch (_) {}
        }
      }, 3000);

      client.onstatechange = (state: number) => {
        if (state === 3) {
          setAuthFailed(false);
          setStatusText(`RDP Live Session Connected: ${server.name} (${cleanIp}:3389)`);
          document.body.style.cursor = "none";
          setTimeout(() => {
            if (containerRef.current) {
              containerRef.current.focus();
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
  }, [server, cleanIp, username, password, domain, scaleDisplay]);

  // Global High-Performance DOM3 Keyboard Event Capturing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && (
        activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.getAttribute("contenteditable") === "true"
      )) {
        return;
      }

      if (!clientRef.current) return;

      const keysym = getKeysymFromEvent(e);
      if (keysym !== null) {
        e.preventDefault();
        e.stopPropagation();
        pressedKeysRef.current.add(keysym);
        clientRef.current.sendKeyEvent(1, keysym);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && (
        activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.getAttribute("contenteditable") === "true"
      )) {
        return;
      }

      if (!clientRef.current) return;

      const keysym = getKeysymFromEvent(e);
      if (keysym !== null) {
        e.preventDefault();
        e.stopPropagation();
        pressedKeysRef.current.delete(keysym);
        clientRef.current.sendKeyEvent(0, keysym);
      }
    };

    const releaseAllKeys = () => {
      if (clientRef.current && pressedKeysRef.current.size > 0) {
        pressedKeysRef.current.forEach((keysym) => {
          try {
            clientRef.current.sendKeyEvent(0, keysym);
          } catch (_) {}
        });
        pressedKeysRef.current.clear();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", releaseAllKeys);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", releaseAllKeys);
      releaseAllKeys();
    };
  }, []);

  useEffect(() => {
    connectGuacamoleRdp();
    return () => {
      document.body.style.cursor = "";
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      if (clientRef.current && pressedKeysRef.current.size > 0) {
        pressedKeysRef.current.forEach((keysym) => {
          try {
            clientRef.current.sendKeyEvent(0, keysym);
          } catch (_) {}
        });
        pressedKeysRef.current.clear();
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

    const observer = new ResizeObserver(() => {
      scaleDisplay();
    });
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
      {/* Sleek Dynamic Control Header */}
      <div className={`bg-slate-900/95 backdrop-blur-md border-b border-slate-800 transition-all duration-200 z-30 shrink-0 shadow-lg ${
        isHeaderCollapsed ? "px-4 py-1 flex justify-between items-center" : "px-4 py-2 space-y-1.5"
      }`}>
        <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-mono text-slate-200">
          <div className="flex items-center gap-2.5 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-800/40">
              <Signal className="w-3.5 h-3.5 animate-pulse" />
              <span>{latencyMs}ms • {server.name}</span>
            </div>
            <span className="text-slate-700 hidden sm:inline">|</span>
            <div className="relative hidden sm:inline-block">
              <button
                type="button"
                onClick={() => setShowResolutionMenu(prev => !prev)}
                className="text-slate-300 font-semibold bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded border border-slate-700 flex items-center gap-1 cursor-pointer transition-all"
                title={isId ? "Klik untuk memilih resolusi layar RDP" : "Click to select RDP screen resolution"}
              >
                <Monitor className="w-3 h-3 text-indigo-400" />
                <span>{resolution.width}x{resolution.height}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {showResolutionMenu && (
                <div 
                  className="absolute left-0 top-full mt-1.5 w-52 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1 z-50 animate-fadeIn font-sans"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                    {isId ? "Pilihan Resolusi RDP" : "RDP Resolution Options"}
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncDynamicResolution}
                    className="w-full text-left px-3 py-2 text-xs text-amber-300 hover:bg-slate-800 flex items-center justify-between cursor-pointer font-bold"
                  >
                    <span>⚡ {isId ? "Auto Dinamis (Ikuti Layar)" : "Auto Dynamic (Fit Screen)"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPresetResolution(1920, 1080)}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>1920 × 1080</span>
                    <span className="text-[10px] text-slate-500 font-mono">FHD (16:9)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPresetResolution(1600, 900)}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>1600 × 900</span>
                    <span className="text-[10px] text-slate-500 font-mono">HD+ (16:9)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPresetResolution(1366, 768)}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>1366 × 768</span>
                    <span className="text-[10px] text-slate-500 font-mono">Laptop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPresetResolution(1280, 720)}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>1280 × 720</span>
                    <span className="text-[10px] text-slate-500 font-mono">720p HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPresetResolution(1024, 768)}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>1024 × 768</span>
                    <span className="text-[10px] text-slate-500 font-mono">XGA (4:3)</span>
                  </button>
                </div>
              )}
            </div>
            <span className="text-slate-700 hidden md:inline">|</span>
            <span className="text-indigo-400 font-semibold hidden md:inline uppercase text-[10px] tracking-wider">
              {scaleMode === "dynamic" ? (isId ? "⚡ Dinamis" : "⚡ Dynamic") : scaleMode === "stretch" ? (isId ? "↔️ Penuh (Stretch)" : "↔️ Stretch") : scaleMode === "fit" ? (isId ? "🔍 Fit Proporsi" : "🔍 Fit Ratio") : "🎯 Native 1:1"} {zoomLevel !== 1 && `(${Math.round(zoomLevel * 100)}%)`}
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-1.5">
            {/* Auto-Sync Dynamic Resolution Button */}
            <button
              type="button"
              onClick={handleSyncDynamicResolution}
              className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
              title={isId ? "Sesuaikan resolusi remote desktop secara otomatis dengan ukuran layar browser Anda" : "Auto-resize remote desktop resolution to match your browser screen"}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
              <span>{isId ? "Layar Dinamis" : "Dynamic Screen"}</span>
            </button>

            {/* Dynamic Scale Mode Switcher */}
            <div className="inline-flex rounded-lg bg-slate-950/80 p-0.5 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setScaleMode("dynamic");
                  handleSyncDynamicResolution();
                }}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  scaleMode === "dynamic"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
                title={isId ? "Layar Dinamis (Auto-Fit & Respon ke Ukuran Browser)" : "Dynamic Screen (Auto-Fit & Adapt to Browser Size)"}
              >
                {isId ? "Dinamis" : "Dynamic"}
              </button>
              <button
                type="button"
                onClick={() => setScaleMode("stretch")}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  scaleMode === "stretch"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
                title={isId ? "Regangkan 100% Penuh Layar (Stretch Fill)" : "Stretch to 100% Screen (Stretch Fill)"}
              >
                {isId ? "Penuh" : "Stretch"}
              </button>
              <button
                type="button"
                onClick={() => setScaleMode("fit")}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  scaleMode === "fit"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
                title={isId ? "Fit Proporsional (Jaga Rasio Asli)" : "Proportional Fit (Keep Aspect Ratio)"}
              >
                {isId ? "Fit Rasio" : "Fit Ratio"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScaleMode("native");
                  setZoomLevel(1.0);
                }}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  scaleMode === "native"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                }`}
                title={isId ? "Skala 100% Asli 1:1" : "Native 100% 1:1 Scale"}
              >
                100%
              </button>
            </div>

            {/* Dynamic Zoom Controls */}
            <div className="inline-flex items-center rounded-lg bg-slate-950/80 p-0.5 border border-slate-800 gap-0.5">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.max(0.6, Number((prev - 0.1).toFixed(1))))}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
                title={isId ? "Perkecil (-10%)" : "Zoom Out (-10%)"}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-slate-300 px-1 font-bold">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel(prev => Math.min(2.0, Number((prev + 0.1).toFixed(1))))}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer"
                title={isId ? "Perbesar (+10%)" : "Zoom In (+10%)"}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoomLevel !== 1.0 && (
                <button
                  type="button"
                  onClick={() => setZoomLevel(1.0)}
                  className="p-1 rounded text-amber-400 hover:text-amber-300 hover:bg-slate-800 transition-all cursor-pointer"
                  title={isId ? "Reset Zoom ke 100%" : "Reset Zoom to 100%"}
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Windows Shortcut Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowShortcutsMenu(prev => !prev)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
                title={isId ? "Kirim Tombol Shortcut Windows (Ctrl+Alt+Del, Start, Run, dll)" : "Send Windows Shortcut Keys (Ctrl+Alt+Del, Start, Run, etc)"}
              >
                <Command className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden md:inline">{isId ? "Pintasan" : "Shortcuts"}</span>
              </button>

              {showShortcutsMenu && (
                <div 
                  className="absolute right-0 top-full mt-1.5 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1 z-50 animate-fadeIn"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => sendShortcut("cad")}
                    className="w-full text-left px-3 py-2 text-xs text-rose-300 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>Ctrl + Alt + Del</span>
                    <span className="text-[10px] text-slate-500 font-mono">CAD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendShortcut("taskmgr")}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>{isId ? "Manajer Tugas" : "Task Manager"}</span>
                    <span className="text-[10px] text-slate-500 font-mono">Ctrl+Shift+Esc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendShortcut("win")}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>{isId ? "Mulai Windows" : "Windows Start"}</span>
                    <span className="text-[10px] text-slate-500 font-mono">Win Key</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendShortcut("win_r")}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>{isId ? "Dialog Run" : "Run Dialog"}</span>
                    <span className="text-[10px] text-slate-500 font-mono">Win + R</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendShortcut("win_d")}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>{isId ? "Tampilkan Desktop" : "Show Desktop"}</span>
                    <span className="text-[10px] text-slate-500 font-mono">Win + D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendShortcut("restart_explorer")}
                    className="w-full text-left px-3 py-2 text-xs text-amber-300 hover:bg-slate-800 flex items-center justify-between cursor-pointer border-t border-slate-800 font-medium"
                  >
                    <span>{isId ? "🚀 Pulihkan Desktop (Explorer)" : "🚀 Restore Desktop (Explorer)"}</span>
                    <span className="text-[10px] text-slate-500 font-mono">Shell</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendShortcut("f5")}
                    className="w-full text-left px-3 py-2 text-xs text-emerald-300 hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>{isId ? "Segarkan / Refresh Layar" : "Refresh Screen"}</span>
                    <span className="text-[10px] text-slate-500 font-mono">F5</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsTextInputOpen(true)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
              title={isId ? "Ketik atau paste teks langsung ke remote desktop" : "Type or paste text directly into remote desktop"}
            >
              <FileText className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden md:inline">{isId ? "Tempel Teks" : "Paste Text"}</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
              title={isId ? "Layar Penuh Browser (Fullscreen F11)" : "Browser Fullscreen (Fullscreen F11)"}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden md:inline">{isId ? "Keluar Penuh" : "Exit Fullscreen"}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden md:inline">{isId ? "Layar Penuh" : "Fullscreen"}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onDownloadRdp(server)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
              title={isId ? "Download file .RDP untuk dibuka via Remote Desktop Connection (mstsc.exe)" : "Download .RDP file to open via Remote Desktop Connection (mstsc.exe)"}
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden lg:inline">.RDP</span>
            </button>

            <button
              type="button"
              onClick={handleLaunchNativeRdp}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
              title={isId ? "Buka via Remote Desktop Client Native (rdp://)" : "Open via Native Remote Desktop Client (rdp://)"}
            >
              <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden lg:inline">Native</span>
            </button>

            <button
              type="button"
              onClick={onEditCredentials}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
              title={isId ? "Ubah username & password RDP" : "Change RDP username & password"}
            >
              <Key className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden lg:inline">{isId ? "Kredensial" : "Credentials"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isId ? "Putus" : "Disconnect"}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHeaderCollapsed(prev => !prev)}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-all cursor-pointer"
              title={isHeaderCollapsed ? (isId ? "Tampilkan Bar Kontrol" : "Show Control Bar") : (isId ? "Sembunyikan Bar Kontrol" : "Hide Control Bar")}
            >
              {isHeaderCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      <div
        id="rdp-viewport"
        tabIndex={0}
        onClick={() => {
          setShowShortcutsMenu(false);
          setShowResolutionMenu(false);
          if (containerRef.current && document.activeElement !== containerRef.current) {
            containerRef.current.focus();
          }
        }}
        className="flex-1 relative bg-black flex items-center justify-center overflow-hidden cursor-none focus:outline-none"
      >
        <div 
          ref={containerRef} 
          tabIndex={0}
          className="w-full h-full flex items-center justify-center bg-black overflow-hidden cursor-none focus:outline-none" 
        />

        {statusText && !authFailed && (
          <div className="absolute bottom-4 right-4 bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-lg text-xs font-mono text-slate-300 shadow-xl backdrop-blur-sm pointer-events-none z-40 animate-fadeIn flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{statusText}</span>
          </div>
        )}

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
                  <h4 className="text-sm md:text-base font-bold text-white">
                    {isId ? "Koneksi Remote Desktop (RDP) Bermasalah" : "Remote Desktop (RDP) Connection Issue"}
                  </h4>
                  <p className="text-xs text-slate-400 font-mono">
                    {isId ? "Target: " : "Target: "}
                    {server.name} ({cleanIp}:3389) • {isId ? "Pengguna: " : "User: "}
                    {username || "Administrator"}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-slate-900/90 border border-rose-500/20 rounded-xl space-y-2">
                <p className="text-xs text-rose-300 font-mono leading-relaxed break-words">
                  {errorMessage || (isId ? `Tidak dapat membuka canvas Web RDP ke ${cleanIp}:3389.` : `Cannot open Web RDP canvas to ${cleanIp}:3389.`)}
                </p>
                <div className="text-[11px] text-slate-400 space-y-1 pt-1 border-t border-slate-800">
                  <p className="font-semibold text-slate-300">💡 {isId ? "Alternatif & Tips:" : "Alternatives & Tips:"}</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-400">
                    {isId ? (
                      <>
                        <li>Klik <strong>Download .RDP (mstsc)</strong> di bawah untuk meremote langsung dengan aplikasi Microsoft Remote Desktop bawaan Windows.</li>
                        <li>Pastikan fitur <strong>Allow Remote connections</strong> di Windows Server target sudah diaktifkan.</li>
                        <li>Pastikan port <strong>3389</strong> tidak diblokir oleh Windows Firewall / Router.</li>
                      </>
                    ) : (
                      <>
                        <li>Click <strong>Download .RDP (mstsc)</strong> below to connect directly with native Windows Remote Desktop.</li>
                        <li>Ensure <strong>Allow Remote connections</strong> is enabled on target Windows Server.</li>
                        <li>Ensure port <strong>3389</strong> is not blocked by Windows Firewall / Router.</li>
                      </>
                    )}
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
                    <span>{isId ? "Buka Native RDP" : "Open Native RDP"}</span>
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
                    <span>{isId ? "Ubah Kredensial" : "Change Credentials"}</span>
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
                    <span>{isId ? "Coba Lagi" : "Retry"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose();
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-3.5 py-2 rounded-xl border border-slate-700 transition-all cursor-pointer"
                  >
                    {isId ? "Tutup" : "Close"}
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
                  {isId ? "Ketik / Tempel Teks ke Windows RDP" : "Type / Paste Text into Windows RDP"}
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
                  {isId ? "Ketik atau tempel (paste) teks/password di bawah untuk dikirimkan langsung ke kursor aktif di Windows RDP." : "Type or paste text/password below to send directly to the active cursor in Windows RDP."}
                </p>
                <textarea
                  rows={4}
                  autoFocus
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder={isId ? "Ketik atau tempel teks di sini..." : "Type or paste text here..."}
                  className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 rounded-xl p-3 text-xs text-white font-mono focus:outline-none shadow-inner"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTextInputOpen(false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    {isId ? "Batal" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>{isId ? "Kirim Teks" : "Send Text"}</span>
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
