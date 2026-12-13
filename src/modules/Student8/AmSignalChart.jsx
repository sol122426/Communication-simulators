import React, { useState, useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

/**
 * Graph-First oscilloscope-style signal chart for AM signals.
 */
export default function AmSignalChart({
  title,
  timeArray,
  series = [],
  referenceLines = [],
  xUnit = 'ms',
  xLabel = 'Time t (ms)',
  yLabel = 'Voltage (V)',
  legend = [],
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
  wide = false,
  playheadNorm = null,
  playheadSeriesIndex = 0,
}) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [plotRef, { width, height }] = usePlotSize(wide ? 580 : 480, 280);

  const padding = { top: 12, right: 14, bottom: 42, left: 50 };

  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const numPoints = timeArray ? timeArray.length : 0;
  const xMin = numPoints > 0 ? timeArray[0] : 0;
  const xMax = numPoints > 0 ? timeArray[numPoints - 1] : 1;

  const { yMin, yMax, yTicks } = useMemo(() => {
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

    const peak = Math.max(0.6, Math.max(Math.abs(minVal), Math.abs(maxVal)));
    const headroom = peak * 1.15;
    const step = headroom <= 1.4 ? 0.5 : headroom <= 3.2 ? 1.0 : 1.5;

    const computedMax = Math.ceil(headroom / step) * step;
    const computedMin = -computedMax;

    const ticks = [];
    for (let v = computedMin; v <= computedMax + 0.001; v += step) {
      ticks.push(Number(v.toFixed(1)));
    }

    return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
  }, [series, referenceLines]);

  const getX = (t) => padding.left + ((t - xMin) / (xMax - xMin || 1)) * plotWidth;
  const getY = (v) => padding.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotHeight;
  const zeroY = getY(0);

  const xTicks = useMemo(() => {
    const span = xMax - xMin;
    if (span >= 40) {
      const rawStep = span / 4;
      const niceSteps = [25, 50, 100, 150, 200];
      const step = niceSteps.find((s) => s >= rawStep * 0.9) || Math.round(rawStep);
      const ticks = [];
      for (let v = Math.ceil(xMin / step) * step; v <= xMax + 0.001; v += step) {
        ticks.push(Math.round(v));
      }
      return ticks;
    }
    const ticks = [];
    const count = 4;
    const step = span / count;
    for (let i = 0; i <= count; i++) {
      ticks.push(Number((xMin + i * step).toFixed(2)));
    }
    return ticks;
  }, [xMin, xMax]);

  const paths = useMemo(() => {
    if (!timeArray || numPoints === 0) return [];

    return series.map((s) => {
      if (!s.data || s.data.length === 0) return { ...s, d: '', areaD: '' };

      const step = Math.max(1, Math.floor(s.data.length / 450));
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

      const lineD = pts.join(' ');
      let areaD = '';
      if (s.fillArea) {
        areaD = `${lineD} L ${getX(xMax).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(xMin).toFixed(1)} ${zeroY.toFixed(1)} Z`;
      }

      return {
        ...s,
        d: lineD,
        areaD,
      };
    });
  }, [series, timeArray, numPoints, xMin, xMax, yMin, yMax, zeroY, plotWidth, plotHeight, padding.left, padding.top]);

  const hoveredTime =
    hoverIndex !== null && timeArray && timeArray[hoverIndex] !== undefined
      ? timeArray[hoverIndex]
      : null;

  let playX = null;
  let playY = null;
  if (typeof playheadNorm === 'number' && Number.isFinite(playheadNorm) && numPoints > 1) {
    const clamped = Math.max(0, Math.min(1, playheadNorm));
    const idx = Math.min(numPoints - 1, Math.max(0, Math.round(clamped * (numPoints - 1))));
    playX = getX(timeArray[idx]);
    const trackSeries = series[playheadSeriesIndex] || series[0];
    if (trackSeries?.data && trackSeries.data[idx] !== undefined) {
      playY = getY(trackSeries.data[idx]);
    }
  }

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={
        legend.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
            {legend.map((item) => (
              <div key={item.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-4 inline-block rounded-full"
                  style={{
                    height: item.dashed ? '0px' : '2.5px',
                    backgroundColor: item.dashed ? 'transparent' : item.color,
                    borderTop: item.dashed ? `2px dashed ${item.color}` : 'none',
                  }}
                />
                <span className="text-[#334155] font-mono font-medium">{item.label}</span>
              </div>
            ))}
          </div>
        ) : null
      }
      headerMeta={
        hoveredTime !== null ? (
          <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums">
            t = {hoveredTime.toFixed(1)} {xUnit}
          </span>
        ) : null
      }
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
                  className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {tickVal.toFixed(1)}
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
                  className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {xMax - xMin >= 20 ? Math.round(tickVal) : tickVal.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Zero Voltage Axis Reference */}
          <line
            x1={padding.left}
            y1={zeroY}
            x2={width - padding.right}
            y2={zeroY}
            stroke="#CBD5E1"
            strokeDasharray="4 3"
            strokeWidth={1.2}
          />

          {/* L-Frame Axes */}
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

          {/* Series Lines */}
          {paths.map((p, idx) => (
            <path
              key={p.name || idx}
              d={p.d}
              fill="none"
              stroke={p.color}
              strokeWidth={p.strokeWidth ? Math.max(2.0, p.strokeWidth) : 2.6}
              strokeDasharray={p.strokeDasharray}
              strokeOpacity={p.opacity || 1}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Reference Lines */}
          {referenceLines.map((ref) => {
            const yPos = getY(ref.value);
            const labelY = yPos - padding.top < 14 ? yPos + 13 : yPos - 4;
            return (
              <g key={ref.label}>
                <line
                  x1={padding.left}
                  y1={yPos}
                  x2={width - padding.right}
                  y2={yPos}
                  stroke={ref.color}
                  strokeDasharray="4 3"
                  strokeWidth={1.5}
                  strokeOpacity={0.9}
                />
                <text
                  x={width - padding.right - 4}
                  y={labelY}
                  textAnchor="end"
                  paintOrder="stroke"
                  stroke="#F8F9FC"
                  strokeWidth={3}
                  className="text-[12px] font-mono font-medium"
                  fill={ref.color}
                >
                  {ref.label}
                </text>
              </g>
            );
          })}

          {/* Synchronized Red Dashed Playhead */}
          <SvgPlayhead
            x={playX}
            yTop={padding.top}
            yBottom={height - padding.bottom}
            cy={playY}
            visible={playX !== null}
          />

          {/* Interactive Hover Line */}
          {hoveredTime !== null && (
            <line
              x1={getX(hoveredTime)}
              y1={padding.top}
              x2={getX(hoveredTime)}
              y2={height - padding.bottom}
              stroke="#64748B"
              strokeDasharray="3 3"
              strokeWidth={1.2}
              pointerEvents="none"
            />
          )}

          {/* Transparent Hover Hit Columns */}
          {timeArray &&
            timeArray.length > 0 &&
            Array.from({ length: 30 }).map((_, i) => {
              const frac = i / 29;
              const idx = Math.min(timeArray.length - 1, Math.floor(frac * timeArray.length));
              const xVal = timeArray[idx];
              return (
                <rect
                  key={`hit-${i}`}
                  x={getX(xVal) - plotWidth / 60}
                  y={padding.top}
                  width={plotWidth / 30}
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
            x={12}
            y={padding.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${padding.top + plotHeight / 2})`}
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            {yLabel}
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
