import React, { useState, useMemo, useRef, useCallback } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

function computeYScale(values, minFloor = -0.5, maxCeil = 1.2) {
  let actualMin = 0;
  let actualMax = 0;

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v < actualMin) actualMin = v;
    if (v > actualMax) actualMax = v;
  }

  let low = Math.min(actualMin * 1.18, minFloor);
  let high = Math.max(actualMax * 1.18, maxCeil);

  if (low > -0.1 && actualMin >= 0) low = -0.25;
  if (high < 0.25) high = 1.0;

  const rawSpan = high - low;
  const step =
    rawSpan <= 1.6
      ? 0.5
      : rawSpan <= 3.2
      ? 1.0
      : rawSpan <= 7
      ? 2.0
      : rawSpan <= 14
      ? 3.0
      : 5.0;

  const yMin = Math.floor(low / step) * step;
  const yMax = Math.ceil(high / step) * step;

  const ticks = [];
  for (let v = yMin; v <= yMax + 1e-6; v += step) {
    ticks.push(Number(v.toFixed(2)));
  }

  return { yMin, yMax, yTicks: ticks, step };
}

function ContinuousImpulsePeak({ xCenter, getX, getY, zeroY, tVal, weight, color, label, dashed = false, yTopBound, yBottomBound }) {
  const sigma = 0.22;
  const halfSpan = 0.85;
  const steps = 28;
  const coords = [];
  for (let i = 0; i <= steps; i++) {
    const dt = -halfSpan + (2 * halfSpan * i) / steps;
    const x = getX(tVal + dt);
    const val = weight * Math.exp(-(dt * dt) / (2 * sigma * sigma));
    const y = getY(val);
    coords.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const curvePath = coords.join(' ');
  const areaPath = `${curvePath} L ${getX(tVal + halfSpan).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(tVal - halfSpan).toFixed(1)} ${zeroY.toFixed(1)} Z`;
  const tipY = getY(weight);
  const isUp = tipY <= zeroY;
  const labelY = isUp
    ? Math.max(yTopBound + 12, tipY - 5)
    : Math.min(yBottomBound - 4, tipY + 13);

  return (
    <g>
      <path d={areaPath} fill={color} fillOpacity={0.14} />
      <path
        d={curvePath}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray={dashed ? '4 2.5' : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {label && (
        <text
          x={xCenter + 8}
          y={labelY}
          className="text-[11px] font-mono font-bold"
          fill={color}
          stroke="#F8F9FC"
          strokeWidth={2.5}
          paintOrder="stroke"
        >
          {label}
        </text>
      )}
    </g>
  );
}

/**
 * Unified continuous-time waveform plot inside clean Graph-First card.
 */
export function TimeSignalPlot({
  title,
  points,
  impulses = [],
  color = '#7C3AED',
  xLabel = 'Time t (s)',
  yLabel = 'Amplitude',
  unit = '',
  highlightTime = null,
  highlightValue = null,
  playheadTime = null,
  currentIndicator = null,
  compact = false,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
  primaryLabel = null,
  extraSeries = [],
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const svgRef = useRef(null);
  const [plotRef, { width, height }] = usePlotSize(560, compact ? 255 : 275);

  const padding = { top: 12, right: 14, bottom: 42, left: 50 };

  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const xMin = points.length > 0 ? points[0].t : -4;
  const xMax = points.length > 0 ? points[points.length - 1].t : 16;

  const { yMin, yMax, yTicks, step } = useMemo(() => {
    const vals = points.map((p) => p.val);
    impulses.forEach((imp) => vals.push(imp.weight));
    extraSeries.forEach((s) => {
      if (Array.isArray(s.points)) {
        for (let i = 0; i < s.points.length; i++) vals.push(s.points[i].val);
      }
      if (Array.isArray(s.impulses)) {
        s.impulses.forEach((imp) => vals.push(imp.weight));
      }
    });
    if (typeof highlightValue === 'number') vals.push(highlightValue);
    return computeYScale(vals, -0.3, 1.2);
  }, [points, impulses, extraSeries, highlightValue]);

  const getX = useCallback(
    (t) => padding.left + ((t - xMin) / (xMax - xMin || 1)) * plotW,
    [xMin, xMax, plotW, padding.left]
  );
  const getY = useCallback(
    (v) => padding.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH,
    [yMin, yMax, plotH, padding.top]
  );
  const zeroY = getY(0);

  const xTicks = useMemo(() => {
    const ticks = [];
    const span = xMax - xMin;
    const tickStep = span <= 12 ? 2 : 4;
    for (let t = Math.ceil(xMin / tickStep) * tickStep; t <= xMax + 1e-6; t += tickStep) {
      ticks.push(Number(t.toFixed(1)));
    }
    return ticks;
  }, [xMin, xMax]);

  const { linePath, activeAreaPath } = useMemo(() => {
    if (!points.length) return { linePath: '', activeAreaPath: '' };

    const coords = points.map(
      (p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.t).toFixed(1)} ${getY(p.val).toFixed(1)}`
    );
    const fullLine = coords.join(' ');

    let partialArea = '';
    if (typeof highlightTime === 'number') {
      const subPts = points.filter((p) => p.t <= highlightTime + 1e-6);
      if (subPts.length >= 2) {
        const subCoords = subPts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.t).toFixed(1)} ${getY(p.val).toFixed(1)}`)
          .join(' ');
        const lastT = subPts[subPts.length - 1].t;
        partialArea = `${subCoords} L ${getX(lastT).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(subPts[0].t).toFixed(1)} ${zeroY.toFixed(1)} Z`;
      }
    }

    return { linePath: fullLine, activeAreaPath: partialArea };
  }, [points, getX, getY, zeroY, highlightTime]);

  const extraPaths = useMemo(() => {
    return extraSeries.map((s) => {
      if (!Array.isArray(s.points) || s.points.length === 0) return '';
      return s.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.t).toFixed(1)} ${getY(p.val).toFixed(1)}`)
        .join(' ');
    });
  }, [extraSeries, getX, getY]);

  const handleMouseMove = (e) => {
    if (!svgRef.current || !points.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = width / rect.width;
    const svgX = (e.clientX - rect.left) * scaleX;
    const ratio = (svgX - padding.left) / plotW;
    if (ratio < 0 || ratio > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.round(ratio * (points.length - 1));
    setHoverIdx(Math.max(0, Math.min(points.length - 1, idx)));
  };

  const hoveredPt = hoverIdx !== null ? points[hoverIdx] : null;
  const decimals = step < 0.5 ? 2 : 1;

  const activeTime = typeof highlightTime === 'number' ? highlightTime : playheadTime;
  const activeTimeVal = useMemo(() => {
    if (typeof highlightValue === 'number') return highlightValue;
    if (typeof activeTime !== 'number' || !points.length) return null;
    let nearest = points[0];
    let minD = Math.abs(points[0].t - activeTime);
    for (let i = 1; i < points.length; i++) {
      const d = Math.abs(points[i].t - activeTime);
      if (d < minD) {
        minD = d;
        nearest = points[i];
      }
    }
    return nearest ? nearest.val : null;
  }, [activeTime, highlightValue, points]);

  const headerMeta = hoveredPt ? (
    <span className="font-mono text-[12px] tabular-nums text-[#0F172A] font-medium">
      t = {hoveredPt.t.toFixed(1)}s · {hoveredPt.val.toFixed(2)}{unit}
    </span>
  ) : typeof currentIndicator === 'string' ? (
    <span className="font-mono text-[12px] tabular-nums text-[#6D28D9] font-medium">
      {currentIndicator}
    </span>
  ) : null;

  const legend = (
    <div className="flex flex-wrap items-center gap-3 font-sans text-[12px] font-medium text-[#334155]">
      <span className="flex items-center gap-1.5">
        <span className="w-3 h-[2.5px] rounded-full inline-block" style={{ backgroundColor: color }} />
        <span>{primaryLabel || yLabel || title}</span>
      </span>
      {extraSeries.map((s, idx) => (
        <span key={`leg-${idx}`} className="flex items-center gap-1.5">
          <span
            className="w-3 h-[2.5px] inline-block"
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

  return (
    <ChartBox
      title={title}
      headerMeta={headerMeta}
      legend={legend}
      minHeightClass={minHeightClass}
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none cursor-crosshair block"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
        {yTicks.map((tick) => {
          const yPos = getY(tick);
          return (
            <g key={`yt-${tick}`}>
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
                {tick.toFixed(decimals)}
              </text>
            </g>
          );
        })}

        {xTicks.map((tick) => {
          const xPos = getX(tick);
          return (
            <g key={`xt-${tick}`}>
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
                {tick}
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
          strokeDasharray="4 3"
          strokeWidth={1}
        />

        {activeAreaPath && <path d={activeAreaPath} fill={color} fillOpacity={0.14} />}

        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth={2.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {extraSeries.map((s, sIdx) => (
          <g key={`es-${sIdx}`}>
            {extraPaths[sIdx] && (
              <path
                d={extraPaths[sIdx]}
                fill="none"
                stroke={s.color}
                strokeWidth={2.4}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {(s.impulses || []).map((imp, impIdx) => {
              if (imp.t < xMin || imp.t > xMax) return null;
              return (
                <ContinuousImpulsePeak
                  key={`es-imp-${sIdx}-${impIdx}`}
                  xCenter={getX(imp.t)}
                  getX={getX}
                  getY={getY}
                  zeroY={zeroY}
                  tVal={imp.t}
                  weight={imp.weight}
                  color={s.color}
                  dashed={Boolean(s.dashed)}
                  label={`(${imp.weight.toFixed(1)})`}
                  yTopBound={padding.top}
                  yBottomBound={height - padding.bottom}
                />
              );
            })}
          </g>
        ))}

        {impulses.map((imp, idx) => {
          if (imp.t < xMin || imp.t > xMax) return null;
          return (
            <ContinuousImpulsePeak
              key={`imp-${idx}`}
              xCenter={getX(imp.t)}
              getX={getX}
              getY={getY}
              zeroY={zeroY}
              tVal={imp.t}
              weight={imp.weight}
              color={color}
              label={`(${imp.weight.toFixed(1)})`}
              yTopBound={padding.top}
              yBottomBound={height - padding.bottom}
            />
          );
        })}

        {typeof activeTime === 'number' &&
          activeTime >= xMin &&
          activeTime <= xMax && (
            <SvgPlayhead
              x={getX(activeTime)}
              yTop={padding.top}
              yBottom={height - padding.bottom}
              cy={typeof activeTimeVal === 'number' ? getY(activeTimeVal) : null}
            />
          )}

        {hoveredPt && (
          <g pointerEvents="none">
            <line
              x1={getX(hoveredPt.t)}
              y1={padding.top}
              x2={getX(hoveredPt.t)}
              y2={height - padding.bottom}
              stroke="#64748B"
              strokeDasharray="2 2"
              strokeWidth={1.2}
            />
            <circle
              cx={getX(hoveredPt.t)}
              cy={getY(hoveredPt.val)}
              r={4.5}
              fill={color}
              stroke="#FFFFFF"
              strokeWidth={2}
            />
          </g>
        )}

        <text
          x={(padding.left + width - padding.right) / 2}
          y={height - 7}
          textAnchor="middle"
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          {xLabel}
        </text>
        <text
          x={13}
          y={padding.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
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

/**
 * Integrand Overlap Plot (τ-domain).
 */
export function IntegrandOverlapPlot({
  tauData,
  xImpulses = [],
  hFlippedImpulses = [],
  evalTime,
  onSelectTime,
  compact = false,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
}) {
  const svgRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [plotRef, { width, height }] = usePlotSize(560, compact ? 255 : 275);

  const padding = { top: 12, right: 14, bottom: 42, left: 50 };

  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const tauMin = tauData.length > 0 ? tauData[0].tau : -4;
  const tauMax = tauData.length > 0 ? tauData[tauData.length - 1].tau : 16;

  const { yMin, yMax, yTicks, step } = useMemo(() => {
    const vals = [];
    for (let i = 0; i < tauData.length; i++) {
      vals.push(tauData[i].xVal, tauData[i].hFlippedVal, tauData[i].prodVal);
    }
    xImpulses.forEach((imp) => vals.push(imp.weight));
    hFlippedImpulses.forEach((imp) => vals.push(imp.weight));
    return computeYScale(vals, -0.3, 1.2);
  }, [tauData, xImpulses, hFlippedImpulses]);

  const getX = useCallback(
    (tau) => padding.left + ((tau - tauMin) / (tauMax - tauMin || 1)) * plotW,
    [tauMin, tauMax, plotW, padding.left]
  );
  const getY = useCallback(
    (v) => padding.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH,
    [yMin, yMax, plotH, padding.top]
  );
  const zeroY = getY(0);

  const tauTicks = useMemo(() => {
    const ticks = [];
    for (let tau = Math.ceil(tauMin / 4) * 4; tau <= tauMax + 1e-6; tau += 4) {
      ticks.push(tau);
    }
    return ticks;
  }, [tauMin, tauMax]);

  const { xPath, hPath, prodPath, prodArea } = useMemo(() => {
    if (!tauData.length) return { xPath: '', hPath: '', prodPath: '', prodArea: '' };

    const xPts = [];
    const hPts = [];
    const pPts = [];

    for (let i = 0; i < tauData.length; i++) {
      const cmd = i === 0 ? 'M' : 'L';
      const xp = getX(tauData[i].tau).toFixed(1);
      xPts.push(`${cmd} ${xp} ${getY(tauData[i].xVal).toFixed(1)}`);
      hPts.push(`${cmd} ${xp} ${getY(tauData[i].hFlippedVal).toFixed(1)}`);
      pPts.push(`${cmd} ${xp} ${getY(tauData[i].prodVal).toFixed(1)}`);
    }

    const pLine = pPts.join(' ');
    const pFill = `${pLine} L ${getX(tauMax).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(tauMin).toFixed(1)} ${zeroY.toFixed(1)} Z`;

    return {
      xPath: xPts.join(' '),
      hPath: hPts.join(' '),
      prodPath: pLine,
      prodArea: pFill,
    };
  }, [tauData, getX, getY, tauMin, tauMax, zeroY]);

  const scrubFromClientX = (clientX) => {
    if (!svgRef.current || !onSelectTime) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = width / rect.width;
    const svgX = (clientX - rect.left) * scaleX;
    const ratio = Math.max(0, Math.min(1, (svgX - padding.left) / plotW));
    const newT = Math.round((tauMin + ratio * (tauMax - tauMin)) * 10) / 10;
    onSelectTime(newT);
  };

  const decimals = step < 0.5 ? 2 : 1;

  return (
    <ChartBox
      title="Overlap Product g(τ)"
      minHeightClass={minHeightClass}
      headerMeta={
        <span className="font-mono text-[12px] text-[#6D28D9] font-medium tabular-nums">
          t = {evalTime.toFixed(1)} s
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-3 font-sans text-[12px] font-medium text-[#334155]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-[2.5px] bg-[#7C3AED] inline-block rounded-full" />
            <span>x(τ)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-[#0284C7] inline-block" />
            <span>h(t−τ)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-[2.5px] bg-[#0D9488] inline-block rounded-full" />
            <span>g(τ)</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none cursor-ew-resize touch-none block"
        onMouseDown={(e) => {
          setIsDragging(true);
          scrubFromClientX(e.clientX);
        }}
        onMouseMove={(e) => {
          if (isDragging) scrubFromClientX(e.clientX);
        }}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
        onTouchStart={(e) => {
          if (e.touches[0]) scrubFromClientX(e.touches[0].clientX);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) scrubFromClientX(e.touches[0].clientX);
        }}
      >
        {yTicks.map((tick) => {
          const yPos = getY(tick);
          return (
            <g key={`iyt-${tick}`}>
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
                {tick.toFixed(decimals)}
              </text>
            </g>
          );
        })}

        {tauTicks.map((tick) => {
          const xPos = getX(tick);
          return (
            <g key={`ixt-${tick}`}>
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
                {tick}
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
          strokeDasharray="4 3"
          strokeWidth={1}
        />

        <path d={prodArea} fill="#0D9488" fillOpacity={0.18} />
        <path
          d={prodPath}
          fill="none"
          stroke="#0D9488"
          strokeWidth={2.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d={xPath}
          fill="none"
          stroke="#7C3AED"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d={hPath}
          fill="none"
          stroke="#0284C7"
          strokeWidth={2.4}
          strokeDasharray="5 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {xImpulses.map((imp, idx) =>
          imp.tau >= tauMin && imp.tau <= tauMax ? (
            <ContinuousImpulsePeak
              key={`xi-${idx}`}
              xCenter={getX(imp.tau)}
              getX={getX}
              getY={getY}
              zeroY={zeroY}
              tVal={imp.tau}
              weight={imp.weight}
              color="#7C3AED"
              label={`(${imp.weight.toFixed(1)})`}
              yTopBound={padding.top}
              yBottomBound={height - padding.bottom}
            />
          ) : null
        )}
        {hFlippedImpulses.map((imp, idx) =>
          imp.tau >= tauMin && imp.tau <= tauMax ? (
            <ContinuousImpulsePeak
              key={`hi-${idx}`}
              xCenter={getX(imp.tau)}
              getX={getX}
              getY={getY}
              zeroY={zeroY}
              tVal={imp.tau}
              weight={imp.weight}
              color="#0284C7"
              dashed
              label={`(${imp.weight.toFixed(1)})`}
              yTopBound={padding.top}
              yBottomBound={height - padding.bottom}
            />
          ) : null
        )}

        {evalTime >= tauMin && evalTime <= tauMax && (
          <SvgPlayhead
            x={getX(evalTime)}
            yTop={padding.top}
            yBottom={height - padding.bottom}
          />
        )}

        <text
          x={(padding.left + width - padding.right) / 2}
          y={height - 7}
          textAnchor="middle"
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          Time τ (s)
        </text>
        <text
          x={13}
          y={padding.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
          fill="#475569"
          className="text-[12.5px] font-sans font-medium"
        >
          Amplitude
        </text>
        </svg>
      </div>
    </ChartBox>
  );
}
