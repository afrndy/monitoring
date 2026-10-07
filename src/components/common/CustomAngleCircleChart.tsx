import React, { useState } from "react";

export interface CustomAngleCircleData {
  osName: string;
  count: number;
  pct: number;
  fill: string;
}

export interface CustomAngleCircleChartProps {
  data: CustomAngleCircleData[];
  totalServers?: number;
  theme?: string;
  onItemClick?: (item: CustomAngleCircleData) => void;
}

export const CustomAngleCircleChart: React.FC<CustomAngleCircleChartProps> = ({
  data,
  totalServers,
  theme = "dark",
  onItemClick
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Take Top 5 OS
  const top5 = data.slice(0, 5);

  // Vivid, high-contrast palette matching ApexCharts & modern dashboards
  const defaultColors = [
    "#4f46e5", // Deep Indigo
    "#0284c7", // Electric Sky
    "#ea580c", // Bright Amber/Orange
    "#16a34a", // Emerald Green
    "#db2777"  // Vibrant Magenta/Pink
  ];

  // 5 Concentric ring configurations (Outer to Inner) with thick bold strokes
  const ringConfigs = [
    { radius: 98, strokeWidth: 11 },
    { radius: 82, strokeWidth: 11 },
    { radius: 66, strokeWidth: 11 },
    { radius: 50, strokeWidth: 11 },
    { radius: 34, strokeWidth: 11 }
  ];

  const isLight = theme === "light";
  const trackColor = isLight ? "#e2e8f0" : "rgba(255, 255, 255, 0.12)";
  const size = 240;
  const center = size / 2;

  // 270 degree sweep (starts at 12 o'clock, sweeps clockwise to 9 o'clock)
  const sweepRatio = 0.75;

  return (
    <div className="relative w-full min-h-[240px] flex flex-col sm:flex-row items-center justify-around gap-4 px-2 py-1 select-none">
      {/* Left side: Prominent Legend Labels (as shown in reference Image 2) */}
      <div className="flex flex-col gap-2 z-10 w-full sm:w-auto sm:min-w-[180px]">
        {top5.map((item, idx) => {
          const color = item.fill || defaultColors[idx % defaultColors.length];
          const isHovered = hoveredIndex === idx;

          return (
            <div
              key={item.osName || idx}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={() => onItemClick && onItemClick(item)}
              className={`flex items-center justify-between gap-3 cursor-pointer transition-all duration-200 px-3 py-1.5 rounded-xl border ${
                isHovered
                  ? isLight
                    ? "bg-slate-100 border-slate-300 shadow-md scale-102"
                    : "bg-slate-800 border-slate-700 shadow-lg scale-102"
                  : isLight
                  ? "bg-slate-50/80 border-slate-200/80 hover:bg-slate-100/80"
                  : "bg-slate-900/40 border-slate-800/80 hover:bg-slate-800/60"
              }`}
              style={{
                opacity: hoveredIndex !== null && !isHovered ? 0.45 : 1
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0 shadow-sm transition-transform"
                  style={{
                    backgroundColor: color,
                    transform: isHovered ? "scale(1.25)" : "scale(1)"
                  }}
                />
                <span
                  className={`text-xs font-bold truncate transition-colors ${
                    isLight ? "text-slate-800" : "text-slate-200"
                  }`}
                >
                  {item.osName}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 font-mono text-xs">
                <span className="font-extrabold" style={{ color }}>{item.count}</span>
                <span className={`text-[10px] font-semibold ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  ({item.pct}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Right side: Large Concentric Radial SVG Arc (270° Custom Angle) */}
      <div className="relative flex items-center justify-center shrink-0">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="transform -rotate-90 overflow-visible"
        >
          {top5.map((item, idx) => {
            const config = ringConfigs[idx] || { radius: 24, strokeWidth: 10 };
            const radius = config.radius;
            const strokeWidth = config.strokeWidth;
            const circumference = 2 * Math.PI * radius;
            const maxTrackLength = circumference * sweepRatio;
            const safePct = Math.min(100, Math.max(0, item.pct || 0));
            // Arc length proportional to percentage within the 270 degree arc
            const activeArcLength = (safePct / 100) * maxTrackLength;
            const color = item.fill || defaultColors[idx % defaultColors.length];
            const isHovered = hoveredIndex === idx;

            return (
              <g key={item.osName || idx} className="transition-all duration-300">
                {/* 270-degree background track */}
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={trackColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${maxTrackLength} ${circumference}`}
                  strokeDashoffset={0}
                  strokeLinecap="round"
                  className="transition-colors"
                />

                {/* Active progress arc */}
                {activeArcLength > 0 && (
                  <circle
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={`${activeArcLength} ${circumference}`}
                    strokeDashoffset={0}
                    strokeLinecap="round"
                    className="transition-all duration-500 ease-out cursor-pointer"
                    style={{
                      filter: isHovered ? `drop-shadow(0 0 8px ${color}A0)` : undefined,
                      opacity: hoveredIndex !== null && !isHovered ? 0.35 : 1
                    }}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => onItemClick && onItemClick(item)}
                  />
                )}

                {/* Expanded hover hit area */}
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={strokeWidth + 8}
                  strokeDasharray={`${maxTrackLength} ${circumference}`}
                  strokeDashoffset={0}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => onItemClick && onItemClick(item)}
                />
              </g>
            );
          })}
        </svg>

        {/* Center icon / total highlight */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center select-none pl-2">
          {hoveredIndex !== null && top5[hoveredIndex] ? (
            <>
              <span
                className="text-xl font-black font-mono tracking-tight animate-fadeIn"
                style={{ color: top5[hoveredIndex].fill || defaultColors[hoveredIndex % defaultColors.length] }}
              >
                {top5[hoveredIndex].count}
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-wider ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                {top5[hoveredIndex].pct}%
              </span>
            </>
          ) : (
            <>
              <span className={`text-xl font-black font-mono tracking-tight ${isLight ? "text-slate-900" : "text-white"}`}>
                {totalServers || top5.reduce((acc, c) => acc + c.count, 0)}
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-wider ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                SERVERS
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
