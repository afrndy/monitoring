import React, { useMemo, useState } from 'react';

interface LatencySparklineProps {
  serverId: string;
  latency?: number;
  status: 'online' | 'offline' | 'warning';
  theme?: string;
}

export const LatencySparkline: React.FC<LatencySparklineProps> = React.memo(({
  serverId,
  latency = 1,
  status,
  theme = 'dark',
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Generate or memoize stable 12-point trend data based on serverId & latency
  const points = useMemo(() => {
    const data: { time: string; latency: number }[] = [];
    const now = new Date();
    
    let hash = 0;
    for (let i = 0; i < serverId.length; i++) {
      hash = serverId.charCodeAt(i) + ((hash << 5) - hash);
    }

    const roundedBase = Math.max(1, Math.round(latency || 1));

    for (let i = 11; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 5 * 60 * 1000);
      const label = time.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      
      const wave = Math.sin((hash + i) * 0.4) * 0.2;
      const randomFuzz = ((Math.abs(hash * (i + 1)) % 100) - 50) / 1000;
      const variationPercent = wave + randomFuzz;
      
      const val = status === 'offline' ? 0 : Math.max(1, Math.round(roundedBase * (1 + variationPercent)));
      data.push({ time: label, latency: val });
    }
    return data;
  }, [serverId, latency, status]);

  const maxVal = useMemo(() => {
    const max = Math.max(...points.map(p => p.latency), 5);
    return Math.ceil(max * 1.25);
  }, [points]);

  const minVal = useMemo(() => {
    return Math.min(...points.map(p => p.latency));
  }, [points]);

  const svgWidth = 280;
  const svgHeight = 60;
  const paddingX = 8;
  const paddingY = 8;

  // Convert points to SVG coordinates
  const coords = useMemo(() => {
    const usableWidth = svgWidth - paddingX * 2;
    const usableHeight = svgHeight - paddingY * 2;

    return points.map((p, idx) => {
      const x = paddingX + (idx / (points.length - 1)) * usableWidth;
      const y = status === 'offline'
        ? svgHeight - paddingY
        : svgHeight - paddingY - (p.latency / maxVal) * usableHeight;
      return { x, y, ...p };
    });
  }, [points, maxVal, status]);

  // Construct SVG Path (smooth line)
  const pathD = useMemo(() => {
    if (coords.length === 0) return '';
    return coords.reduce((acc, curr, idx) => {
      if (idx === 0) return `M ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      // Add smooth curve between points
      const prev = coords[idx - 1];
      const cp1x = prev.x + (curr.x - prev.x) / 2;
      const cp1y = prev.y;
      const cp2x = prev.x + (curr.x - prev.x) / 2;
      const cp2y = curr.y;
      return `${acc} C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }, '');
  }, [coords]);

  // Construct Area Path (for subtle gradient fill)
  const areaD = useMemo(() => {
    if (coords.length === 0) return '';
    const bottomY = svgHeight - paddingY;
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${pathD} L ${last.x.toFixed(1)} ${bottomY} L ${first.x.toFixed(1)} ${bottomY} Z`;
  }, [pathD, coords]);

  const isLight = theme === 'light';
  const strokeColor = isLight ? '#2563eb' : '#38bdf8';
  const gradId = `sparkline-grad-${serverId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const currentHover = hoverIndex !== null ? coords[hoverIndex] : null;

  return (
    <div className="ping-trend-box mt-2 p-2.5 bg-slate-950/70 rounded-xl border border-slate-800/80 space-y-1.5 select-none">
      <div className="flex justify-between items-center text-[9px] font-mono">
        <span className="ping-trend-title text-slate-400 font-bold uppercase tracking-wider">
          Ping Trend (Latency)
        </span>
        <span className="ping-trend-avg text-slate-900 dark:text-white font-bold">
          {status === 'offline' 
            ? 'Offline' 
            : currentHover 
              ? `${currentHover.time}: ${currentHover.latency} ms` 
              : `Avg: ${Math.max(1, Math.round(latency))} ms`}
        </span>
      </div>

      <div className="relative w-full h-[64px]">
        <svg 
          viewBox={`0 0 ${svgWidth} ${svgHeight}`} 
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isLight ? '#3b82f6' : '#38bdf8'} stopOpacity="0.25" />
              <stop offset="100%" stopColor={isLight ? '#3b82f6' : '#38bdf8'} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Background Grid Guideline */}
          <line 
            x1={paddingX} 
            y1={svgHeight - paddingY} 
            x2={svgWidth - paddingX} 
            y2={svgHeight - paddingY} 
            stroke={isLight ? '#e2e8f0' : '#1e293b'} 
            strokeWidth="1" 
            strokeDasharray="3 3"
          />
          <line 
            x1={paddingX} 
            y1={paddingY} 
            x2={svgWidth - paddingX} 
            y2={paddingY} 
            stroke={isLight ? '#e2e8f0' : '#1e293b'} 
            strokeWidth="1" 
            strokeDasharray="3 3"
          />

          {/* Area Fill */}
          <path d={areaD} fill={`url(#${gradId})`} />

          {/* Stroke Line */}
          <path 
            d={pathD} 
            fill="none" 
            stroke={status === 'offline' ? '#f43f5e' : strokeColor} 
            strokeWidth="1.75" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
          />

          {/* Interactive Hover Point & Dots */}
          {coords.map((c, i) => {
            const isHovered = hoverIndex === i;
            return (
              <g key={i}>
                {/* Hit area */}
                <rect 
                  x={c.x - 10} 
                  y={0} 
                  width={20} 
                  height={svgHeight} 
                  fill="transparent" 
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIndex(i)}
                  onMouseLeave={() => setHoverIndex(null)}
                />
                {(isHovered || i === coords.length - 1) && (
                  <circle 
                    cx={c.x} 
                    cy={c.y} 
                    r={isHovered ? 4 : 2.5} 
                    fill={isLight ? '#1d4ed8' : '#38bdf8'} 
                    stroke={isLight ? '#ffffff' : '#0f172a'} 
                    strokeWidth="1.5" 
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Min / Max labels */}
        <div className="flex justify-between items-center text-[8px] font-mono text-slate-500 pt-0.5 px-1">
          <span>{points[0]?.time} ({minVal}ms)</span>
          <span>{points[points.length - 1]?.time} (max {maxVal}ms)</span>
        </div>
      </div>
    </div>
  );
});
