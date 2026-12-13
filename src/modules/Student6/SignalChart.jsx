import React, { useState, useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

/**
 * Graph-First SVG signal chart component for time series and autocorrelation plots.
 */
export default function SignalChart({
  title,
  xData,
  yData,
  color = '#7C3AED',
  strokeWidth = 2.6,
  xUnit = 's',
  xLabel = 'Time (s)',
  yLabel = 'Amplitude',
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
  legend = null,
  playheadNorm = null,
}) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [plotRef, { width, height }] = usePlotSize(480, 280);

  const padding = { top: 12, right: 14, bottom: 42, left: 50 };

  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const xMin = xData.length > 0 ? xData[0] : 0;
  const xMax = xData.length > 0 ? xData[xData.length - 1] : 1;

  const { yMin, yMax, yTicks } = useMemo(() => {
    let actualMin = 0;
    let actualMax = 0;

    for (let i = 0; i < yData.length; i++) {
      if (yData[i] < actualMin) actualMin = yData[i];
      if (yData[i] > actualMax) actualMax = yData[i];
    }

    if (actualMax > 0.85 && actualMax <= 1.05 && actualMin >= -0.35) {
      const minTick = actualMin < -0.12 ? -0.2 : 0.0;
      const computedMin = Math.min(minTick - 0.08, actualMin - 0.04);
      const computedMax = 1.06;
      const ticks = [];
      for (let v = minTick; v <= 1.001; v += 0.2) {
        ticks.push(Number(v.toFixed(1)));
      }
      return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
    }

    const span = Math.max(0.1, actualMax - actualMin);
    let computedMin = actualMin - span * 0.15;
    let computedMax = actualMax + span * 0.15;

    const totalSpan = computedMax - computedMin;
    const step = totalSpan <= 1.5 ? 0.25 : totalSpan <= 3 ? 0.5 : totalSpan <= 6 ? 1 : 2;

    computedMin = Math.floor(computedMin / step) * step;
    computedMax = Math.ceil(computedMax / step) * step;

    if (computedMin > 0) computedMin = 0;
    if (computedMax < 0) computedMax = 0;

    const ticks = [];
    for (let v = computedMin; v <= computedMax + 0.001; v += step) {
      ticks.push(Number(v.toFixed(2)));
    }

    return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
  }, [yData]);

  const getX = (val) => padding.left + ((val - xMin) / (xMax - xMin || 1)) * plotWidth;
  const getY = (val) => padding.top + (1 - (val - yMin) / (yMax - yMin || 1)) * plotHeight;
  const zeroY = getY(0);

  const xTicks = useMemo(() => {
    const span = xMax - xMin;
    if (span <= 0) return [xMin];

    if (Math.abs(xMin + xMax) < 1e-6 && xMax >= 20) {
      const half = Math.round(xMax);
      let step = 50;
      if (half <= 60) step = 25;
      else if (half <= 150) step = 50;
      else if (half <= 220) step = 100;
      else step = 150;

      const ticks = [0];
      for (let v = step; v <= half; v += step) {
        ticks.unshift(-v);
        ticks.push(v);
      }
      if (ticks[0] > -half) ticks.unshift(-half);
      if (ticks[ticks.length - 1] < half) ticks.push(half);
      return ticks;
    }

    if (span >= 40) {
      const rawStep = span / 4;
      const niceSteps = [10, 20, 25, 50, 100, 150, 200, 250, 500];
      const step = niceSteps.find((s) => s >= rawStep * 0.9) || Math.round(rawStep);
      const start = Math.ceil(xMin / step) * step;
      const ticks = [];
      for (let v = start; v <= xMax + 0.001; v += step) {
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

  const pathD = useMemo(() => {
    if (!xData.length || !yData.length) return '';
    return xData
      .map((x, i) => `${i === 0 ? 'M' : 'L'} ${getX(x).toFixed(1)} ${getY(yData[i]).toFixed(1)}`)
      .join(' ');
  }, [xData, yData, yMin, yMax, xMin, xMax, plotWidth, plotHeight, padding.left, padding.top]);

  const hoveredX = hoverIndex !== null && xData[hoverIndex] !== undefined ? xData[hoverIndex] : null;
  const hoveredY = hoverIndex !== null && yData[hoverIndex] !== undefined ? yData[hoverIndex] : null;

  let playX = null;
  let playY = null;
  if (typeof playheadNorm === 'number' && Number.isFinite(playheadNorm) && xData.length > 1) {
    const clamped = Math.max(0, Math.min(1, playheadNorm));
    const idx = Math.min(xData.length - 1, Math.max(0, Math.round(clamped * (xData.length - 1))));
    playX = getX(xData[idx]);
    playY = getY(yData[idx]);
  }

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={legend}
      headerMeta={
        hoveredX !== null && hoveredY !== null ? (
          <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums">
            {xMax - xMin >= 20 ? Math.round(hoveredX) : hoveredX.toFixed(2)} {xUnit} ·{' '}
            {hoveredY.toFixed(3)}
          </span>
        ) : null
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none block"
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
                  {Number.isInteger(Number((tickVal * 10).toFixed(4)))
                    ? tickVal.toFixed(1)
                    : tickVal.toFixed(2)}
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

          {/* Zero Horizontal Reference */}
          <line
            x1={padding.left}
            y1={zeroY}
            x2={width - padding.right}
            y2={zeroY}
            stroke="#CBD5E1"
            strokeDasharray="4 3"
            strokeWidth={1.2}
          />

          {/* Zero Vertical Lag Symmetry Reference */}
          {xMin < 0 && xMax > 0 && (
            <line
              x1={getX(0)}
              y1={padding.top}
              x2={getX(0)}
              y2={height - padding.bottom}
              stroke="#CBD5E1"
              strokeDasharray="4 3"
              strokeWidth={1.2}
            />
          )}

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

          {/* Crisp Waveform Path */}
          <path
            d={pathD}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Synchronized Red Dashed Playhead */}
          <SvgPlayhead
            x={playX}
            yTop={padding.top}
            yBottom={height - padding.bottom}
            cy={playY}
            visible={playX !== null}
          />

          {/* Interactive Hover Point & Vertical Guide */}
          {hoveredX !== null && hoveredY !== null && (
            <g pointerEvents="none">
              <line
                x1={getX(hoveredX)}
                y1={padding.top}
                x2={getX(hoveredX)}
                y2={height - padding.bottom}
                stroke="#64748B"
                strokeDasharray="3 3"
                strokeWidth={1.2}
              />
              <circle
                cx={getX(hoveredX)}
                cy={getY(hoveredY)}
                r={4.5}
                fill="#F8F9FC"
                stroke={color}
                strokeWidth={2.4}
              />
            </g>
          )}

          {/* Transparent Hover Hit Columns */}
          {xData.map((x, i) => (
            <rect
              key={`hit-${i}`}
              x={getX(x) - 4}
              y={padding.top}
              width={8}
              height={plotHeight}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoverIndex(i)}
            />
          ))}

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
