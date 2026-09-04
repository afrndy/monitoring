import React, { useEffect, useRef } from "react";
import { Terminal as XTerminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

export interface XTermViewProps {
  serverId: string;
  username: string;
  password: string;
}

export const XTermView: React.FC<XTermViewProps> = ({ serverId, username, password }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new XTerminal({
      cursorBlink: true,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      fontSize: 13,
      lineHeight: 1.2,
      convertEol: true,
      theme: {
        background: "#0b0c10",
        foreground: "#e2e8f0",
        cursor: "#38bdf8",
        selectionBackground: "#334155",
        black: "#1e293b",
        red: "#f43f5e",
        green: "#10b981",
        yellow: "#f59e0b",
        blue: "#3b82f6",
        magenta: "#d946ef",
        cyan: "#06b6d4",
        white: "#f8fafc"
      }
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    try {
      (term.options as any).bracketedPasteMode = true;
    } catch (_) {}
    term.focus();

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/terminal`;
    const ws = new WebSocket(wsUrl);
    ws.binaryType = "arraybuffer";

    let isConnected = false;

    const sendResize = () => {
      try {
        if (ws && ws.readyState === WebSocket.OPEN && term.cols && term.rows) {
          ws.send(JSON.stringify({
            type: "resize",
            cols: term.cols,
            rows: term.rows
          }));
        }
      } catch (_) {}
    };

    const doFit = () => {
      try {
        if (containerRef.current && containerRef.current.clientWidth > 0) {
          fitAddon.fit();
          sendResize();
        }
      } catch (_) {}
    };

    const timer1 = setTimeout(doFit, 100);
    const timer2 = setTimeout(doFit, 400);

    const observer = new ResizeObserver(() => doFit());
    observer.observe(containerRef.current);

    ws.onopen = () => {
      isConnected = true;
      ws.send(JSON.stringify({
        type: "init",
        serverId,
        username,
        password,
        cols: term.cols || 140,
        rows: term.rows || 35
      }));
      setTimeout(doFit, 500);
    };

    ws.onmessage = (event) => {
      if (typeof event.data === "string") {
        term.write(event.data);
      } else if (event.data instanceof ArrayBuffer) {
        term.write(new Uint8Array(event.data));
      } else if (event.data && typeof (event.data as any).arrayBuffer === "function") {
        (event.data as Blob).arrayBuffer().then((buf) => {
          term.write(new Uint8Array(buf));
        });
      }
    };

    ws.onerror = () => {
      if (!isConnected) {
        term.write("\r\n\x1b[31m[WebSocket Error] Tidak dapat terhubung ke Layanan Backend Server.\x1b[0m\r\n");
      }
    };

    ws.onclose = () => {
      term.write("\r\n\x1b[33m[SSH] Koneksi Terminal Ditutup.\x1b[0m\r\n");
    };

    term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    window.addEventListener("resize", doFit);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      observer.disconnect();
      window.removeEventListener("resize", doFit);
      try { ws.close(); } catch (_) {}
      try { term.dispose(); } catch (_) {}
    };
  }, [serverId, username, password]);

  return (
    <div className="w-full h-full p-2 bg-[#0b0c10] overflow-hidden flex flex-col flex-1 min-h-[480px]">
      <div ref={containerRef} className="w-full h-full flex-1 min-h-[450px]" onClick={() => {}} />
    </div>
  );
};
