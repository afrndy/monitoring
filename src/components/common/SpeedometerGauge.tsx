import React from "react";

export interface SpeedometerGaugeProps {
  title: string;
  subtitle?: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  icon: React.ElementType;
  gradientId: string;
  normalRange?: string;
  statusText?: string;
  thresholds?: {
    warnMin?: number;
    warnMax?: number;
    critMin?: number;
    critMax?: number;
    defaultColor?: string;
  };
}

export function getZoneArcPath(cx: number, cy: number, r: number, min: number, max: number, fromVal: number, toVal: number) {
  const p1 = Math.min(Math.max((fromVal - min) / (max - min), 0), 1);
  const p2 = Math.min(Math.max((toVal - min) / (max - min), 0), 1);

  const angle1 = 180 - p1 * 180;
  const angle2 = 180 - p2 * 180;

  const rad1 = (angle1 * Math.PI) / 180;
  const rad2 = (angle2 * Math.PI) / 180;

  const x1 = cx + r * Math.cos(rad1);
  const y1 = cy - r * Math.sin(rad1);
  const x2 = cx + r * Math.cos(rad2);
  const y2 = cy - r * Math.sin(rad2);

  const largeArc = Math.abs(angle2 - angle1) > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

export const SpeedometerGauge = React.memo(function SpeedometerGauge({
  title,
  subtitle,
  value,
  min,
  max,
  unit,
  icon: Icon,
  gradientId,
  normalRange,
  statusText: customStatusText,
  thresholds
}: SpeedometerGaugeProps) {
  const clampedVal = Math.min(Math.max(value, min), max);
  const pct = (clampedVal - min) / (max - min);
  const currentAngle = 180 - pct * 180;
  const needleRad = (currentAngle * Math.PI) / 180;

  let statusText = customStatusText || "NORMAL";
  let statusStyle: React.CSSProperties = {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    color: "#10b981",
    border: "1px solid rgba(16, 185, 129, 0.35)",
  };
  let iconBoxStyle: React.CSSProperties = {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    border: "1px solid rgba(16, 185, 129, 0.3)",
  };
  let iconColor = "#10b981";
  let activeColor = "#10b981";

  if (customStatusText === "NOT CONNECTED" || customStatusText === "OFFLINE" || customStatusText === "-") {
    statusStyle = {
      backgroundColor: "rgba(100, 116, 139, 0.15)",
      color: "#94a3b8",
      border: "1px solid rgba(100, 116, 139, 0.3)",
    };
    iconBoxStyle = {
      backgroundColor: "rgba(100, 116, 139, 0.15)",
      border: "1px solid rgba(100, 116, 139, 0.25)",
    };
    iconColor = "#94a3b8";
    activeColor = "#64748b";
  } else if (!customStatusText && thresholds?.critMax !== undefined && clampedVal >= thresholds.critMax) {
    statusText = `BAHAYA (≥${thresholds.critMax}${unit})`;
    statusStyle = {
      backgroundColor: "rgba(239, 68, 68, 0.2)",
      color: "#ef4444",
      border: "1px solid rgba(239, 68, 68, 0.4)",
    };
    iconBoxStyle = {
      backgroundColor: "rgba(239, 68, 68, 0.15)",
      border: "1px solid rgba(239, 68, 68, 0.3)",
    };
    iconColor = "#ef4444";
    activeColor = "#ef4444";
  } else if (thresholds?.critMin !== undefined && clampedVal <= thresholds.critMin) {
    statusText = `BAHAYA (≤${thresholds.critMin}${unit})`;
    statusStyle = {
      backgroundColor: "rgba(239, 68, 68, 0.2)",
      color: "#ef4444",
      border: "1px solid rgba(239, 68, 68, 0.4)",
    };
    iconBoxStyle = {
      backgroundColor: "rgba(239, 68, 68, 0.15)",
      border: "1px solid rgba(239, 68, 68, 0.3)",
    };
    iconColor = "#ef4444";
    activeColor = "#ef4444";
  } else if (thresholds?.warnMax !== undefined && clampedVal >= thresholds.warnMax) {
    statusText = `PERINGATAN (${thresholds.warnMax}-${thresholds.critMax || max}${unit})`;
    statusStyle = {
      backgroundColor: "rgba(245, 158, 11, 0.2)",
      color: "#f59e0b",
      border: "1px solid rgba(245, 158, 11, 0.4)",
    };
    iconBoxStyle = {
      backgroundColor: "rgba(245, 158, 11, 0.15)",
      border: "1px solid rgba(245, 158, 11, 0.3)",
    };
    iconColor = "#f59e0b";
    activeColor = "#f59e0b";
  } else if (thresholds?.warnMin !== undefined && clampedVal <= thresholds.warnMin) {
    statusText = `PERINGATAN (≤${thresholds.warnMin}${unit})`;
    statusStyle = {
      backgroundColor: "rgba(245, 158, 11, 0.2)",
      color: "#f59e0b",
      border: "1px solid rgba(245, 158, 11, 0.4)",
    };
    iconBoxStyle = {
      backgroundColor: "rgba(245, 158, 11, 0.15)",
      border: "1px solid rgba(245, 158, 11, 0.3)",
    };
    iconColor = "#f59e0b";
    activeColor = "#f59e0b";
  }

  const cx = 100;
  const cy = 95;
  const r = 70;

  const startRad = Math.PI;
  const endRad = 0;

  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy - r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy - r * Math.sin(endRad);
  const bgArcPath = `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;

  const currentRad = (currentAngle * Math.PI) / 180;
  const px2 = cx + r * Math.cos(currentRad);
  const py2 = cy - r * Math.sin(currentRad);
  const valArcPath = `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${px2} ${py2}`;

  const needleLen = 56;
  const nx = cx + needleLen * Math.cos(needleRad);
  const ny = cy - needleLen * Math.sin(needleRad);

  const warnLimit = thresholds?.warnMax ?? (min + (max - min) * 0.7);
  const critLimit = thresholds?.critMax ?? (min + (max - min) * 0.85);

  const greenZonePath = getZoneArcPath(cx, cy, r, min, max, min, warnLimit);
  const yellowZonePath = getZoneArcPath(cx, cy, r, min, max, warnLimit, critLimit);
  const redZonePath = getZoneArcPath(cx, cy, r, min, max, critLimit, max);

  return (
    <div className="bg-[#141416] p-5 rounded-3xl border border-slate-800/80 flex flex-col justify-between items-center shadow-xl shadow-black/40 relative overflow-hidden group hover:border-slate-700/80 transition-all">
      <div className="w-full flex items-center justify-between border-b border-slate-800/60 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl" style={iconBoxStyle}>
            <Icon className="w-4 h-4" style={{ color: iconColor }} />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">{title}</h4>
            {subtitle && <p className="text-[10px] text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide" style={statusStyle}>
          {statusText}
        </span>
      </div>

      <div className="relative w-[220px] h-[130px] flex items-center justify-center my-3">
        <svg viewBox="0 0 200 120" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={activeColor} stopOpacity="0.6" />
              <stop offset="100%" stopColor={activeColor} />
            </linearGradient>
            <filter id={`${gradientId}-glow`} x1="-20%" y1="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Track Arc Base */}
          <path
            d={bgArcPath}
            fill="none"
            stroke="#1f2937"
            strokeWidth="14"
            strokeLinecap="round"
            className="speedometer-bg-arc"
          />

          {/* Threshold Zone 1: Normal (Green) */}
          <path
            d={greenZonePath}
            fill="none"
            stroke="#10b981"
            strokeWidth="14"
            strokeOpacity="0.25"
          />

          {/* Threshold Zone 2: Warning (Yellow / Amber) */}
          <path
            d={yellowZonePath}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="14"
            strokeOpacity="0.4"
          />

          {/* Threshold Zone 3: Critical (Red) */}
          <path
            d={redZonePath}
            fill="none"
            stroke="#ef4444"
            strokeWidth="14"
            strokeOpacity="0.4"
          />

          {/* Active Progress Arc */}
          {pct > 0 && (
            <path
              d={valArcPath}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="14"
              strokeLinecap="round"
              filter={`url(#${gradientId}-glow)`}
              className="transition-all duration-700 ease-out"
            />
          )}

          {/* Ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((tickPct, i) => {
            const tickAngle = 180 - tickPct * 180;
            const rad = (tickAngle * Math.PI) / 180;
            const tx1 = cx + (r - 11) * Math.cos(rad);
            const ty1 = cy - (r - 11) * Math.sin(rad);
            const tx2 = cx + (r - 17) * Math.cos(rad);
            const ty2 = cy - (r - 17) * Math.sin(rad);
            return (
              <line
                key={i}
                x1={tx1}
                y1={ty1}
                x2={tx2}
                y2={ty2}
                stroke="#475569"
                strokeWidth="1.5"
                className="speedometer-tick"
              />
            );
          })}

          {/* Needle Line */}
          <line
            x1={cx}
            y1={cy}
            x2={nx}
            y2={ny}
            stroke="#f8fafc"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="speedometer-needle transition-all duration-700 ease-out"
          />

          {/* Center Dot */}
          <circle cx={cx} cy={cy} r="7" fill="#0f172a" stroke={activeColor} strokeWidth="3" className="speedometer-center-dot-outer" />
          <circle cx={cx} cy={cy} r="3" fill="#ffffff" className="speedometer-center-dot-inner" />
        </svg>

        {/* Readout Text */}
        <div className="absolute bottom-0 text-center select-none">
          <span className="text-2xl font-black font-mono tracking-tight text-white drop-shadow-md">
            {value.toFixed(1)}
          </span>
          <span className="text-xs font-bold font-mono text-slate-400 ml-1">{unit}</span>
        </div>
      </div>

      <div className="w-full flex flex-col gap-2 pt-2 border-t border-slate-800/40">
        <div className="w-full flex justify-between items-center text-[10px] font-mono text-slate-400">
          <span>Min: {min}{unit}</span>
          {normalRange && <span className="text-slate-300 font-semibold">Ideal: {normalRange}</span>}
          <span>Max: {max}{unit}</span>
        </div>
      </div>
    </div>
  );
});
