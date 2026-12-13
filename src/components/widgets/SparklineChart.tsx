import React, { useId, useMemo, useState } from "react";
import { ChartPoint } from "../../types/config";
import { formatPrice } from "../../utils/formatters";

interface SparklineChartProps {
  points: ChartPoint[];
  minIndex: number;
  maxIndex: number;
  firstTimeLabel: string;
  lastTimeLabel: string;
  color: string;
  decimals: number;
  currency: string;
  height?: number;
}

export const SparklineChart: React.FC<SparklineChartProps> = ({
  points,
  minIndex,
  maxIndex,
  firstTimeLabel,
  lastTimeLabel,
  color,
  decimals,
  currency,
  height = 84,
}) => {
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 300;
  const padTop = 6;
  const padBottom = 4;

  const geometry = useMemo(() => {
    if (!points || points.length < 2) return null;

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const p of points) {
      if (p.value < minVal) minVal = p.value;
      if (p.value > maxVal) maxVal = p.value;
    }
    const span = maxVal - minVal || 1;
    const usableH = height - padTop - padBottom;

    const coords = points.map((p, i) => {
      const x = (i / (points.length - 1)) * width;
      const y = padTop + usableH - ((p.value - minVal) / span) * usableH;
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(" ");

    const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
    const minCoord = coords[Math.min(minIndex, coords.length - 1)];
    const maxCoord = coords[Math.min(maxIndex, coords.length - 1)];

    return { coords, linePath, areaPath, minCoord, maxCoord };
  }, [points, minIndex, maxIndex, height]);

  if (!geometry) {
    return <div className="sparkline-empty" style={{ height }} />;
  }

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (geometry.coords.length - 1));
    setHoverIdx(idx);
  };

  const hovered = hoverIdx !== null ? geometry.coords[hoverIdx] : null;
  const hoveredTime = hovered
    ? new Date(hovered.point.timestamp * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="sparkline-wrap" style={{ height }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="sparkline-svg"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.06" />
          </linearGradient>
        </defs>

        <path d={geometry.areaPath} fill={`url(#${gradId})`} />
        <path
          d={geometry.linePath}
          fill="none"
          stroke={color}
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />

        {/* Crisp white markers at max & min peaks, matching reference screenshot */}
        {geometry.maxCoord && (
          <circle cx={geometry.maxCoord.x} cy={geometry.maxCoord.y} r="2.8" fill="#ffffff" />
        )}
        {geometry.minCoord && (
          <circle cx={geometry.minCoord.x} cy={geometry.minCoord.y} r="2.8" fill="#ffffff" />
        )}

        {hovered && (
          <>
            <line
              x1={hovered.x}
              x2={hovered.x}
              y1={0}
              y2={height}
              stroke="rgba(255,255,255,0.28)"
              strokeDasharray="2 2"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={hovered.x}
              cy={hovered.y}
              r="3.2"
              fill={color}
              stroke="#ffffff"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
      </svg>

      {firstTimeLabel && (
        <span className="sparkline-time sparkline-time--left">{firstTimeLabel}</span>
      )}
      {lastTimeLabel && (
        <span className="sparkline-time sparkline-time--right">{lastTimeLabel}</span>
      )}

      {hovered && (
        <div
          className="sparkline-tooltip"
          style={{
            left: hovered.x > width * 0.58 ? "8px" : undefined,
            right: hovered.x <= width * 0.58 ? "8px" : undefined,
          }}
        >
          <span>
            {formatPrice(hovered.point.value, decimals)} {currency}
          </span>
          <span className="sparkline-tooltip__time">{hoveredTime}</span>
        </div>
      )}
    </div>
  );
};
