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

  // Palette matching ApexCharts Custom Angle & modern themes
  const defaultColors = [
    "#4338ca", // Indigo
    "#0ea5e9", // Sky Blue
    "#f59e0b", // Amber
    "#10b981", // Emerald
    "#ec4899"  // Pink
  ];

  // Concentric ring configurations (Outer to Inner)
  const ringConfigs = [
    { radius: 88, strokeWidth: 9 },
    { radius: 74, strokeWidth: 9 },
    { radius: 60, strokeWidth: 9 },
    { radius: 46, strokeWidth: 9 },
    { radius: 32, strokeWidth: 9 }
  ];

  const isLight = theme === "light";
  const trackColor = isLight ? "#e2e8f0" : "rgba(255, 255, 255, 0.07)";
  const size = 210;
  const center = size / 2;

  // 270 degree sweep (starts at 12 o'clock, sweeps clockwise to 9 o'clock)
  const sweepRatio = 0.75; // 270 / 360

  return (
    <div className="relative w-full h-[220px] flex items-center justify-center select-none overflow-hidden">
      {/* Left side: Legend Labels aligned like Image 2 */}
      <div className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 z-10 max-w-[160px]">
        {top5.map((item, idx) => {
          const color = item.fill || defaultColors[idx % defaultColors.length];
          const isHovered = hoveredIndex === idx;

          return (
            <div
              key={item.osName || idx}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={() => onItemClick && onItemClick(item)}
              className={`flex items-center gap-2 cursor-pointer transition-all duration-200 px-2 py-0.5 rounded-lg ${
                isHovered
                  ? "bg-slate-800/80 scale-105 shadow-md"
                  : "hover:bg-slate-800/40 opacity-90"
              }`}
              style={{
                opacity: hoveredIndex !== null && !isHovered ? 0.45 : 1
              }}
            >
              <div
                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm transition-transform"
                style={{
                  backgroundColor: color,
                  transform: isHovered ? "scale(1.3)" : "scale(1)"
                }}
              />
              <span
                className="text-xs font-semibold truncate transition-colors"
                style={{
                  color: isHovered ? "#ffffff" : isLight ? "#334155" : "#cbd5e1"
                }}
                title={`${item.osName}: ${item.count} Servers (${item.pct}%)`}
              >
                {item.osName}: <span className="font-mono font-bold" style={{ color }}>{item.count}</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Right side: Concentric Radial SVG Arc (270 Custom Angle) */}
      <div className="ml-auto mr-4 sm:mr-10 flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="transform -rotate-90 overflow-visible"
        >
          {top5.map((item, idx) => {
            const config = ringConfigs[idx] || { radius: 24, strokeWidth: 8 };
            const radius = config.radius;
            const strokeWidth = config.strokeWidth;
            const circumference = 2 * Math.PI * radius;
            const maxTrackLength = circumference * sweepRatio;
            const safePct = Math.min(100, Math.max(0, item.pct || 0));
            // Arc length proportional to pct within the 270 degree arc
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
                    strokeWidth={isHovered ? strokeWidth + 2.5 : strokeWidth}
                    strokeDasharray={`${activeArcLength} ${circumference}`}
                    strokeDashoffset={0}
                    strokeLinecap="round"
                    className="transition-all duration-500 ease-out cursor-pointer"
                    style={{
                      filter: isHovered ? `drop-shadow(0 0 6px ${color}90)` : undefined,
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
                  strokeWidth={strokeWidth + 6}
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
      </div>

      {/* Hover tooltip overlay */}
      {hoveredIndex !== null && top5[hoveredIndex] && (
        <div
          className="absolute bottom-2 right-4 bg-slate-900/95 border border-slate-700/80 px-3 py-1.5 rounded-xl shadow-2xl pointer-events-none z-20 text-xs font-mono flex items-center gap-2.5 animate-fadeIn"
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: top5[hoveredIndex].fill || defaultColors[hoveredIndex % defaultColors.length] }}
          />
          <span className="text-white font-bold">{top5[hoveredIndex].osName}:</span>
          <span className="text-emerald-400 font-extrabold">{top5[hoveredIndex].count} Servers</span>
          <span className="text-slate-400">({top5[hoveredIndex].pct}%)</span>
        </div>
      )}
    </div>
  );
};
