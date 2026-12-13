import React, { useMemo, useState } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';

/**
 * Multi-series Signal Comparison Plot for Module 1.3 Property Tests.
 */
export default function ComparisonSignalPlot({
  title,
  series = [],
  xRange = [-5, 35],
  yLabel = 'Amplitude',
  mode = 'discrete',
  shadedZones = [],
  horizontalBounds = [],
  verticalMarker = null,
  headerMetaExtra = null,
  minHeightClass = 'h-[315px] sm:h-[345px] lg:h-[375px]',
}) {
  const [hoveredN, setHoveredN] = useState(null);
  const isContinuous = mode === 'continuous';
  const varSymbol = isContinuous ? 't' : 'n';

  const [plotRef, { width, height }] = usePlotSize(520, 290);
  const padding = { top: 14, right: 14, bottom: 42, left: 50 };
  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const activeXMin = xRange[0];
  const activeXMax = xRange[1];

  const { yMin, yMax, yTicks } = useMemo(() => {
    let actualMin = 0;
    let actualMax = 0;

    series.forEach((s) => {
      (s.data || []).forEach((d) => {
        if (d.n >= activeXMin - 0.5 && d.n <= activeXMax + 0.5) {
          if (d.val < actualMin) actualMin = d.val;
          if (d.val > actualMax) actualMax = d.val;
        }
      });
    });

    horizontalBounds.forEach((b) => {
      if (b.val < actualMin) actualMin = b.val;
      if (b.val > actualMax) actualMax = b.val;
    });

    const clampMax = Math.min(40, Math.max(actualMax, 1.1));
    const clampMin = Math.max(-40, Math.min(actualMin, -0.2));

    let computedMin = Math.floor(clampMin * 1.15 * 2) / 2;
    let computedMax = Math.ceil(clampMax * 1.15 * 2) / 2;
    if (computedMin > 0) computedMin = 0;
    if (computedMax < 0) computedMax = 0;

    const span = Math.max(0.5, computedMax - computedMin);
    const step = span <= 2 ? 0.5 : span <= 6 ? 1 : span <= 14 ? 2 : span <= 28 ? 5 : 10;
    const ticks = [];
    for (let v = computedMin; v <= computedMax + 0.001; v += step) {
      ticks.push(Number(v.toFixed(1)));
    }
    return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
  }, [series, horizontalBounds, activeXMin, activeXMax]);

  const getX = (n) =>
    padding.left + ((n - activeXMin) / Math.max(0.1, activeXMax - activeXMin)) * plotWidth;
  const getY = (val) => {
    const clamped = Math.max(yMin - 2, Math.min(yMax + 2, val));
    return padding.top + (1 - (clamped - yMin) / Math.max(0.1, yMax - yMin)) * plotHeight;
  };
  const zeroY = getY(0);

  const xTicks = useMemo(() => {
    const ticks = [];
    const span = activeXMax - activeXMin;
    const step = span > 25 ? 10 : span > 10 ? 5 : 2;
    const start = Math.ceil(activeXMin / step) * step;
    for (let n = start; n <= activeXMax; n += step) {
      ticks.push(Number(n.toFixed(0)));
    }
    return ticks;
  }, [activeXMin, activeXMax]);

  const clipId = `cmp-clip-${title.replace(/[^a-zA-Z0-9]/g, '')}`;
  const primarySeries = series[0]?.data || [];

  const legend = (
    <div className="flex flex-wrap items-center gap-3">
      {series.map((s) => (
        <span key={s.label} className="inline-flex items-center gap-1.5 text-[12px] font-sans font-medium text-[#334155]">
          <span
            className="inline-block w-3 h-[2.5px] rounded-full"
            style={{
              backgroundColor: s.dashed ? 'transparent' : s.color,
              borderTop: s.dashed ? `2px dashed ${s.color}` : 'none',
            }}
          />
          <span>{s.label}</span>
        </span>
      ))}
    </div>
  );

  const headerMeta = (
    <span className="font-mono text-[12px] font-medium text-[#334155] tabular-nums">
      {hoveredN !== null
        ? series
            .map((s) => {
              const pt = (s.data || []).find((d) => Math.abs(d.n - hoveredN) < 0.25);
              return pt ? `${s.shortLabel || s.label}: ${pt.val.toFixed(2)}` : null;
            })
            .filter(Boolean)
            .join(' · ') + ` (${varSymbol}=${hoveredN})`
        : headerMetaExtra}
    </span>
  );

  return (
    <ChartBox
      title={title}
      legend={legend}
      headerMeta={headerMeta}
      minHeightClass={minHeightClass}
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none block"
          onMouseLeave={() => setHoveredN(null)}
        >
        <defs>
          <clipPath id={clipId}>
            <rect x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {shadedZones.map((zone, idx) => {
            const x1Px = getX(Math.max(activeXMin, zone.x1));
            const x2Px = getX(Math.min(activeXMax, zone.x2));
            if (x2Px <= x1Px) return null;
            return (
              <g key={`zone-${idx}`}>
                <rect
                  x={x1Px}
                  y={padding.top}
                  width={x2Px - x1Px}
                  height={plotHeight}
                  fill={zone.fill || 'rgba(190, 18, 60, 0.08)'}
                />
                {zone.label && (
                  <text
                    x={(x1Px + x2Px) / 2}
                    y={padding.top + 13}
                    textAnchor="middle"
                    fill={zone.textColor || '#9F1239'}
                    className="text-[11.5px] font-mono font-semibold"
                  >
                    {zone.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {yTicks.map((tickVal) => {
          const yPos = getY(tickVal);
          return (
            <g key={`y-${tickVal}`}>
              <line
                x1={padding.left}
                y1={yPos}
                x2={width - padding.right}
                y2={yPos}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={padding.left - 8}
                y={yPos + 4}
                textAnchor="end"
                fill="#475569"
                className="text-[12px] font-mono font-medium tabular-nums"
              >
                {tickVal.toFixed(1)}
              </text>
            </g>
          );
        })}

        {xTicks.map((tickVal) => {
          const xPos = getX(tickVal);
          if (xPos < padding.left - 1 || xPos > width - padding.right + 1) return null;
          return (
            <g key={`x-${tickVal}`}>
              <line
                x1={xPos}
                y1={padding.top}
                x2={xPos}
                y2={height - padding.bottom}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={xPos}
                y={height - padding.bottom + 17}
                textAnchor="middle"
                fill="#475569"
                className="text-[12px] font-mono font-medium tabular-nums"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={height - padding.bottom}
          stroke="#64748B"
          strokeWidth={1.5}
        />
        <line
          x1={padding.left}
          y1={height - padding.bottom}
          x2={width - padding.right}
          y2={height - padding.bottom}
          stroke="#64748B"
          strokeWidth={1.5}
        />
        <line
          x1={padding.left}
          y1={zeroY}
          x2={width - padding.right}
          y2={zeroY}
          stroke="#94A3B8"
          strokeWidth={1}
        />

        <g clipPath={`url(#${clipId})`}>
          {horizontalBounds.map((b, idx) => {
            const yPos = getY(b.val);
            return (
              <g key={`bound-${idx}`}>
                <line
                  x1={padding.left}
                  y1={yPos}
                  x2={width - padding.right}
                  y2={yPos}
                  stroke={b.color || '#EA580C'}
                  strokeWidth={1.2}
                  strokeDasharray="5 3"
                />
                {b.label && (
                  <text
                    x={width - padding.right - 4}
                    y={yPos - 4}
                    textAnchor="end"
                    fill={b.color || '#EA580C'}
                    stroke="#F8F9FC"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                    className="text-[11.5px] font-mono font-semibold"
                  >
                    {b.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {verticalMarker && (
          <g>
            <line
              x1={getX(verticalMarker.x)}
              y1={padding.top}
              x2={getX(verticalMarker.x)}
              y2={height - padding.bottom}
              stroke={verticalMarker.color || '#EA580C'}
              strokeWidth={1.4}
              strokeDasharray="4 2"
            />
            {verticalMarker.label && (
              <text
                x={getX(verticalMarker.x) + 4}
                y={padding.top + 28}
                fill={verticalMarker.color || '#EA580C'}
                stroke="#F8F9FC"
                strokeWidth={2.5}
                paintOrder="stroke"
                className="text-[11.5px] font-mono font-bold"
              >
                {verticalMarker.label}
              </text>
            )}
          </g>
        )}

        <g clipPath={`url(#${clipId})`}>
          {series.map((s, sIdx) => {
            const visible = (s.data || []).filter(
              (d) => d.n >= activeXMin - 0.5 && d.n <= activeXMax + 0.5
            );
            const pathD = visible
              .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(d.n).toFixed(1)} ${getY(d.val).toFixed(1)}`)
              .join(' ');
            return (
              <path
                key={`series-line-${sIdx}`}
                d={pathD}
                fill="none"
                stroke={s.color}
                strokeOpacity={s.opacity ?? 1}
                strokeWidth={s.width ?? 2.7}
                strokeDasharray={s.dashed ? '5 3' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

          {primarySeries
            .filter((d) => d.n >= activeXMin && d.n <= activeXMax)
            .map((d) => (
              <rect
                key={`hover-${d.n}`}
                x={getX(d.n) - 5}
                y={padding.top}
                width={10}
                height={plotHeight}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredN(d.n)}
              />
            ))}
        </g>

        <text
          x={(padding.left + width - padding.right) / 2}
          y={height - 7}
          textAnchor="middle"
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          {isContinuous ? 'Time t' : 'Sample n'}
        </text>
        <text
          x={13}
          y={padding.top + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${padding.top + plotHeight / 2})`}
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          {yLabel}
        </text>
        </svg>
      </div>
    </ChartBox>
  );
}
