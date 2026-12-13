import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

/**
 * Graph-First Time-Domain Waveform Chart for SSB-AM Signals
 */
export function SsbWaveformChart({
  title,
  points,
  valueKey,
  strokeColor,
  primaryLabel,
  compareKey = null,
  compareColor = '#7C3AED',
  compareLabel = 'Original',
  yBound: forcedYBound = null,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
  wide = false,
  playheadNorm = null,
}) {
  const [plotRef, { width, height: chartHeight }] = usePlotSize(wide ? 580 : 480, 280);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, chartHeight - padding.top - padding.bottom);

  const yBound = useMemo(() => {
    if (forcedYBound) return forcedYBound;
    let peak = 1.0;
    for (let i = 0; i < points.length; i++) {
      peak = Math.max(peak, Math.abs(points[i][valueKey]));
      if (compareKey) peak = Math.max(peak, Math.abs(points[i][compareKey]));
    }
    const raw = peak * 1.15;
    const step = raw <= 2 ? 0.5 : 1;
    return Math.ceil(raw / step) * step;
  }, [points, valueKey, compareKey, forcedYBound]);

  const yTicks = [-yBound, 0, yBound];
  const maxIdx = Math.max(1, points.length - 1);
  const getX = (idx) => padding.left + (idx / maxIdx) * plotW;
  const getY = (val) => padding.top + (1 - (val + yBound) / (2 * yBound || 1)) * plotH;

  const { mainPath, cmpPath } = useMemo(() => {
    const main = points
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt[valueKey]).toFixed(1)}`
      )
      .join(' ');
    const cmp = compareKey
      ? points
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt[compareKey]).toFixed(1)}`
          )
          .join(' ')
      : '';
    return { mainPath: main, cmpPath: cmp };
  }, [points, valueKey, compareKey, yBound, plotW, plotH, padding.left, padding.top]);

  let playX = null;
  let playY = null;
  if (typeof playheadNorm === 'number' && Number.isFinite(playheadNorm) && points.length > 1) {
    const clamped = Math.max(0, Math.min(1, playheadNorm));
    const idx = Math.min(points.length - 1, Math.max(0, Math.round(clamped * (points.length - 1))));
    playX = getX(idx);
    playY = getY(points[idx][valueKey]);
  }

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          {compareKey && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-4 border-t-2 border-dashed inline-block"
                style={{ borderColor: compareColor }}
              />
              <span>{compareLabel}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span
              className="w-4 h-[2.5px] rounded-full inline-block"
              style={{ backgroundColor: strokeColor }}
            />
            <span>{primaryLabel}</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${chartHeight}`} className="w-full h-full select-none block">
          {yTicks.map((yt) => {
            const yPos = getY(yt);
            return (
              <g key={`yt-${yt}`}>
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
                  {yt.toFixed(1)}
                </text>
              </g>
            );
          })}

          {[
            { label: '0.0', x: padding.left, anchor: 'start' },
            { label: '0.5', x: padding.left + plotW / 2, anchor: 'middle' },
            { label: '1.0', x: width - padding.right, anchor: 'end' },
          ].map((tick) => (
            <g key={tick.label}>
              <line
                x1={tick.x}
                y1={padding.top}
                x2={tick.x}
                y2={chartHeight - padding.bottom}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={tick.x}
                y={chartHeight - padding.bottom + 17}
                textAnchor={tick.anchor}
                className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Zero Reference & L-Frame Axes */}
          <line
            x1={padding.left}
            y1={getY(0)}
            x2={width - padding.right}
            y2={getY(0)}
            stroke="#CBD5E1"
            strokeDasharray="4 3"
            strokeWidth={1.2}
          />
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={chartHeight - padding.bottom}
            stroke="#64748B"
            strokeWidth={1.6}
          />
          <line
            x1={padding.left}
            y1={chartHeight - padding.bottom}
            x2={width - padding.right}
            y2={chartHeight - padding.bottom}
            stroke="#64748B"
            strokeWidth={1.6}
          />

          {cmpPath && (
            <path
              d={cmpPath}
              fill="none"
              stroke={compareColor}
              strokeOpacity={0.9}
              strokeWidth={2.0}
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
          )}

          <path
            d={mainPath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={2.6}
            strokeLinejoin="round"
          />

          <SvgPlayhead
            x={playX}
            yTop={padding.top}
            yBottom={chartHeight - padding.bottom}
            cy={playY}
            visible={playX !== null}
          />

          <text
            x={padding.left + plotW / 2}
            y={chartHeight - 7}
            textAnchor="middle"
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            Time t (s)
          </text>
          <text
            x={12}
            y={padding.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${padding.top + plotH / 2})`}
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            Amp (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/**
 * Graph-First AM Frequency Spectrum (USB & LSB + Bandpass Filter)
 */
export function SsbSpectrumChart({
  title,
  peaks,
  fc,
  fMax,
  filterWindow = null,
  accentColor = '#0D9488',
  wide = false,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
}) {
  const [plotRef, { width, height }] = usePlotSize(wide ? 580 : 480, 280);
  const padding = { top: 20, right: 14, bottom: 42, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const yMax = useMemo(() => {
    let peak = 1.0;
    for (let i = 0; i < peaks.length; i++) peak = Math.max(peak, peaks[i].amp);
    const padded = peak * 1.3;
    return Math.ceil(padded * 2) / 2;
  }, [peaks]);

  const yTicks = [0, yMax / 2, yMax];
  const getX = (f) => padding.left + (Math.min(fMax, Math.max(0, f)) / fMax) * plotW;
  const getY = (a) => padding.top + (1 - Math.min(yMax, Math.max(0, a)) / yMax) * plotH;
  const baseY = getY(0);
  const fTicks = [0, 5, 10, 15, 20, 25, 30];

  const continuousPeaks = useMemo(() => {
    const sigma = Math.max(0.55, fMax * 0.024);
    const steps = 160;
    return peaks.map((pk) => {
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const f = (i / steps) * fMax;
        const val = pk.amp * Math.exp(-((f - pk.freq) * (f - pk.freq)) / (2 * sigma * sigma));
        pts.push({ x: getX(f), y: getY(val) });
      }
      const lineD = pts
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ');
      const areaD = `${lineD} L ${getX(fMax).toFixed(1)} ${baseY.toFixed(1)} L ${getX(0).toFixed(1)} ${baseY.toFixed(1)} Z`;
      return { pk, lineD, areaD };
    });
  }, [peaks, fMax, yMax, baseY, plotW, plotH, padding.left, padding.top]);

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>Passed ({filterWindow?.label || 'Active'})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#DC2626] inline-block" />
            <span>Rejected sideband</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
          {yTicks.map((yt) => {
            const yPos = getY(yt);
            return (
              <g key={`spec-yt-${yt}`}>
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
                  {yt.toFixed(1)}
                </text>
              </g>
            );
          })}

          {fTicks.map((ft) => {
            const xp = getX(ft);
            return (
              <g key={`spec-xt-${ft}`}>
                <line
                  x1={xp}
                  y1={padding.top}
                  x2={xp}
                  y2={height - padding.bottom}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={xp}
                  y={height - padding.bottom + 17}
                  textAnchor="middle"
                  className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {ft}
                </text>
              </g>
            );
          })}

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

          {/* Bandpass Filter Window (Light Tint + Dashed Border) */}
          {filterWindow && (
            <rect
              x={getX(filterWindow.low)}
              y={padding.top}
              width={Math.max(4, getX(filterWindow.high) - getX(filterWindow.low))}
              height={plotH}
              fill={accentColor}
              fillOpacity={0.11}
              stroke={accentColor}
              strokeOpacity={0.9}
              strokeDasharray="4 3"
              strokeWidth={1.5}
              rx={2}
            />
          )}

          {/* Carrier Reference */}
          <line
            x1={getX(fc)}
            y1={padding.top}
            x2={getX(fc)}
            y2={baseY}
            stroke="#64748B"
            strokeDasharray="4 3"
            strokeWidth={1.3}
          />
          <text
            x={getX(fc)}
            y={padding.top - 6}
            textAnchor="middle"
            className="text-[12px] font-mono font-semibold fill-[#334155] tabular-nums"
          >
            fc = {fc} Hz
          </text>

          {/* Continuous Sideband Lobes */}
          {continuousPeaks.map(({ pk, lineD, areaD }) => {
            const px = getX(pk.freq);
            const py = getY(pk.amp);
            const color = pk.active ? '#0D9488' : '#DC2626';
            const isDual = peaks.length > 1;
            const anchor = !isDual ? 'middle' : pk.label === 'LSB' ? 'end' : 'start';
            const labelX = !isDual
              ? px
              : pk.label === 'LSB'
              ? Math.max(padding.left + 85, px - 8)
              : Math.min(width - padding.right - 85, px + 8);
            return (
              <g key={`${pk.label}-${pk.freq}`}>
                <path
                  d={areaD}
                  fill={color}
                  fillOpacity={pk.active ? 0.16 : 0.08}
                />
                <path
                  d={lineD}
                  fill="none"
                  stroke={color}
                  strokeWidth={pk.active ? 2.8 : 2.1}
                  strokeDasharray={pk.active ? undefined : '5 3'}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={pk.active ? 1 : 0.85}
                />
                <text
                  x={labelX}
                  y={Math.max(padding.top + 14, py - 8)}
                  textAnchor={anchor}
                  paintOrder="stroke"
                  stroke="#F8F9FC"
                  strokeWidth="3"
                  className="text-[12px] font-mono font-semibold fill-[#0F172A] tabular-nums"
                >
                  {pk.label} ({pk.freq.toFixed(1)})
                </text>
              </g>
            );
          })}

          <text
            x={padding.left + plotW / 2}
            y={height - 7}
            textAnchor="middle"
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            Frequency f (Hz)
          </text>
          <text
            x={12}
            y={padding.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${padding.top + plotH / 2})`}
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            Mag
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
