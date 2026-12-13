import React, { useState, useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead, usePlayhead } from '../../components/platform/PlayheadContext.jsx';

export default function SignalPlot({
  title,
  data = [],
  color = '#7C3AED',
  yLabel = '',
  mode = 'discrete',
  selectedSample = null,
  onSelectSample = null,
  xRange = null,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
}) {
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const { playheadNorm, isPlaying } = usePlayhead();

  const isContinuous = mode === 'continuous';
  const varSymbol = isContinuous ? 't' : 'n';

  const [plotRef, { width, height }] = usePlotSize(460, 260);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const rawXMin = data.length > 0 ? data[0].n : -5;
  const rawXMax = data.length > 0 ? data[data.length - 1].n : 35;
  const activeXMin = xRange ? xRange[0] : rawXMin;
  const activeXMax = xRange ? xRange[1] : rawXMax;

  const visibleData = useMemo(
    () => data.filter((d) => d.n >= activeXMin - 0.5 && d.n <= activeXMax + 0.5),
    [data, activeXMin, activeXMax]
  );

  const { yMin, yMax, yTicks } = useMemo(() => {
    let actualMin = 0;
    let actualMax = 0;
    const source = visibleData.length > 0 ? visibleData : data;
    source.forEach((d) => {
      if (d.val < actualMin) actualMin = d.val;
      if (d.val > actualMax) actualMax = d.val;
    });

    let computedMin = Math.min(actualMin, -0.2);
    let computedMax = Math.max(actualMax, 1.1);
    computedMin = Math.floor(computedMin * 1.15 * 2) / 2;
    computedMax = Math.ceil(computedMax * 1.15 * 2) / 2;
    if (computedMin > 0) computedMin = 0;
    if (computedMax < 0) computedMax = 0;

    const span = computedMax - computedMin;
    const step = span <= 1.5 ? 0.5 : span <= 4 ? 1 : 2;
    const ticks = [];
    for (let v = computedMin; v <= computedMax + 0.001; v += step) {
      ticks.push(Number(v.toFixed(1)));
    }
    return { yMin: computedMin, yMax: computedMax, yTicks: ticks };
  }, [data, visibleData]);

  const getX = (n) =>
    padding.left + ((n - activeXMin) / Math.max(0.1, activeXMax - activeXMin)) * plotWidth;
  const getY = (val) =>
    padding.top + (1 - (val - yMin) / Math.max(0.1, yMax - yMin)) * plotHeight;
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

  const continuousPath = useMemo(() => {
    if (!data || data.length === 0) return '';
    const pts = data.filter((d) => d.n >= activeXMin - 1 && d.n <= activeXMax + 1);
    if (pts.length === 0) return '';
    const xSpan = Math.max(0.1, activeXMax - activeXMin);
    const ySpan = Math.max(0.1, yMax - yMin);
    return pts
      .map(
        (d, i) =>
          `${i === 0 ? 'M' : 'L'} ${(padding.left + ((d.n - activeXMin) / xSpan) * plotWidth).toFixed(1)} ${(
            padding.top +
            (1 - (d.val - yMin) / ySpan) * plotHeight
          ).toFixed(1)}`
      )
      .join(' ');
  }, [data, activeXMin, activeXMax, yMin, yMax, padding.left, padding.top, plotWidth, plotHeight]);

  const selectedPoint = useMemo(() => {
    if (selectedSample === null) return null;
    return data.find((d) => Math.abs(d.n - selectedSample) < (isContinuous ? 0.1 : 0.5));
  }, [data, selectedSample, isContinuous]);

  const playheadN = activeXMin + playheadNorm * (activeXMax - activeXMin);
  const playheadX = getX(playheadN);
  const playheadCy = useMemo(() => {
    if (!visibleData.length) return null;
    let nearest = visibleData[0];
    let minD = Math.abs(nearest.n - playheadN);
    for (let i = 1; i < visibleData.length; i += 1) {
      const d = Math.abs(visibleData[i].n - playheadN);
      if (d < minD) {
        minD = d;
        nearest = visibleData[i];
      }
    }
    return padding.top + (1 - (nearest.val - yMin) / Math.max(0.1, yMax - yMin)) * plotHeight;
  }, [visibleData, playheadN, yMin, yMax, padding.top, plotHeight]);

  const cleanClipId = `s3-clip-${title.replace(/[^a-zA-Z0-9]/g, '')}`;

  const legend = (
    <span className="inline-flex items-center gap-1.5 text-[#334155]">
      <span className="inline-block w-3 h-[2.5px] rounded-full" style={{ backgroundColor: color }} />
      <span>{yLabel || title}</span>
    </span>
  );

  const headerMeta = hoveredPoint ? (
    <span className="font-mono text-[12px] text-[#0F172A] font-medium tabular-nums">
      {varSymbol}={hoveredPoint.n.toFixed(isContinuous ? 1 : 0)} · {hoveredPoint.val.toFixed(2)}
    </span>
  ) : selectedPoint ? (
    <span className="font-mono text-[12px] text-[#6D28D9] font-medium tabular-nums">
      {varSymbol}={selectedSample}: {selectedPoint.val.toFixed(2)}
    </span>
  ) : null;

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
          onMouseLeave={() => setHoveredPoint(null)}
        >
        <defs>
          <clipPath id={cleanClipId}>
            <rect x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} />
          </clipPath>
        </defs>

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

        {selectedSample !== null && (
          <line
            x1={getX(selectedSample)}
            y1={padding.top}
            x2={getX(selectedSample)}
            y2={height - padding.bottom}
            stroke="#EA580C"
            strokeOpacity={0.75}
            strokeWidth={1.4}
            strokeDasharray="3 2"
          />
        )}

        <g clipPath={`url(#${cleanClipId})`}>
          <path
            d={continuousPath}
            fill="none"
            stroke={color}
            strokeWidth={2.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {selectedPoint && (
            <circle
              cx={getX(selectedPoint.n)}
              cy={getY(selectedPoint.val)}
              r={4.2}
              fill="#FFFFFF"
              stroke="#EA580C"
              strokeWidth={2.2}
            />
          )}
          {visibleData.map((d) => (
            <rect
              key={`track-${d.n}`}
              x={getX(d.n) - 4}
              y={padding.top}
              width={8}
              height={plotHeight}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredPoint(d)}
              onClick={() => onSelectSample && onSelectSample(Math.round(d.n))}
            />
          ))}
        </g>

        <SvgPlayhead
          x={playheadX}
          yTop={padding.top}
          yBottom={height - padding.bottom}
          cy={playheadCy}
          visible={isPlaying || playheadNorm > 0}
        />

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
