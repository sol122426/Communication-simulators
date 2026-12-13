import React from 'react';
import { PDF_MIN, PDF_MAX } from './stationarityMath.js';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

const SUBSCRIPTS = ['₁', '₂', '₃', '₄'];

export function CombinedPdfChart({ bins, bellCurve, timeColors }) {
  const [plotRef, { width, height }] = usePlotSize(760, 260);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };

  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);
  const yMax = 0.52;

  const getX = (x) => padding.left + ((x - PDF_MIN) / (PDF_MAX - PDF_MIN)) * plotW;
  const getY = (d) => padding.top + (1 - Math.min(yMax, Math.max(0, d)) / yMax) * plotH;

  const buildPath = (key) =>
    bins
      .map(
        (b, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${getX(b.x).toFixed(1)} ${getY(b[key]).toFixed(1)}`
      )
      .join(' ');

  const bellPath = bellCurve
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${getX(pt.x).toFixed(1)} ${getY(pt.y).toFixed(1)}`
    )
    .join(' ');

  return (
    <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
      {[0, 0.2, 0.4].map((yt) => {
        const yPos = getY(yt);
        return (
          <g key={`cyt-${yt}`}>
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
              className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
            >
              {yt.toFixed(1)}
            </text>
          </g>
        );
      })}

      {[-3, -2, -1, 0, 1, 2, 3].map((xt) => {
        const xp = getX(xt);
        return (
          <g key={`cxt-${xt}`}>
            <line
              x1={xp}
              y1={padding.top}
              x2={xp}
              y2={height - padding.bottom}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={xp}
              y={height - padding.bottom + 17}
              textAnchor="middle"
              className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
            >
              {xt}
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

      {timeColors.map((color, idx) => (
        <path
          key={`pdf-curve-${idx}`}
          d={buildPath(`pdf${idx + 1}`)}
          fill="none"
          stroke={color}
          strokeWidth={2.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      <path
        d={bellPath}
        fill="none"
        stroke="#0F172A"
        strokeWidth={1.7}
        strokeDasharray="4 3"
        strokeLinecap="round"
      />

      <text
        x={padding.left + plotW / 2}
        y={height - 7}
        textAnchor="middle"
        className="text-[12.5px] font-sans font-medium fill-[#475569]"
      >
        Amplitude x
      </text>
      <text
        x={13}
        y={padding.top + plotH / 2}
        textAnchor="middle"
        transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
        className="text-[12.5px] font-sans font-medium fill-[#475569]"
      >
        Density f_X(x)
      </text>
      </svg>
    </div>
  );
}

export function AutocorrelationChart({ autocorr, currentTau, timeColors }) {
  const [plotRef, { width, height }] = usePlotSize(560, 310);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };

  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const tauMin = -300;
  const tauMax = 300;
  const rMin = -1.2;
  const rMax = 1.35;

  const getX = (tau) => padding.left + ((tau - tauMin) / (tauMax - tauMin)) * plotW;
  const getY = (r) => padding.top + (1 - (r - rMin) / (rMax - rMin)) * plotH;

  const { lags = [], rLags1 = [], rLags3 = [] } = autocorr || {};

  const path1 = lags
    .map(
      (tau, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${getX(tau).toFixed(1)} ${getY(rLags1[idx] || 0).toFixed(1)}`
    )
    .join(' ');

  const path3 = lags
    .map(
      (tau, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${getX(tau).toFixed(1)} ${getY(rLags3[idx] || 0).toFixed(1)}`
    )
    .join(' ');

  const currentTauClamped = Math.max(tauMin, Math.min(tauMax, currentTau || 0));
  const currentTauX = getX(currentTauClamped);

  let nearestR = null;
  if (lags.length > 0 && rLags1.length === lags.length) {
    let minD = Infinity;
    for (let i = 0; i < lags.length; i++) {
      const d = Math.abs(lags[i] - currentTauClamped);
      if (d < minD) {
        minD = d;
        nearestR = rLags1[i];
      }
    }
  }

  return (
    <ChartBox
      title="Autocorrelation R_X(t, t+τ)"
      minHeightClass="h-[295px] sm:h-[320px] lg:h-[345px]"
      headerMeta={
        <span className="font-mono text-[12px] text-[#6D28D9] font-medium tabular-nums">
          τ = {currentTau} ms
        </span>
      }
      legend={
        <div className="flex items-center gap-3 text-[12px] text-[#334155]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-[2.5px] rounded-full" style={{ backgroundColor: timeColors[0] }} />
            <span className="font-mono font-medium">R(t₁)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed" style={{ borderColor: timeColors[1] }} />
            <span className="font-mono font-medium">R(t₃)</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
        {[-1.0, 0, 1.0].map((yt) => {
          const yPos = getY(yt);
          return (
            <g key={`ayt-${yt}`}>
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
                className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
              >
                {yt.toFixed(1)}
              </text>
            </g>
          );
        })}

        {[-300, -150, 0, 150, 300].map((xt) => {
          const xp = getX(xt);
          return (
            <g key={`axt-${xt}`}>
              <line
                x1={xp}
                y1={padding.top}
                x2={xp}
                y2={height - padding.bottom}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={xp}
                y={height - padding.bottom + 17}
                textAnchor="middle"
                className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
              >
                {xt}
              </text>
            </g>
          );
        })}

        <line
          x1={padding.left}
          y1={getY(0)}
          x2={width - padding.right}
          y2={getY(0)}
          stroke="#94A3B8"
          strokeDasharray="4 3"
          strokeWidth={1}
        />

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

        <path
          d={path1}
          fill="none"
          stroke={timeColors[0]}
          strokeWidth={2.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={path3}
          fill="none"
          stroke={timeColors[1]}
          strokeWidth={2.5}
          strokeDasharray="5 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <SvgPlayhead
          x={currentTauX}
          yTop={padding.top}
          yBottom={height - padding.bottom}
          cy={nearestR !== null ? getY(nearestR) : null}
        />

        <text
          x={padding.left + plotW / 2}
          y={height - 7}
          textAnchor="middle"
          className="text-[12.5px] font-sans font-medium fill-[#475569]"
        >
          Lag τ (ms)
        </text>
        <text
          x={13}
          y={padding.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
          className="text-[12.5px] font-sans font-medium fill-[#475569]"
        >
          R_X(τ)
        </text>
        </svg>
      </div>
    </ChartBox>
  );
}

export function SingleTimePdfChart({
  index,
  bins,
  bellCurve,
  color,
  mean = 0,
  variance = 1,
  sampleTime = 150,
}) {
  const [plotRef, { width, height }] = usePlotSize(220, 155);
  const padding = { top: 6, right: 8, bottom: 22, left: 22 };

  const plotW = Math.max(80, width - padding.left - padding.right);
  const plotH = Math.max(50, height - padding.top - padding.bottom);
  const yMax = 0.52;

  const getX = (x) => padding.left + ((x - PDF_MIN) / (PDF_MAX - PDF_MIN)) * plotW;
  const getY = (d) => padding.top + (1 - Math.min(yMax, Math.max(0, d)) / yMax) * plotH;
  const baseY = getY(0);

  const pdfKey = `pdf${index + 1}`;
  const curveCoords = bins.map(
    (b, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(b.x).toFixed(1)} ${getY(b[pdfKey] || 0).toFixed(1)}`
  );
  const empiricalPath = curveCoords.join(' ');
  const empiricalArea =
    bins.length > 0
      ? `${empiricalPath} L ${getX(bins[bins.length - 1].x).toFixed(1)} ${baseY.toFixed(1)} L ${getX(bins[0].x).toFixed(1)} ${baseY.toFixed(1)} Z`
      : '';
  const bellPath = bellCurve
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${getX(pt.x).toFixed(1)} ${getY(pt.y).toFixed(1)}`
    )
    .join(' ');

  return (
    <div className="p-2 h-full flex flex-col gap-1 bg-[#FFFFFF] border border-[#E2E8F0] rounded-lg">
      <div className="flex items-center justify-between gap-1 shrink-0">
        <span className="text-[12px] font-medium text-[#334155] flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="font-mono tabular-nums">t{SUBSCRIPTS[index]}={sampleTime}</span>
        </span>
        <span className="text-[11px] font-mono font-medium text-[#6D28D9] tabular-nums">
          μ={mean.toFixed(1)} σ²={variance.toFixed(1)}
        </span>
      </div>

      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={baseY}
          stroke="#64748B"
          strokeWidth={1.3}
        />
        <line
          x1={padding.left}
          y1={baseY}
          x2={width - padding.right}
          y2={baseY}
          stroke="#64748B"
          strokeWidth={1.3}
        />

        {empiricalArea && <path d={empiricalArea} fill={color} fillOpacity={0.16} />}
        {empiricalPath && (
          <path
            d={empiricalPath}
            fill="none"
            stroke={color}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <path
          d={bellPath}
          fill="none"
          stroke="#0F172A"
          strokeOpacity={0.8}
          strokeWidth={1.4}
          strokeDasharray="3 2"
        />

        {[-3, 0, 3].map((xt) => (
          <text
            key={`sxt-${xt}`}
            x={getX(xt)}
            y={height - 5}
            textAnchor="middle"
            className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
          >
            {xt}
          </text>
        ))}
        </svg>
      </div>
    </div>
  );
}
