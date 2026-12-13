import React, { useState, useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

/**
 * Clean synchronized oscilloscope-style chart for Module 3 (FM & PM).
 * Graph-First compliant: white plot stage, #E2E8F0 grid, #0F172A axes,
 * 3px waveforms, floating top-left chip, and synchronized red playhead.
 */
export default function FmChart({
  title,
  timeArray,
  series = [],
  referenceLines = [],
  fixedYRange = null, // optional { min, max, step }
  xLabel = 'Time t (s)',
  yLabel = 'Amplitude (V)',
  legend = [],
  height: propHeight = 275,
  wide = false,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
  playheadNorm = null,
  playheadSeriesIndex = 0,
  headerMeta = null,
}) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [plotRef, { width, height }] = usePlotSize(wide ? 640 : 480, propHeight || 275);

  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const numPoints = timeArray ? timeArray.length : 0;
  const xMin = numPoints > 0 ? timeArray[0] : 0;
  const xMax = numPoints > 0 ? timeArray[numPoints - 1] : 1;

  const { yMin, yMax, yTicks } = useMemo(() => {
    if (fixedYRange) {
      const { min, max, step } = fixedYRange;
      const ticks = [];
      for (let v = min; v <= max + 1e-6; v += step) {
        ticks.push(Number(v.toFixed(1)));
      }
      return { yMin: min, yMax: max, yTicks: ticks };
    }

    let minVal = 0;
    let maxVal = 0;

    series.forEach((s) => {
      if (!s.data) return;
      for (let i = 0; i < s.data.length; i++) {
        if (s.data[i] < minVal) minVal = s.data[i];
        if (s.data[i] > maxVal) maxVal = s.data[i];
      }
    });

    referenceLines.forEach((ref) => {
      if (ref.value < minVal) minVal = ref.value;
      if (ref.value > maxVal) maxVal = ref.value;
    });

    const span = Math.max(0.6, maxVal - minVal);
    // Use non-negative or symmetric range cleanly
    if (minVal >= 0 && referenceLines.every((r) => r.value >= 0)) {
      const topPad = maxVal + span * 0.14;
      const bottomPad = Math.max(0, minVal - span * 0.14);
      const rawStep = (topPad - bottomPad) / 4;
      const step = rawStep <= 0.5 ? 0.5 : rawStep <= 1 ? 1 : rawStep <= 2 ? 2 : Math.ceil(rawStep);
      const cMin = Math.floor(bottomPad / step) * step;
      const cMax = Math.ceil(topPad / step) * step;
      const ticks = [];
      for (let v = cMin; v <= cMax + 0.001; v += step) {
        ticks.push(Number(v.toFixed(1)));
      }
      return { yMin: cMin, yMax: cMax, yTicks: ticks };
    }

    const peak = Math.max(0.6, Math.max(Math.abs(minVal), Math.abs(maxVal)));
    const headroom = peak * 1.15;
    const step = headroom <= 1.4 ? 0.5 : headroom <= 3.2 ? 1.0 : headroom <= 8 ? 2.0 : 5.0;

    const computedMax = Math.ceil(headroom / step) * step;
    const computedMin = -computedMax;

    const ticks = [];
    for (let v = computedMin; v <= computedMax + 0.001; v += step) {
      ticks.push(Number(v.toFixed(1)));
    }

    return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
  }, [series, referenceLines, fixedYRange]);

  const getX = (t) => padding.left + ((t - xMin) / (xMax - xMin || 1)) * plotWidth;
  const getY = (v) => padding.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotHeight;
  const zeroY = getY(0);
  const showZeroLine = zeroY >= padding.top && zeroY <= height - padding.bottom;

  const xTicks = useMemo(() => {
    const ticks = [];
    const count = wide || width >= 620 ? 6 : 4;
    const step = (xMax - xMin) / count;
    for (let i = 0; i <= count; i++) {
      ticks.push(Number((xMin + i * step).toFixed(2)));
    }
    return ticks;
  }, [xMin, xMax, wide, width]);

  const paths = useMemo(() => {
    if (!timeArray || numPoints === 0) return [];
    return series.map((s) => {
      if (!s.data || s.data.length === 0) return { ...s, d: '' };
      const step = Math.max(1, Math.floor(s.data.length / (wide || width >= 620 ? 660 : 520)));
      const pts = [];
      for (let i = 0; i < s.data.length; i += step) {
        const x = getX(timeArray[i]);
        const y = getY(s.data[i]);
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      if ((s.data.length - 1) % step !== 0) {
        const lastIdx = s.data.length - 1;
        pts.push(`L ${getX(timeArray[lastIdx]).toFixed(1)} ${getY(s.data[lastIdx]).toFixed(1)}`);
      }
      return {
        ...s,
        d: pts.join(' '),
      };
    });
  }, [series, timeArray, numPoints, xMin, xMax, yMin, yMax, wide, width, plotWidth, plotHeight, padding.left, padding.top]);

  const hoveredTime =
    hoverIndex !== null && timeArray && timeArray[hoverIndex] !== undefined
      ? timeArray[hoverIndex]
      : null;

  const hoveredVal =
    hoverIndex !== null && series[0]?.data && series[0].data[hoverIndex] !== undefined
      ? series[0].data[hoverIndex]
      : null;

  // Synchronized playhead coordinates
  let playheadX = null;
  let playheadCy = null;
  if (playheadNorm !== null && Number.isFinite(playheadNorm) && numPoints > 1) {
    const clampedNorm = Math.max(0, Math.min(1, playheadNorm));
    const idx = Math.min(numPoints - 1, Math.floor(clampedNorm * (numPoints - 1)));
    playheadX = getX(timeArray[idx]);
    const trackSeries = series[playheadSeriesIndex] || series[0];
    if (trackSeries?.data && trackSeries.data[idx] !== undefined) {
      playheadCy = getY(trackSeries.data[idx]);
    }
  }

  const compactLegend =
    legend.length > 0 ? (
      <div className="flex items-center gap-3 flex-wrap">
        {legend.map((item) => {
          const swatchColor = item.color;
          return (
            <div key={item.label} className="flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3.5 h-[2.5px] inline-block rounded-full"
                style={{
                  backgroundColor: item.dashed ? 'transparent' : swatchColor,
                  borderTop: item.dashed ? `2.5px dashed ${swatchColor}` : 'none',
                }}
              />
              <span className="font-mono font-medium text-[12px] text-[#334155]">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    ) : null;

  const combinedMeta =
    hoveredTime !== null && hoveredVal !== null ? (
      <span className="font-mono text-[12px] font-semibold text-[#7C3AED] tabular-nums">
        t={hoveredTime.toFixed(2)}s · {hoveredVal.toFixed(2)}
      </span>
    ) : (
      headerMeta
    );

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={compactLegend}
      headerMeta={combinedMeta}
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none font-sans block"
          onMouseLeave={() => setHoverIndex(null)}
        >
          {/* Y Gridlines & Ticks */}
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
                  strokeWidth={1}
                />
                <text
                  x={padding.left - 8}
                  y={yPos + 4}
                  textAnchor="end"
                  className="text-[12px] font-mono font-medium fill-[#475569]"
                >
                  {Number.isInteger(tickVal) ? tickVal : tickVal.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* X Gridlines & Ticks */}
          {xTicks.map((tickVal) => {
            const xPos = getX(tickVal);
            return (
              <g key={`x-${tickVal}`}>
                <line
                  x1={xPos}
                  y1={padding.top}
                  x2={xPos}
                  y2={height - padding.bottom}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={xPos}
                  y={height - padding.bottom + 17}
                  textAnchor="middle"
                  className="text-[12px] font-mono font-medium fill-[#475569]"
                >
                  {tickVal.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Zero Line */}
          {showZeroLine && (
            <line
              x1={padding.left}
              y1={zeroY}
              x2={width - padding.right}
              y2={zeroY}
              stroke="#CBD5E1"
              strokeDasharray="4 3"
              strokeWidth={1.2}
            />
          )}

          {/* Axes */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={height - padding.bottom}
            stroke="#64748B"
            strokeWidth={1.6}
          />
          <line
            x1={padding.left}
            y1={height - padding.bottom}
            x2={width - padding.right}
            y2={height - padding.bottom}
            stroke="#64748B"
            strokeWidth={1.6}
          />

          {/* Reference Lines (e.g. ±Ac or fc) */}
          {referenceLines.map((ref) => {
            const yPos = getY(ref.value);
            if (yPos < padding.top - 4 || yPos > height - padding.bottom + 4) return null;
            const labelY = yPos - padding.top < 14 ? yPos + 13 : yPos - 4;
            return (
              <g key={ref.label}>
                <line
                  x1={padding.left}
                  y1={yPos}
                  x2={width - padding.right}
                  y2={yPos}
                  stroke={ref.color}
                  strokeDasharray={ref.dashed === false ? undefined : '5 3'}
                  strokeWidth={1.5}
                  strokeOpacity={0.9}
                />
                <text
                  x={width - padding.right - 4}
                  y={labelY}
                  textAnchor="end"
                  className="text-[12px] font-mono font-medium"
                  fill={ref.color}
                  stroke="#F8F9FC"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {ref.label}
                </text>
              </g>
            );
          })}

          {/* Signal Traces */}
          {paths.map((p, idx) => (
            <path
              key={p.name || idx}
              d={p.d}
              fill="none"
              stroke={p.color}
              strokeWidth={p.strokeWidth || 2.8}
              strokeDasharray={p.strokeDasharray}
              strokeOpacity={p.opacity || 1}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Synchronized Red Playhead */}
          {playheadX !== null && (
            <SvgPlayhead
              x={playheadX}
              yTop={padding.top}
              yBottom={height - padding.bottom}
              cy={playheadCy}
            />
          )}

          {/* Interactive Hover Cursor */}
          {hoveredTime !== null && (
            <line
              x1={getX(hoveredTime)}
              y1={padding.top}
              x2={getX(hoveredTime)}
              y2={height - padding.bottom}
              stroke="#64748B"
              strokeDasharray="3 3"
              strokeWidth={1.25}
              pointerEvents="none"
            />
          )}

          {/* Hover Hit Areas */}
          {timeArray &&
            timeArray.length > 0 &&
            Array.from({ length: 32 }).map((_, i) => {
              const frac = i / 31;
              const idx = Math.min(timeArray.length - 1, Math.floor(frac * timeArray.length));
              const xVal = timeArray[idx];
              return (
                <rect
                  key={`hit-${i}`}
                  x={getX(xVal) - plotWidth / 64}
                  y={padding.top}
                  width={plotWidth / 32}
                  height={plotHeight}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIndex(idx)}
                />
              );
            })}

          {/* Axis Labels */}
          <text
            x={(padding.left + width - padding.right) / 2}
            y={height - 7}
            textAnchor="middle"
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            {xLabel}
          </text>
          <text
            x={13}
            y={padding.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${padding.top + plotHeight / 2})`}
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            {yLabel}
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
