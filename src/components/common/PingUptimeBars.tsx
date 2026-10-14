import React, { useState, useMemo } from 'react';

export interface PingUptimeBarsProps {
  history?: boolean[];
  lastChecked?: string;
  count?: number; // default 30 bars
  status?: 'online' | 'offline' | 'warning';
  latency?: number;
  barHeightClass?: string; // default "h-4"
  showLabels?: boolean; // default true ("30m ago", "100%", "now")
  theme?: string;
  isId?: boolean;
}

function formatPingTimestamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

export const PingUptimeBars: React.FC<PingUptimeBarsProps> = ({
  history,
  lastChecked,
  count = 30,
  status = 'online',
  latency,
  barHeightClass = 'h-4',
  showLabels = true,
  theme = 'dark',
  isId = false,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const items = useMemo(() => {
    const raw = history && Array.isArray(history) && history.length > 0 ? history : [];
    const isCurrentOnline = status !== 'offline';

    // Pad or slice to exactly `count` items
    const padded = raw.length >= count
      ? raw.slice(-count)
      : [...Array(count - raw.length).fill(isCurrentOnline), ...raw];

    const now = lastChecked ? new Date(lastChecked).getTime() : Date.now();
    // 60 seconds per beat interval
    const intervalMs = 60 * 1000;

    return padded.map((isOnline, idx) => {
      const offsetMs = (padded.length - 1 - idx) * intervalMs;
      const time = new Date(now - offsetMs);
      return {
        index: idx,
        isOnline: Boolean(isOnline),
        time,
        timeFormatted: formatPingTimestamp(time),
      };
    });
  }, [history, count, status, lastChecked]);

  const uptimePct = useMemo(() => {
    if (items.length === 0) return 100;
    const onlineCount = items.filter((it) => it.isOnline).length;
    return Math.round((onlineCount / items.length) * 100);
  }, [items]);

  const currentItem = hoveredIdx !== null ? items[hoveredIdx] : null;

  // Percentage from 0% to 100% across container
  const hoverPct = hoveredIdx !== null ? ((hoveredIdx + 0.5) / items.length) * 100 : 50;

  // Tooltip positioning & clamping to prevent card overflow
  let tooltipLeft = `${hoverPct}%`;
  let tooltipTransform = 'translateX(-50%)';
  let arrowLeft = '50%';

  if (hoverPct < 22) {
    tooltipLeft = '0%';
    tooltipTransform = 'translateX(0)';
    arrowLeft = `${Math.max(10, Math.min(85, hoverPct * 3.4))}%`;
  } else if (hoverPct > 78) {
    tooltipLeft = '100%';
    tooltipTransform = 'translateX(-100%)';
    arrowLeft = `${Math.max(15, Math.min(90, 100 - (100 - hoverPct) * 3.4))}%`;
  }

  return (
    <div className="ping-uptime-bars-container relative w-full select-none">
      {/* Bars row */}
      <div
        className={`w-full flex items-center gap-[2px] ${barHeightClass} relative py-0.5`}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {items.map((item, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onTouchStart={() => setHoveredIdx(idx)}
              className={`flex-1 h-full rounded-sm cursor-pointer transition-all duration-100 ${
                item.isOnline ? 'bg-emerald-500' : 'bg-rose-500'
              } ${
                isHovered
                  ? 'scale-y-125 brightness-125 z-20 ring-1.5 ring-white/90 shadow-md shadow-emerald-500/30'
                  : hoveredIdx !== null
                  ? 'opacity-65'
                  : 'opacity-100'
              }`}
            />
          );
        })}

        {/* Hover Tooltip - High contrast badge exactly like Uptime Kuma */}
        {hoveredIdx !== null && currentItem && (
          <div
            className="absolute top-full mt-1.5 z-50 pointer-events-none transition-all duration-75"
            style={{
              left: tooltipLeft,
              transform: tooltipTransform,
            }}
          >
            {/* Tooltip Card */}
            <div className="relative bg-white text-slate-950 dark:bg-white dark:text-slate-950 border border-slate-300 dark:border-slate-200/90 shadow-2xl px-2 py-0.5 rounded-md text-[10.5px] font-mono font-bold tracking-tight flex items-center gap-1.5 whitespace-nowrap">
              {/* Caret arrow pointing to the hovered bar */}
              <div
                className="absolute -top-1 w-2 h-2 bg-white border-t border-l border-slate-300 dark:border-slate-200/90 rotate-45"
                style={{
                  left: arrowLeft,
                  transform: 'translateX(-50%) rotate(45deg)',
                }}
              />
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  currentItem.isOnline ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span>{currentItem.timeFormatted}</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Labels (30m ago, 100%, now) */}
      {showLabels && (
        <div className="flex justify-between items-center text-[9px] font-mono text-slate-400 dark:text-slate-500 pt-1 select-none">
          <span>{isId ? `${count}m lalu` : `${count}m ago`}</span>
          <span
            className={`px-1.5 py-0.2 rounded-md font-bold text-[9px] ${
              uptimePct === 100
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : uptimePct >= 95
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
            }`}
          >
            {uptimePct}%
          </span>
          <span>{isId ? 'sekarang' : 'now'}</span>
        </div>
      )}
    </div>
  );
};
