import React, { useState } from "react";

export interface RadialBarData {
  name: string;
  value: number;
  pct: number;
  color: string;
  key?: string;
}

export interface MultipleRadialBarChartProps {
  data: RadialBarData[];
  totalNodes?: number;
  overallHealthPct?: number;
  theme?: string;
  size?: number;
  onSliceClick?: (entry: RadialBarData) => void;
}

export const MultipleRadialBarChart: React.FC<MultipleRadialBarChartProps> = ({
  data,
  totalNodes,
  overallHealthPct = 100,
  theme = "dark",
  size = 190,
  onSliceClick
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Configuration for 3 concentric rings (Healthy, Warning, Down)
  // Outer to inner
  const ringConfigs = [
    { radius: 76, strokeWidth: 8 },
    { radius: 62, strokeWidth: 8 },
    { radius: 48, strokeWidth: 8 }
  ];

  const activeEntry = hoveredIndex !== null && data[hoveredIndex] ? data[hoveredIndex] : data[0];
  const isLight = theme === "light";
  const trackColor = isLight ? "#e2e8f0" : "rgba(255, 255, 255, 0.08)";

  const center = size / 2;

  return (
    <div className="relative flex items-center justify-center select-none" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="transform -rotate-90 transition-all duration-300 overflow-visible"
      >
        {data.slice(0, 3).map((entry, idx) => {
          const config = ringConfigs[idx] || { radius: 34 - idx * 10, strokeWidth: 8 };
          const radius = config.radius;
          const strokeWidth = config.strokeWidth;
          const circumference = 2 * Math.PI * radius;
          
          // Clamp percentage between 0 and 100
          const safePct = Math.min(100, Math.max(0, entry.pct || 0));
          const strokeDashoffset = circumference - (safePct / 100) * circumference;
          const isHovered = hoveredIndex === idx;

          return (
            <g key={entry.name || idx} className="transition-all duration-300">
              {/* Background Track Ring */}
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={trackColor}
                strokeWidth={strokeWidth}
                className="opacity-80"
              />

              {/* Progress Radial Arc */}
              {safePct > 0 && (
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={entry.color}
                  strokeWidth={isHovered ? strokeWidth + 2 : strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-500 ease-out cursor-pointer"
                  style={{
                    filter: isHovered ? `drop-shadow(0 0 6px ${entry.color}80)` : undefined,
                    opacity: hoveredIndex !== null && !isHovered ? 0.4 : 1
                  }}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => onSliceClick && onSliceClick(entry)}
                />
              )}

              {/* Hit area for easier hover even on 0% */}
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="transparent"
                strokeWidth={strokeWidth + 6}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => onSliceClick && onSliceClick(entry)}
              />
            </g>
          );
        })}
      </svg>

      {/* Center Label & Percentage (Rotating back to 0 deg) */}
      <div 
        className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center select-none"
      >
        <span 
          className="text-xs font-bold uppercase tracking-wider transition-colors duration-200"
          style={{ color: activeEntry ? activeEntry.color : "#10b981" }}
        >
          {activeEntry ? activeEntry.name : "Healthy"}
        </span>
        <span 
          className="text-2xl font-black font-mono tracking-tight transition-all duration-200 mt-0.5"
          style={{ color: isLight ? "#0f172a" : "#ffffff" }}
        >
          {activeEntry ? `${activeEntry.pct}%` : `${overallHealthPct}%`}
        </span>
        <span className="text-[9px] text-slate-400 font-mono mt-0.5">
          {activeEntry ? `${activeEntry.value} Nodes` : `${totalNodes} Nodes`}
        </span>
      </div>
    </div>
  );
};
