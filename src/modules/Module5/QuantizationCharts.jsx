import React, { useMemo, useRef, useCallback } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { CHART_COLORS } from '../../components/platform/SimulationLayout.jsx';
import {
  fmtNum,
  fmtTrim,
  generateTicks,
  quantizeUniform,
  quantizeNonuniform,
} from './quantizationMath.js';

/* ============================================================================
 * 1. Staircase Quantizer Characteristic: Input Amplitude vs Quantization Level
 * ============================================================================ */
export function StaircaseQuantizerChart({
  xMin,
  xMax,
  nBits,
  delta,
  tableRows,
  sampleX,
  sampleResult,
  onSampleChange = null,
}) {
  const [containerRef, size] = usePlotSize(680, 440);
  const draggingRef = useRef(false);
  const plotW = Math.max(380, size.width);
  const plotH = Math.max(320, size.height);
  const pad = { top: 32, right: 26, bottom: 48, left: 62 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const span = Math.max(0.1, xMax - xMin);
  const margin = span * 0.08;
  const domMin = xMin - margin;
  const domMax = xMax + margin;

  const mapX = useCallback(
    (v) => pad.left + ((v - domMin) / (domMax - domMin)) * innerW,
    [pad.left, domMin, domMax, innerW]
  );
  const mapY = useCallback(
    (v) => pad.top + ((domMax - v) / (domMax - domMin)) * innerH,
    [pad.top, domMax, domMin, innerH]
  );

  const updateSampleFromPointer = useCallback(
    (clientX, svgEl) => {
      if (!onSampleChange || !svgEl) return;
      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((clientX - rect.left) / rect.width) * plotW;
      const t = Math.max(0, Math.min(1, (svgX - pad.left) / innerW));
      const val = domMin + t * (domMax - domMin);
      const clamped = Math.max(xMin, Math.min(xMax, val));
      onSampleChange(Number(clamped.toFixed(2)));
    },
    [onSampleChange, plotW, pad.left, innerW, domMin, domMax, xMin, xMax]
  );

  const xTicks = useMemo(() => generateTicks(xMin, xMax, 6), [xMin, xMax]);
  const yTicks = useMemo(() => generateTicks(xMin, xMax, 6), [xMin, xMax]);

  const staircasePath = useMemo(() => {
    if (!tableRows || tableRows.length === 0) return '';
    const cmds = [];
    const firstLevel = tableRows[0].level;
    cmds.push(`M ${mapX(domMin).toFixed(2)} ${mapY(firstLevel).toFixed(2)}`);
    cmds.push(`L ${mapX(tableRows[0].lower).toFixed(2)} ${mapY(firstLevel).toFixed(2)}`);

    for (let i = 0; i < tableRows.length; i += 1) {
      const row = tableRows[i];
      const x1 = mapX(row.lower);
      const x2 = mapX(row.upper);
      const y = mapY(row.level);
      cmds.push(`L ${x1.toFixed(2)} ${y.toFixed(2)}`);
      cmds.push(`L ${x2.toFixed(2)} ${y.toFixed(2)}`);
    }

    const lastLevel = tableRows[tableRows.length - 1].level;
    cmds.push(`L ${mapX(domMax).toFixed(2)} ${mapY(lastLevel).toFixed(2)}`);
    return cmds.join(' ');
  }, [tableRows, domMin, domMax, mapX, mapY]);

  const clampedSampleX = Math.max(domMin, Math.min(domMax, sampleX));
  const sx = mapX(clampedSampleX);
  const sy = mapY(sampleResult.quantized);

  const showDetailedGrid = tableRows.length <= 32;

  // Smart callout box positioning so it never clips outside the plot area
  const badgeW = 152;
  const badgeH = 38;
  const placeLeft = sx + 14 + badgeW > pad.left + innerW;
  const badgeX = placeLeft
    ? Math.max(pad.left + 6, sx - badgeW - 12)
    : Math.min(pad.left + innerW - badgeW - 6, sx + 12);
  const badgeY =
    sy - badgeH - 10 < pad.top + 4
      ? Math.min(pad.top + innerH - badgeH - 6, sy + 12)
      : sy - badgeH - 10;

  return (
    <ChartBox
      title="Uniform Quantizer Staircase: x̂[n] = Q(x[n])"
      minHeightClass="h-[400px] sm:h-[445px] lg:h-[480px]"
      headerMeta={
        <span>
          L = {tableRows.length} · Δ = {fmtTrim(delta, 4)} V
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[3px] bg-[#7C3AED] inline-block rounded-full" />
            <span>Staircase Q(x)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#94A3B8] inline-block" />
            <span>Ideal x̂ = x</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C] inline-block" />
            <span>
              Sample ({fmtTrim(sampleX, 3)} V → {fmtTrim(sampleResult.quantized, 4)} V)
            </span>
          </span>
          {onSampleChange && (
            <span className="text-[#64748B] text-[11.5px]">· Click or drag plot to scrub x[n]</span>
          )}
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[250px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className={`w-full h-full select-none ${onSampleChange ? 'cursor-crosshair' : ''}`}
          onPointerDown={(e) => {
            if (!onSampleChange) return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateSampleFromPointer(e.clientX, e.currentTarget);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current || !onSampleChange) return;
            updateSampleFromPointer(e.clientX, e.currentTarget);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          <defs>
            <linearGradient id="stairActiveBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Active interval band */}
          <rect
            x={mapX(sampleResult.intervalLower)}
            y={pad.top}
            width={Math.max(2, mapX(sampleResult.intervalUpper) - mapX(sampleResult.intervalLower))}
            height={innerH}
            fill="url(#stairActiveBand)"
          />

          {/* Base coordinate grid */}
          {xTicks.map((tv) => {
            const x = mapX(tv);
            return (
              <g key={`xt-${tv}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 18}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(tv, 2)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(yv, 2)}
                </text>
              </g>
            );
          })}

          {/* Interval boundaries & midpoint level ticks when L <= 32 */}
          {showDetailedGrid &&
            tableRows.map((row) => (
              <g key={`iv-${row.index}`}>
                <line
                  x1={mapX(row.lower)}
                  y1={pad.top}
                  x2={mapX(row.lower)}
                  y2={pad.top + innerH}
                  stroke="#CBD5E1"
                  strokeWidth={0.85}
                  strokeDasharray="2 3"
                />
                <line
                  x1={pad.left}
                  y1={mapY(row.level)}
                  x2={pad.left + innerW}
                  y2={mapY(row.level)}
                  stroke="#E2E8F0"
                  strokeWidth={0.85}
                  strokeDasharray="2 3"
                />
              </g>
            ))}

          {/* Range boundary box [xMin, xMax] */}
          <line
            x1={mapX(xMin)}
            y1={pad.top}
            x2={mapX(xMin)}
            y2={pad.top + innerH}
            stroke="#94A3B8"
            strokeWidth={1.2}
          />
          <line
            x1={mapX(xMax)}
            y1={pad.top}
            x2={mapX(xMax)}
            y2={pad.top + innerH}
            stroke="#94A3B8"
            strokeWidth={1.2}
          />

          {/* Zero axes if inside domain */}
          {0 >= domMin && 0 <= domMax && (
            <>
              <line
                x1={pad.left}
                y1={mapY(0)}
                x2={pad.left + innerW}
                y2={mapY(0)}
                stroke="#64748B"
                strokeWidth={1.3}
              />
              <line
                x1={mapX(0)}
                y1={pad.top}
                x2={mapX(0)}
                y2={pad.top + innerH}
                stroke="#64748B"
                strokeWidth={1.3}
              />
            </>
          )}

          {/* Ideal linear reference y = x */}
          <line
            x1={mapX(xMin)}
            y1={mapY(xMin)}
            x2={mapX(xMax)}
            y2={mapY(xMax)}
            stroke="#94A3B8"
            strokeWidth={1.6}
            strokeDasharray="6 4"
          />

          {/* Soft staircase glow + primary path */}
          <path
            d={staircasePath}
            fill="none"
            stroke={CHART_COLORS.primary}
            strokeOpacity={0.14}
            strokeWidth={8}
            strokeLinejoin="round"
          />
          <path
            d={staircasePath}
            fill="none"
            stroke={CHART_COLORS.primary}
            strokeWidth={3.3}
            strokeLinejoin="round"
          />

          {/* Midpoint level dots when L <= 32 */}
          {showDetailedGrid &&
            tableRows.map((row) => (
              <circle
                key={`mid-${row.index}`}
                cx={mapX(row.level)}
                cy={mapY(row.level)}
                r={row.index === sampleResult.index ? 5.5 : 3.5}
                fill={row.index === sampleResult.index ? '#EA580C' : CHART_COLORS.primary}
                stroke="#FFFFFF"
                strokeWidth={1.2}
              />
            ))}

          {/* Current sample projection crosshairs */}
          <line
            x1={sx}
            y1={pad.top + innerH}
            x2={sx}
            y2={sy}
            stroke="#EA580C"
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />
          <line
            x1={pad.left}
            y1={sy}
            x2={sx}
            y2={sy}
            stroke="#0D9488"
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />

          {/* Sample marker */}
          <circle
            cx={sx}
            cy={sy}
            r={6.5}
            fill="#EA580C"
            stroke="#FFFFFF"
            strokeWidth={2}
          />

          {/* Callout card */}
          <g pointerEvents="none">
            <rect
              x={badgeX}
              y={badgeY}
              width={badgeW}
              height={badgeH}
              rx={8}
              fill="#0F172A"
              fillOpacity={0.92}
            />
            <text
              x={badgeX + 10}
              y={badgeY + 15}
              fontSize={10.5}
              fill="#FFFFFF"
              className="font-mono"
            >
              x={fmtTrim(sampleX, 2)}V → x̂={fmtTrim(sampleResult.quantized, 3)}V
            </text>
            <text
              x={badgeX + 10}
              y={badgeY + 30}
              fontSize={10.5}
              fill="#FDBA74"
              fontWeight={700}
              className="font-mono"
            >
              Code: {sampleResult.code} ({nBits}-bit)
            </text>
          </g>

          {/* Axis Labels */}
          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Input amplitude x (V)
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Quantization level x̂ (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * 2. Live Quantization Table & Binary Codeword Mapping
 * ============================================================================ */
export function QuantizationTableCard({
  tableRows,
  sampleX,
  sampleResult,
}) {
  const activeRowRef = useRef(null);

  const scrollToActive = useCallback(() => {
    if (activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, []);

  return (
    <div className="w-full min-w-0 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl pt-3.5 px-3.5 pb-4 sm:pt-4 sm:px-4 sm:pb-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col gap-3 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-title text-[16px] sm:text-[16.5px] font-bold text-[#0F172A] leading-snug">
          Binary Codeword Table
        </h2>
        {tableRows.length > 8 && (
          <button
            type="button"
            onClick={scrollToActive}
            className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] font-sans text-[12px] font-semibold text-[#6D28D9] cursor-pointer transition-colors"
          >
            Locate {sampleResult.code}
          </button>
        )}
      </div>

      {/* Live sample mapping readout */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
          sampleResult.isOverloaded
            ? 'border-[#FECACA] bg-[#FEF2F2]'
            : 'border-[#DDD6FE] bg-[#F5F3FF]'
        }`}
      >
        <div className="font-mono text-[13px] font-bold text-[#0F172A] tabular-nums">
          {fmtTrim(sampleX, 3)} V → {fmtTrim(sampleResult.quantized, 4)} V →{' '}
          <span className="px-1.5 py-0.5 rounded bg-[#7C3AED] text-[#FFFFFF]">
            {sampleResult.code}
          </span>
        </div>
        <span
          className={`font-sans text-[12px] font-semibold ${
            sampleResult.isOverloaded ? 'text-[#B91C1C]' : 'text-[#6D28D9]'
          }`}
        >
          {sampleResult.isOverloaded
            ? 'Overload (clipped to end level)'
            : `Interval [${fmtTrim(sampleResult.intervalLower, 3)}, ${fmtTrim(sampleResult.intervalUpper, 3)}) V`}
        </span>
      </div>

      {/* Scrollable Table */}
      <div className="flex-1 min-h-[300px] max-h-[420px] lg:max-h-[465px] overflow-y-auto rounded-xl border border-[#E5E7EB] bg-[#F8F9FC] sim-scroll-pane">
        <table className="w-full text-left border-collapse font-mono text-[12.5px]">
          <thead className="sticky top-0 z-10 bg-[#F1F5F9] border-b border-[#E2E8F0] text-[#334155]">
            <tr>
              <th className="py-2.5 px-3.5 font-sans font-semibold">Input interval</th>
              <th className="py-2.5 px-3.5 font-sans font-semibold text-right">Level</th>
              <th className="py-2.5 px-3.5 font-sans font-semibold text-right">Binary code</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
            {tableRows.map((row) => {
              const isSelected = row.index === sampleResult.index;
              return (
                <tr
                  key={row.index}
                  ref={isSelected ? activeRowRef : null}
                  className={
                    isSelected
                      ? 'bg-[#F5F3FF] text-[#5B21B6] font-bold'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                  }
                >
                  <td className="py-2 px-3.5 tabular-nums whitespace-nowrap">
                    [{fmtTrim(row.lower, 3)}, {fmtTrim(row.upper, 3)}) V
                  </td>
                  <td className="py-2 px-3.5 text-right tabular-nums whitespace-nowrap">
                    {fmtTrim(row.level, 4)} V
                  </td>
                  <td className="py-2 px-3.5 text-right tabular-nums whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded ${
                        isSelected
                          ? 'bg-[#7C3AED] text-[#FFFFFF]'
                          : 'bg-[#F1F5F9] text-[#0F172A]'
                      }`}
                    >
                      {row.code}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Original vs Quantized Sinusoidal Signal
 * ============================================================================ */
export function SignalQuantizedChart({
  xMin,
  xMax,
  amplitude,
  frequency,
  nBits,
  delta,
  sampleX,
  sampleResult,
}) {
  const [containerRef, size] = usePlotSize(680, 420);
  const plotW = Math.max(380, size.width);
  const plotH = Math.max(310, size.height);
  const pad = { top: 30, right: 24, bottom: 46, left: 60 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const xMid = (xMin + xMax) / 2;
  const halfRange = (xMax - xMin) / 2;
  const isAmplitudeOverloaded = amplitude > halfRange + 1e-9;

  const { curvePts, samplePts, yMin, yMax } = useMemo(() => {
    const nCurve = 340;
    const pts = [];
    const minVal = Math.min(xMin, xMid - amplitude);
    const maxVal = Math.max(xMax, xMid + amplitude);

    for (let i = 0; i <= nCurve; i += 1) {
      const t = i / nCurve;
      const xVal = xMid + amplitude * Math.sin(2 * Math.PI * frequency * t);
      pts.push({ t, xVal });
    }

    const numSamples = 40;
    const sPts = [];
    for (let n = 0; n <= numSamples; n += 1) {
      const t = n / numSamples;
      const xVal = xMid + amplitude * Math.sin(2 * Math.PI * frequency * t);
      const q = quantizeUniform(xVal, xMin, xMax, nBits);
      sPts.push({ n, t, xVal, qVal: q.quantized, error: q.error });
    }

    const span = Math.max(0.5, maxVal - minVal);
    return {
      curvePts: pts,
      samplePts: sPts,
      yMin: minVal - span * 0.1,
      yMax: maxVal + span * 0.1,
    };
  }, [xMin, xMax, xMid, amplitude, frequency, nBits]);

  const mapX = useCallback((t) => pad.left + t * innerW, [pad.left, innerW]);
  const mapY = useCallback(
    (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH,
    [pad.top, yMax, yMin, innerH]
  );

  const origPath = useMemo(
    () =>
      curvePts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(2)} ${mapY(p.xVal).toFixed(2)}`)
        .join(' '),
    [curvePts, mapX, mapY]
  );

  const origAreaPath = useMemo(() => {
    if (curvePts.length === 0) return '';
    const midY = mapY(xMid).toFixed(2);
    return `${origPath} L ${mapX(1).toFixed(2)} ${midY} L ${mapX(0).toFixed(2)} ${midY} Z`;
  }, [curvePts, origPath, mapX, mapY, xMid]);

  const quantStepPath = useMemo(() => {
    if (samplePts.length === 0) return '';
    const cmds = [];
    for (let i = 0; i < samplePts.length; i += 1) {
      const curr = samplePts[i];
      const xCurr = mapX(curr.t);
      const yCurr = mapY(curr.qVal);
      if (i === 0) {
        cmds.push(`M ${xCurr.toFixed(2)} ${yCurr.toFixed(2)}`);
      } else {
        const prevY = mapY(samplePts[i - 1].qVal);
        cmds.push(`L ${xCurr.toFixed(2)} ${prevY.toFixed(2)}`);
        cmds.push(`L ${xCurr.toFixed(2)} ${yCurr.toFixed(2)}`);
      }
    }
    return cmds.join(' ');
  }, [samplePts, mapX, mapY]);

  const tTicks = useMemo(() => [0, 0.25, 0.5, 0.75, 1.0], []);
  const yTicks = useMemo(() => generateTicks(yMin, yMax, 5), [yMin, yMax]);

  const L = 2 ** nBits;
  const showLevelLines = L <= 16;

  return (
    <ChartBox
      title="Original vs. Quantized Sinusoidal Signal"
      minHeightClass="h-[385px] sm:h-[425px] lg:h-[460px]"
      headerMeta={
        isAmplitudeOverloaded ? (
          <span className="text-[#DC2626] font-bold">Overload: A &gt; (x_max − x_min)/2</span>
        ) : (
          <span>
            f = {fmtNum(frequency, 1)} Hz · Δ = {fmtTrim(delta, 3)} V
          </span>
        )
      }
      legend={
        <div className="flex flex-wrap items-center gap-3.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] bg-[#0284C7] inline-block rounded-full" />
            <span>Original x(t) &amp; x[n]</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[3px] bg-[#7C3AED] inline-block rounded-full" />
            <span>Quantized x̂[n]</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#EA580C] inline-block" />
            <span>Test sample x[n] = {fmtTrim(sampleX, 2)} V</span>
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          <defs>
            <linearGradient id="origSignalArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#0284C7" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {tTicks.map((tv) => {
            const x = mapX(tv);
            return (
              <g key={`tt-${tv}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 16}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtNum(tv, 2)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(yv, 2)}
                </text>
              </g>
            );
          })}

          {/* Quantization level horizontal guides */}
          {showLevelLines &&
            Array.from({ length: L }, (_, k) => {
              const lvl = xMin + (k + 0.5) * delta;
              return (
                <line
                  key={`lvl-${k}`}
                  x1={pad.left}
                  y1={mapY(lvl)}
                  x2={pad.left + innerW}
                  y2={mapY(lvl)}
                  stroke="#CBD5E1"
                  strokeWidth={0.8}
                  strokeDasharray="2 3"
                />
              );
            })}

          {/* Quantizer saturation boundaries [xMin, xMax] */}
          <line
            x1={pad.left}
            y1={mapY(xMin)}
            x2={pad.left + innerW}
            y2={mapY(xMin)}
            stroke="#94A3B8"
            strokeWidth={1.1}
            strokeDasharray="4 4"
          />
          <line
            x1={pad.left}
            y1={mapY(xMax)}
            x2={pad.left + innerW}
            y2={mapY(xMax)}
            stroke="#94A3B8"
            strokeWidth={1.1}
            strokeDasharray="4 4"
          />

          {/* Test sample x[n] and quantized level x̂[n] horizontal reference */}
          {sampleX >= yMin && sampleX <= yMax && (
            <line
              x1={pad.left}
              y1={mapY(sampleX)}
              x2={pad.left + innerW}
              y2={mapY(sampleX)}
              stroke="#EA580C"
              strokeWidth={1.4}
              strokeDasharray="5 3"
            />
          )}
          <line
            x1={pad.left}
            y1={mapY(sampleResult.quantized)}
            x2={pad.left + innerW}
            y2={mapY(sampleResult.quantized)}
            stroke="#0D9488"
            strokeWidth={1.3}
            strokeDasharray="2 3"
          />

          {/* Subtle signal envelope fill */}
          <path d={origAreaPath} fill="url(#origSignalArea)" />

          {/* Vertical residual gap connectors between x[n] and x̂[n] */}
          {samplePts.map((s) => (
            <line
              key={`res-${s.n}`}
              x1={mapX(s.t)}
              y1={mapY(s.xVal)}
              x2={mapX(s.t)}
              y2={mapY(s.qVal)}
              stroke="#0D9488"
              strokeOpacity={0.45}
              strokeWidth={1.5}
            />
          ))}

          {/* Continuous original signal */}
          <path
            d={origPath}
            fill="none"
            stroke="#0284C7"
            strokeWidth={2.6}
            strokeOpacity={0.92}
            strokeLinejoin="round"
          />

          {/* Quantized staircase signal */}
          <path
            d={quantStepPath}
            fill="none"
            stroke={CHART_COLORS.primary}
            strokeWidth={3.2}
            strokeLinejoin="round"
          />

          {/* Sample points */}
          {samplePts.map((s) => (
            <g key={`sp-${s.n}`}>
              <circle cx={mapX(s.t)} cy={mapY(s.xVal)} r={3.5} fill="#0284C7" />
              <circle
                cx={mapX(s.t)}
                cy={mapY(s.qVal)}
                r={3.5}
                fill={CHART_COLORS.primary}
                stroke="#FFFFFF"
                strokeWidth={0.9}
              />
            </g>
          ))}

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Time t (s)
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Amplitude (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * 4. Quantization Error Chart: eq[n] = x[n] - x̂[n] with ±Δ/2 Bounds
 * ============================================================================ */
export function QuantizationErrorChart({
  xMin,
  xMax,
  amplitude,
  frequency,
  nBits,
  delta,
  sampleX,
  sampleResult,
}) {
  const [containerRef, size] = usePlotSize(680, 420);
  const plotW = Math.max(380, size.width);
  const plotH = Math.max(310, size.height);
  const pad = { top: 30, right: 24, bottom: 46, left: 62 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const xMid = (xMin + xMax) / 2;
  const halfDelta = delta / 2;

  const { samplePts, yMin, yMax } = useMemo(() => {
    const numSamples = 40;
    const pts = [];
    let maxAbsErr = halfDelta;
    for (let n = 0; n <= numSamples; n += 1) {
      const t = n / numSamples;
      const xVal = xMid + amplitude * Math.sin(2 * Math.PI * frequency * t);
      const q = quantizeUniform(xVal, xMin, xMax, nBits);
      pts.push({ n, t, error: q.error, isOverloaded: q.isOverloaded });
      if (Math.abs(q.error) > maxAbsErr) maxAbsErr = Math.abs(q.error);
    }
    if (Math.abs(sampleResult.error) <= halfDelta * 3 && Math.abs(sampleResult.error) > maxAbsErr) {
      maxAbsErr = Math.abs(sampleResult.error);
    }
    const bound = Math.max(1e-4, maxAbsErr * 1.28);
    return { samplePts: pts, yMin: -bound, yMax: bound };
  }, [xMin, xMax, xMid, amplitude, frequency, nBits, halfDelta, sampleResult.error]);

  const mapX = useCallback((t) => pad.left + t * innerW, [pad.left, innerW]);
  const mapY = useCallback(
    (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH,
    [pad.top, yMax, yMin, innerH]
  );

  const tTicks = useMemo(() => [0, 0.25, 0.5, 0.75, 1.0], []);
  const yTicks = useMemo(() => generateTicks(yMin, yMax, 5), [yMin, yMax]);
  const zeroY = mapY(0);
  const posBoundY = mapY(halfDelta);
  const negBoundY = mapY(-halfDelta);

  return (
    <ChartBox
      title="Quantization Error: e_q[n] = x[n] − x̂[n]"
      minHeightClass="h-[385px] sm:h-[425px] lg:h-[460px]"
      headerMeta={
        <span>
          Bounds: ±{fmtTrim(halfDelta, 4)} V
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-3.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] inline-block" />
            <span>Error e_q[n]</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#DC2626] inline-block" />
            <span>±Δ/2 (±{fmtTrim(halfDelta, 4)} V)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#EA580C] inline-block" />
            <span>Sample e_q = {fmtNum(sampleResult.error, 4)} V</span>
          </span>
        </div>
      }
      footer={
        <div className="w-full flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-mono text-[#334155] pt-1.5 border-t border-[#F1F5F9]">
          <span>x[n] = {fmtTrim(sampleX, 3)} V</span>
          <span>x̂[n] = {fmtTrim(sampleResult.quantized, 4)} V</span>
          <span className="font-bold text-[#0F172A]">
            e_q[n] = {sampleResult.error >= 0 ? '+' : ''}
            {fmtNum(sampleResult.error, 4)} V
          </span>
          <span className="text-[#DC2626]">
            [−Δ/2, +Δ/2] = [−{fmtTrim(halfDelta, 4)}, +{fmtTrim(halfDelta, 4)}] V
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          <defs>
            <linearGradient id="errBandGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#0D9488" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {/* Tolerance band [-Δ/2, +Δ/2] */}
          <rect
            x={pad.left}
            y={posBoundY}
            width={innerW}
            height={Math.max(1, negBoundY - posBoundY)}
            fill="url(#errBandGrad)"
          />

          {tTicks.map((tv) => {
            const x = mapX(tv);
            return (
              <g key={`et-${tv}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 16}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtNum(tv, 2)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`ey-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(yv, 3)}
                </text>
              </g>
            );
          })}

          {/* Zero axis */}
          <line
            x1={pad.left}
            y1={zeroY}
            x2={pad.left + innerW}
            y2={zeroY}
            stroke="#64748B"
            strokeWidth={1.3}
          />

          {/* +Δ/2 and -Δ/2 error boundaries */}
          <line
            x1={pad.left}
            y1={posBoundY}
            x2={pad.left + innerW}
            y2={posBoundY}
            stroke="#DC2626"
            strokeWidth={1.6}
            strokeDasharray="6 4"
          />
          <line
            x1={pad.left}
            y1={negBoundY}
            x2={pad.left + innerW}
            y2={negBoundY}
            stroke="#DC2626"
            strokeWidth={1.6}
            strokeDasharray="6 4"
          />

          <rect
            x={pad.left + 6}
            y={posBoundY - 19}
            width={132}
            height={16}
            rx={4}
            fill="#FFFFFF"
            fillOpacity={0.92}
          />
          <text
            x={pad.left + 10}
            y={posBoundY - 7}
            fontSize={10.5}
            fontWeight={700}
            fill="#DC2626"
            className="font-mono"
          >
            +Δ/2 = +{fmtTrim(halfDelta, 4)} V
          </text>

          <rect
            x={pad.left + 6}
            y={negBoundY + 4}
            width={132}
            height={16}
            rx={4}
            fill="#FFFFFF"
            fillOpacity={0.92}
          />
          <text
            x={pad.left + 10}
            y={negBoundY + 16}
            fontSize={10.5}
            fontWeight={700}
            fill="#DC2626"
            className="font-mono"
          >
            −Δ/2 = −{fmtTrim(halfDelta, 4)} V
          </text>

          {/* Current sample error level */}
          {sampleResult.error >= yMin && sampleResult.error <= yMax && (
            <line
              x1={pad.left}
              y1={mapY(sampleResult.error)}
              x2={pad.left + innerW}
              y2={mapY(sampleResult.error)}
              stroke="#EA580C"
              strokeWidth={1.7}
              strokeDasharray="4 3"
            />
          )}

          {/* Error stems */}
          {samplePts.map((s) => {
            const sx = mapX(s.t);
            const sy = mapY(s.error);
            const col = s.isOverloaded ? '#DC2626' : '#0D9488';
            return (
              <g key={`err-${s.n}`}>
                <line x1={sx} y1={zeroY} x2={sx} y2={sy} stroke={col} strokeWidth={2.4} />
                <circle
                  cx={sx}
                  cy={sy}
                  r={4.3}
                  fill={col}
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Time t (s)
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Error e_q (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * 5. Uniform Error Distribution PDF & Variance
 * ============================================================================ */
export function ErrorPdfChart({
  xMin,
  xMax,
  distStats,
  sampleResult,
}) {
  const [containerRef, size] = usePlotSize(680, 390);
  const plotW = Math.max(380, size.width);
  const plotH = Math.max(290, size.height);
  const pad = { top: 32, right: 24, bottom: 48, left: 60 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const { delta, halfDelta, pdfHeight, variance } = distStats;
  const rangeSpan = Math.max(0.1, xMax - xMin);
  const eSpan = Math.max(halfDelta * 1.35, rangeSpan / 6);
  const yMax = Math.max(pdfHeight * 1.25, 2.4 / rangeSpan);

  const mapX = useCallback(
    (e) => pad.left + ((e + eSpan) / (2 * eSpan)) * innerW,
    [pad.left, eSpan, innerW]
  );
  const mapY = useCallback(
    (p) => pad.top + ((yMax - p) / yMax) * innerH,
    [pad.top, yMax, innerH]
  );

  const eTicks = useMemo(() => generateTicks(-eSpan, eSpan, 6), [eSpan]);
  const yTicks = useMemo(() => generateTicks(0, yMax, 4), [yMax]);

  const baseLineY = mapY(0);
  const boxLeft = mapX(-halfDelta);
  const boxRight = mapX(halfDelta);
  const boxTop = mapY(pdfHeight);
  const boxWidth = Math.max(4, boxRight - boxLeft);

  const sampleInBox = !sampleResult.isOverloaded && Math.abs(sampleResult.error) <= halfDelta + 1e-9;
  const sampleErrX = mapX(sampleResult.error);

  return (
    <ChartBox
      title="Uniform Error PDF: p_eq(e) ≈ 1/Δ"
      minHeightClass="h-[360px] sm:h-[400px] lg:h-[430px]"
      headerMeta={
        <span>
          σ_q² = Δ²/12 = {fmtTrim(variance, 5)} V²
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-3.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-xs bg-[#0284C7]/25 border border-[#0284C7] inline-block" />
            <span>Uniform PDF on [−Δ/2, +Δ/2]</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] bg-[#EA580C] inline-block" />
            <span>Sample error e_q[n]</span>
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[230px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          <defs>
            <linearGradient id="pdfRectGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {eTicks.map((ev) => {
            const x = mapX(ev);
            return (
              <g key={`pe-${ev}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={baseLineY}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 16}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(ev, 3)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`py-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(yv, 2)}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={pad.left}
            y1={baseLineY}
            x2={pad.left + innerW}
            y2={baseLineY}
            stroke="#64748B"
            strokeWidth={1.3}
          />
          <line
            x1={mapX(0)}
            y1={pad.top}
            x2={mapX(0)}
            y2={baseLineY}
            stroke="#94A3B8"
            strokeWidth={1.1}
            strokeDasharray="3 3"
          />

          {/* Uniform PDF Rectangle */}
          <rect
            x={boxLeft}
            y={boxTop}
            width={boxWidth}
            height={Math.max(1, baseLineY - boxTop)}
            fill="url(#pdfRectGrad)"
            stroke="#0284C7"
            strokeWidth={2.6}
          />

          {/* Width bracket showing Δ */}
          {boxWidth > 26 && (
            <g>
              <line
                x1={boxLeft}
                y1={baseLineY - 14}
                x2={boxRight}
                y2={baseLineY - 14}
                stroke="#0369A1"
                strokeWidth={1.3}
              />
              <line x1={boxLeft} y1={baseLineY - 18} x2={boxLeft} y2={baseLineY - 10} stroke="#0369A1" strokeWidth={1.3} />
              <line x1={boxRight} y1={baseLineY - 18} x2={boxRight} y2={baseLineY - 10} stroke="#0369A1" strokeWidth={1.3} />
              <rect
                x={mapX(0) - 38}
                y={baseLineY - 24}
                width={76}
                height={15}
                rx={4}
                fill="#FFFFFF"
                fillOpacity={0.9}
              />
              <text
                x={mapX(0)}
                y={baseLineY - 13}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={700}
                fill="#0369A1"
                className="font-mono"
              >
                width = Δ
              </text>
            </g>
          )}

          {/* Height label 1/Δ */}
          <rect
            x={mapX(0) - 96}
            y={Math.max(pad.top + 2, boxTop - 24)}
            width={192}
            height={18}
            rx={5}
            fill="#FFFFFF"
            fillOpacity={0.92}
          />
          <text
            x={mapX(0)}
            y={Math.max(pad.top + 14, boxTop - 11)}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fill="#0369A1"
            className="font-mono"
          >
            1/Δ = {fmtTrim(pdfHeight, 3)} (Δ = {fmtTrim(delta, 4)} V)
          </text>

          {/* Current sample error marker */}
          {sampleInBox && (
            <g>
              <line
                x1={sampleErrX}
                y1={boxTop}
                x2={sampleErrX}
                y2={baseLineY}
                stroke="#EA580C"
                strokeWidth={2.4}
              />
              <circle
                cx={sampleErrX}
                cy={boxTop}
                r={4.8}
                fill="#EA580C"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            </g>
          )}

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Quantization error e (V)
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Density p_eq(e) (V⁻¹)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * 6. Full-Scale [-A, A] Resolution & Signal Quality Comparison
 * ============================================================================ */
export function FullScaleResolutionChart({
  amplitude,
  frequency,
  nBits,
  onSelectBits,
}) {
  const [containerRef, size] = usePlotSize(680, 430);
  const plotW = Math.max(380, size.width);
  const plotH = Math.max(310, size.height);
  const pad = { top: 30, right: 24, bottom: 46, left: 60 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const L = 2 ** nBits;
  const deltaFull = (2 * amplitude) / L;

  const { origPts, stepPts, errPts, yMin, yMax } = useMemo(() => {
    const nCurve = 340;
    const oPts = [];
    for (let i = 0; i <= nCurve; i += 1) {
      const t = i / nCurve;
      const xVal = amplitude * Math.sin(2 * Math.PI * frequency * t);
      oPts.push({ t, xVal });
    }

    const nSamples = 48;
    const sPts = [];
    const ePts = [];
    for (let i = 0; i <= nSamples; i += 1) {
      const t = i / nSamples;
      const xVal = amplitude * Math.sin(2 * Math.PI * frequency * t);
      const q = quantizeUniform(xVal, -amplitude, amplitude, nBits);
      sPts.push({ t, qVal: q.quantized });
      ePts.push({ t, err: q.error });
    }

    const bound = amplitude * 1.18;
    return { origPts: oPts, stepPts: sPts, errPts: ePts, yMin: -bound, yMax: bound };
  }, [amplitude, frequency, nBits]);

  const mapX = useCallback((t) => pad.left + t * innerW, [pad.left, innerW]);
  const mapY = useCallback(
    (v) => pad.top + ((yMax - v) / (yMax - yMin)) * innerH,
    [pad.top, yMax, yMin, innerH]
  );

  const origPath = useMemo(
    () =>
      origPts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(2)} ${mapY(p.xVal).toFixed(2)}`)
        .join(' '),
    [origPts, mapX, mapY]
  );

  const origAreaPath = useMemo(() => {
    if (origPts.length === 0) return '';
    const zeroY = mapY(0).toFixed(2);
    return `${origPath} L ${mapX(1).toFixed(2)} ${zeroY} L ${mapX(0).toFixed(2)} ${zeroY} Z`;
  }, [origPts, origPath, mapX, mapY]);

  const quantPath = useMemo(() => {
    const cmds = [];
    for (let i = 0; i < stepPts.length; i += 1) {
      const x = mapX(stepPts[i].t);
      const y = mapY(stepPts[i].qVal);
      if (i === 0) cmds.push(`M ${x.toFixed(2)} ${y.toFixed(2)}`);
      else {
        cmds.push(`L ${x.toFixed(2)} ${mapY(stepPts[i - 1].qVal).toFixed(2)}`);
        cmds.push(`L ${x.toFixed(2)} ${y.toFixed(2)}`);
      }
    }
    return cmds.join(' ');
  }, [stepPts, mapX, mapY]);

  const errPath = useMemo(
    () =>
      errPts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(2)} ${mapY(p.err).toFixed(2)}`)
        .join(' '),
    [errPts, mapX, mapY]
  );

  const tTicks = useMemo(() => [0, 0.25, 0.5, 0.75, 1.0], []);
  const yTicks = useMemo(() => generateTicks(-amplitude, amplitude, 5), [amplitude]);

  return (
    <ChartBox
      title="Resolution & Signal Quality over [−A, A]"
      minHeightClass="h-[395px] sm:h-[435px] lg:h-[470px]"
      headerMeta={
        <span>
          L = {L} · Δ = {fmtTrim(deltaFull, 4)} V
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-3.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] bg-[#0284C7] inline-block" />
            <span>Original x(t)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[3px] bg-[#7C3AED] inline-block" />
            <span>Quantized x̂[n]</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.2px] bg-[#0D9488] inline-block" />
            <span>Error e_q[n]</span>
          </span>
        </div>
      }
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F1F5F9]">
          <div className="flex items-center gap-1">
            <span className="font-sans text-[12px] text-[#64748B] mr-1">Compare bits:</span>
            {[1, 2, 3, 4, 6, 8].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => onSelectBits(b)}
                className={`px-2 py-0.5 rounded-md border font-mono text-[11.5px] font-semibold cursor-pointer transition-colors ${
                  nBits === b
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-[#FFFFFF]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF]'
                }`}
              >
                {b}b
              </button>
            ))}
          </div>
          <span className="font-sans text-[11.5px] text-[#475569]">
            More bits per sample increase PCM bit rate at fixed sampling rate.
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          <defs>
            <linearGradient id="fsOrigGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#0284C7" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {tTicks.map((tv) => {
            const x = mapX(tv);
            return (
              <g key={`rt-${tv}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 16}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtNum(tv, 2)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`ry-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {fmtTrim(yv, 2)}
                </text>
              </g>
            );
          })}

          <line
            x1={pad.left}
            y1={mapY(0)}
            x2={pad.left + innerW}
            y2={mapY(0)}
            stroke="#64748B"
            strokeWidth={1.2}
          />

          <path d={origAreaPath} fill="url(#fsOrigGrad)" />
          <path d={origPath} fill="none" stroke="#0284C7" strokeWidth={2.5} strokeOpacity={0.92} />
          <path d={quantPath} fill="none" stroke={CHART_COLORS.primary} strokeWidth={3.2} />
          <path d={errPath} fill="none" stroke="#0D9488" strokeWidth={2.2} strokeDasharray="4 2.5" />

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Time t (s)
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Amplitude (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * 7. SQNR (dB) vs Number of Bits (1 to 8)
 * ============================================================================ */
export function SqnrCurveChart({ nBits, sqnrStats, onSelectBits = null }) {
  const [containerRef, size] = usePlotSize(680, 430);
  const plotW = Math.max(380, size.width);
  const plotH = Math.max(310, size.height);
  const pad = { top: 30, right: 28, bottom: 46, left: 60 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const points = useMemo(() => {
    const arr = [];
    for (let b = 1; b <= 8; b += 1) {
      const db = 10 * Math.log10(1.5) + 20 * b * Math.log10(2);
      arr.push({ b, db });
    }
    return arr;
  }, []);

  const dbMin = 0;
  const dbMax = 56;

  const mapX = useCallback(
    (b) => pad.left + ((b - 1) / 7) * innerW,
    [pad.left, innerW]
  );
  const mapY = useCallback(
    (db) => pad.top + ((dbMax - db) / (dbMax - dbMin)) * innerH,
    [pad.top, innerH]
  );

  const linePath = useMemo(
    () =>
      points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.b).toFixed(2)} ${mapY(p.db).toFixed(2)}`)
        .join(' '),
    [points, mapX, mapY]
  );

  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const baseY = mapY(0).toFixed(2);
    return `${linePath} L ${mapX(8).toFixed(2)} ${baseY} L ${mapX(1).toFixed(2)} ${baseY} Z`;
  }, [points, linePath, mapX, mapY]);

  const activePt = points[nBits - 1];
  const examplePt = points[7]; // nq = 8 -> 49.9 dB
  const yTicks = [0, 10, 20, 30, 40, 50];

  return (
    <ChartBox
      title="Ideal Full-Scale SQNR vs. Bit Depth (n_q)"
      minHeightClass="h-[395px] sm:h-[435px] lg:h-[470px]"
      headerMeta={<span>+6.02 dB per additional bit</span>}
      legend={
        <div className="flex flex-wrap items-center gap-3.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[3px] bg-[#7C3AED] inline-block rounded-full" />
            <span>SQNR_dB ≈ 1.76 + 6.02·n_q</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C] inline-block" />
            <span>Current (n_q = {nBits}: {fmtNum(sqnrStats.sqnrDb, 1)} dB)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] inline-block" />
            <span>8-bit example (49.9 dB)</span>
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          <defs>
            <linearGradient id="sqnrAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {points.map((p) => {
            const x = mapX(p.b);
            return (
              <g key={`sb-${p.b}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 16}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={p.b === nBits ? 700 : 500}
                  fill={p.b === nBits ? '#6D28D9' : '#475569'}
                  className="font-mono"
                >
                  {p.b}
                </text>
              </g>
            );
          })}

          {yTicks.map((db) => {
            const y = mapY(db);
            return (
              <g key={`sdb-${db}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="#475569"
                  className="font-mono"
                >
                  {db}
                </text>
              </g>
            );
          })}

          <line
            x1={pad.left}
            y1={mapY(0)}
            x2={pad.left + innerW}
            y2={mapY(0)}
            stroke="#64748B"
            strokeWidth={1.3}
          />

          {/* Gradient fill under curve */}
          <path d={areaPath} fill="url(#sqnrAreaGrad)" />

          {/* Step rise indicator between active bit and next bit (or previous bit if nq=8) */}
          {(() => {
            const b1 = nBits < 8 ? nBits : 7;
            const b2 = b1 + 1;
            const p1 = points[b1 - 1];
            const p2 = points[b2 - 1];
            const x1 = mapX(p1.b);
            const y1 = mapY(p1.db);
            const x2 = mapX(p2.b);
            const y2 = mapY(p2.db);
            return (
              <g>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y1}
                  stroke="#0D9488"
                  strokeWidth={1.8}
                  strokeDasharray="3 2"
                />
                <line
                  x1={x2}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#0D9488"
                  strokeWidth={2}
                />
                <rect
                  x={x2 - 64}
                  y={(y1 + y2) / 2 + 2}
                  width={58}
                  height={16}
                  rx={4}
                  fill="#FFFFFF"
                  fillOpacity={0.92}
                />
                <text
                  x={x2 - 6}
                  y={(y1 + y2) / 2 + 13}
                  textAnchor="end"
                  fontSize={10.5}
                  fontWeight={700}
                  fill="#0F766E"
                  className="font-mono"
                >
                  +6.02 dB
                </text>
              </g>
            );
          })()}

          <path d={linePath} fill="none" stroke={CHART_COLORS.primary} strokeWidth={3.4} />

          {/* Crosshairs to active point */}
          <line
            x1={mapX(activePt.b)}
            y1={mapY(0)}
            x2={mapX(activePt.b)}
            y2={mapY(activePt.db)}
            stroke="#EA580C"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
          <line
            x1={pad.left}
            y1={mapY(activePt.db)}
            x2={mapX(activePt.b)}
            y2={mapY(activePt.db)}
            stroke="#EA580C"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />

          {/* Points (interactive when onSelectBits is provided) */}
          {points.map((p) => {
            const isActive = p.b === nBits;
            const isEx = p.b === 8;
            return (
              <g
                key={`spt-${p.b}`}
                onClick={onSelectBits ? () => onSelectBits(p.b) : undefined}
                className={onSelectBits ? 'cursor-pointer' : ''}
              >
                {onSelectBits && (
                  <circle cx={mapX(p.b)} cy={mapY(p.db)} r={15} fill="transparent" />
                )}
                {isActive && (
                  <circle
                    cx={mapX(p.b)}
                    cy={mapY(p.db)}
                    r={10}
                    fill="#EA580C"
                    fillOpacity={0.16}
                  />
                )}
                <circle
                  cx={mapX(p.b)}
                  cy={mapY(p.db)}
                  r={isActive ? 6.2 : isEx ? 5.2 : 4}
                  fill={isActive ? '#EA580C' : isEx ? '#16A34A' : CHART_COLORS.primary}
                  stroke="#FFFFFF"
                  strokeWidth={1.6}
                />
              </g>
            );
          })}

          {/* 8-bit label */}
          <rect
            x={mapX(examplePt.b) - 114}
            y={mapY(examplePt.db) - 24}
            width={106}
            height={17}
            rx={4}
            fill="#FFFFFF"
            fillOpacity={0.92}
          />
          <text
            x={mapX(examplePt.b) - 12}
            y={mapY(examplePt.db) - 12}
            textAnchor="end"
            fontSize={10.5}
            fontWeight={700}
            fill="#15803D"
            className="font-mono"
          >
            n_q=8: 49.9 dB
          </text>

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Bits per sample n_q
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11.5}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            SQNR (dB)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * 8. Side-by-Side Uniform vs Nonuniform Quantization Comparison
 * ============================================================================ */
export function ComparisonStaircaseCard({
  kind,
  title,
  subtitle,
  xMin,
  xMax,
  intervals,
  sampleX,
  onSampleChange = null,
}) {
  const [containerRef, size] = usePlotSize(640, 430);
  const draggingRef = useRef(false);
  const plotW = Math.max(360, size.width);
  const plotH = Math.max(310, size.height);
  const pad = { top: 30, right: 24, bottom: 46, left: 58 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const span = Math.max(0.1, xMax - xMin);
  const margin = span * 0.06;
  const domMin = xMin - margin;
  const domMax = xMax + margin;

  const mapX = useCallback(
    (v) => pad.left + ((v - domMin) / (domMax - domMin)) * innerW,
    [pad.left, domMin, domMax, innerW]
  );
  const mapY = useCallback(
    (v) => pad.top + ((domMax - v) / (domMax - domMin)) * innerH,
    [pad.top, domMax, domMin, innerH]
  );

  const updateSampleFromPointer = useCallback(
    (clientX, svgEl) => {
      if (!onSampleChange || !svgEl) return;
      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((clientX - rect.left) / rect.width) * plotW;
      const t = Math.max(0, Math.min(1, (svgX - pad.left) / innerW));
      const val = domMin + t * (domMax - domMin);
      const clamped = Math.max(xMin, Math.min(xMax, val));
      onSampleChange(Number(clamped.toFixed(2)));
    },
    [onSampleChange, plotW, pad.left, innerW, domMin, domMax, xMin, xMax]
  );

  const ticks = useMemo(() => generateTicks(xMin, xMax, 5), [xMin, xMax]);

  const staircasePath = useMemo(() => {
    if (!intervals || intervals.length === 0) return '';
    const cmds = [];
    cmds.push(`M ${mapX(domMin).toFixed(2)} ${mapY(intervals[0].level).toFixed(2)}`);
    for (let i = 0; i < intervals.length; i += 1) {
      const iv = intervals[i];
      cmds.push(`L ${mapX(iv.lower).toFixed(2)} ${mapY(iv.level).toFixed(2)}`);
      cmds.push(`L ${mapX(iv.upper).toFixed(2)} ${mapY(iv.level).toFixed(2)}`);
    }
    cmds.push(`L ${mapX(domMax).toFixed(2)} ${mapY(intervals[intervals.length - 1].level).toFixed(2)}`);
    return cmds.join(' ');
  }, [intervals, domMin, domMax, mapX, mapY]);

  const sampleMapped = useMemo(() => {
    const res = quantizeNonuniform(sampleX, intervals);
    const iv = intervals[res.index];
    return {
      qVal: res.quantized,
      err: sampleX - res.quantized,
      interval: iv,
      localStep: iv ? iv.upper - iv.lower : 0,
    };
  }, [sampleX, intervals]);

  const strokeCol = kind === 'uniform' ? CHART_COLORS.primary : '#0D9488';
  const showLines = intervals.length <= 32;
  const center = (xMin + xMax) / 2;

  return (
    <ChartBox
      title={title}
      minHeightClass="h-[395px] sm:h-[435px] lg:h-[470px]"
      headerMeta={
        <span>
          {intervals.length} levels · local step {fmtTrim(sampleMapped.localStep, 3)} V
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-3.5 text-[12px]">
          <span>{subtitle}</span>
          <span className="font-mono font-semibold" style={{ color: strokeCol }}>
            x̂ = {fmtTrim(sampleMapped.qVal, 3)} V (e_q = {sampleMapped.err >= 0 ? '+' : ''}
            {fmtNum(sampleMapped.err, 3)} V)
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className={`w-full h-full select-none ${onSampleChange ? 'cursor-crosshair' : ''}`}
          onPointerDown={(e) => {
            if (!onSampleChange) return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateSampleFromPointer(e.clientX, e.currentTarget);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current || !onSampleChange) return;
            updateSampleFromPointer(e.clientX, e.currentTarget);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          {/* Low-amplitude center zone highlight */}
          <rect
            x={mapX(center - span * 0.16)}
            y={pad.top}
            width={Math.max(2, mapX(center + span * 0.16) - mapX(center - span * 0.16))}
            height={innerH}
            fill={kind === 'nonuniform' ? 'rgba(13, 148, 136, 0.10)' : 'rgba(124, 58, 237, 0.05)'}
          />

          {/* Active interval band */}
          {sampleMapped.interval && (
            <rect
              x={mapX(sampleMapped.interval.lower)}
              y={pad.top}
              width={Math.max(
                2,
                mapX(sampleMapped.interval.upper) - mapX(sampleMapped.interval.lower)
              )}
              height={innerH}
              fill={kind === 'nonuniform' ? 'rgba(13, 148, 136, 0.16)' : 'rgba(124, 58, 237, 0.12)'}
            />
          )}

          {ticks.map((tv) => {
            const x = mapX(tv);
            const y = mapY(tv);
            return (
              <g key={`ct-${tv}`}>
                <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke="#E2E8F0" strokeWidth={1} />
                <line x1={pad.left} y1={y} x2={pad.left + innerW} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                <text x={x} y={plotH - 16} textAnchor="middle" fontSize={11} fill="#475569" className="font-mono">
                  {fmtTrim(tv, 2)}
                </text>
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize={11} fill="#475569" className="font-mono">
                  {fmtTrim(tv, 2)}
                </text>
              </g>
            );
          })}

          {showLines &&
            intervals.map((iv) => (
              <line
                key={`div-${iv.index}`}
                x1={mapX(iv.lower)}
                y1={pad.top}
                x2={mapX(iv.lower)}
                y2={pad.top + innerH}
                stroke={strokeCol}
                strokeOpacity={0.28}
                strokeWidth={1}
              />
            ))}

          <line
            x1={mapX(xMin)}
            y1={mapY(xMin)}
            x2={mapX(xMax)}
            y2={mapY(xMax)}
            stroke="#94A3B8"
            strokeWidth={1.4}
            strokeDasharray="5 4"
          />

          <path
            d={staircasePath}
            fill="none"
            stroke={strokeCol}
            strokeWidth={3.3}
            strokeLinejoin="round"
          />

          {/* Same input sample marker on both graphs */}
          <line
            x1={mapX(Math.max(domMin, Math.min(domMax, sampleX)))}
            y1={pad.top + innerH}
            x2={mapX(Math.max(domMin, Math.min(domMax, sampleX)))}
            y2={mapY(sampleMapped.qVal)}
            stroke="#EA580C"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
          <circle
            cx={mapX(Math.max(domMin, Math.min(domMax, sampleX)))}
            cy={mapY(sampleMapped.qVal)}
            r={5.2}
            fill="#EA580C"
            stroke="#FFFFFF"
            strokeWidth={1.7}
          />

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={11}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Input x (V)
          </text>
          <text
            x={pad.left + 4}
            y={pad.top - 10}
            textAnchor="start"
            fontSize={11}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Output x̂ (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
