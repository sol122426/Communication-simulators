import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

/**
 * Time-Domain Waveform Chart for VSB Modulation & Demodulation.
 */
export function VsbWaveformChart({
  title,
  points,
  valueKey,
  strokeColor,
  primaryLabel,
  duration = 1.0,
  compareKey = null,
  compareColor = '#7C3AED',
  compareLabel = 'Original m(t)',
  yBound: forcedYBound = null,
  minHeightClass = 'h-[240px] sm:h-[260px] lg:h-[275px]',
  playheadNorm = null,
  footerMeta = null,
}) {
  const [plotRef, { width, height: chartHeight }] = usePlotSize(480, 250);
  const padding = { top: 14, right: 16, bottom: 40, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, chartHeight - padding.top - padding.bottom);

  const yBound = useMemo(() => {
    if (forcedYBound) return forcedYBound;
    let peak = 0.5;
    for (let i = 0; i < points.length; i++) {
      peak = Math.max(peak, Math.abs(points[i][valueKey] || 0));
      if (compareKey) peak = Math.max(peak, Math.abs(points[i][compareKey] || 0));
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

  const timeTicks = [
    { label: '0.0', x: padding.left, anchor: 'start' },
    { label: (duration * 0.5).toFixed(1), x: padding.left + plotW / 2, anchor: 'middle' },
    { label: duration.toFixed(1), x: width - padding.right, anchor: 'end' },
  ];

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      headerMeta={footerMeta}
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
                  className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {yt.toFixed(1)}
                </text>
              </g>
            );
          })}

          {timeTicks.map((tick, idx) => (
            <g key={`tt-${idx}`}>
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
                y={chartHeight - padding.bottom + 16}
                textAnchor={tick.anchor}
                className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
              >
                {tick.label}
              </text>
            </g>
          ))}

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
            strokeWidth={1.5}
          />
          <line
            x1={padding.left}
            y1={chartHeight - padding.bottom}
            x2={width - padding.right}
            y2={chartHeight - padding.bottom}
            stroke="#64748B"
            strokeWidth={1.5}
          />

          {cmpPath && (
            <path
              d={cmpPath}
              fill="none"
              stroke={compareColor}
              strokeOpacity={0.88}
              strokeWidth={2.0}
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
          )}

          <path
            d={mainPath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={2.3}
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
            y={chartHeight - 6}
            textAnchor="middle"
            className="text-[11.5px] font-sans font-medium fill-[#475569]"
          >
            Time t (s)
          </text>
          <text
            x={13}
            y={padding.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
            className="text-[11.5px] font-sans font-medium fill-[#475569]"
          >
            Amp (V)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/**
 * VSB Filter Frequency Response H(f) & Complementary Symmetry Chart
 * Proves H(f + fc) + H(f - fc) = 1 for |f| <= W.
 */
export function VsbFilterChart({
  sim,
  minHeightClass = 'h-[285px] sm:h-[305px] lg:h-[320px]',
}) {
  const [plotRef, { width, height }] = usePlotSize(500, 285);
  const { params, W, fv, spectrumCurve, regions } = sim;
  const { fc, sideband } = params;

  const padding = { top: 24, right: 16, bottom: 40, left: 50 };
  const plotW = Math.max(130, width - padding.left - padding.right);
  const plotH = Math.max(95, height - padding.top - padding.bottom);

  const span = Math.max(W * 1.9, 6);
  const fMin = Math.max(0, Math.floor(fc - span));
  const fMaxView = Math.ceil(fc + span);
  const yMax = 1.16;

  const getX = (f) => padding.left + ((f - fMin) / Math.max(1e-6, fMaxView - fMin)) * plotW;
  const getY = (val) => padding.top + (1 - Math.max(0, Math.min(yMax, val)) / yMax) * plotH;

  const visibleCurve = useMemo(
    () => spectrumCurve.filter((pt) => pt.f >= fMin && pt.f <= fMaxView),
    [spectrumCurve, fMin, fMaxView]
  );

  const { hPath, mirrorPath, sumPath, fillArea } = useMemo(() => {
    if (visibleCurve.length < 2) {
      return { hPath: '', mirrorPath: '', sumPath: '', fillArea: '' };
    }
    const h = visibleCurve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt.H).toFixed(1)}`)
      .join(' ');
    const m = visibleCurve
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt.Hmirror).toFixed(1)}`
      )
      .join(' ');
    const sumPts = visibleCurve.filter((pt) => pt.Hsum !== null);
    const s = sumPts
      .map(
        (pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt.Hsum).toFixed(1)}`
      )
      .join(' ');
    const baseY = getY(0);
    const area = `${h} L ${getX(visibleCurve[visibleCurve.length - 1].f).toFixed(1)} ${baseY.toFixed(1)} L ${getX(visibleCurve[0].f).toFixed(1)} ${baseY.toFixed(1)} Z`;
    return { hPath: h, mirrorPath: m, sumPath: s, fillArea: area };
  }, [visibleCurve, fMin, fMaxView, plotW, plotH, padding.left, padding.top]);

  const fTicks = useMemo(() => {
    const step = span > 9 ? 4 : 2;
    const arr = [];
    const start = Math.ceil(fMin / step) * step;
    for (let f = start; f <= fMaxView; f += step) arr.push(f);
    return arr;
  }, [fMin, fMaxView, span]);

  const vestX1 = getX(Math.max(fMin, regions.vestigeStart));
  const vestX2 = getX(Math.min(fMaxView, regions.vestigeEnd));
  const fullX1 = getX(Math.max(fMin, regions.fullStart));
  const fullX2 = getX(Math.min(fMaxView, regions.fullEnd));

  return (
    <ChartBox
      title="Filter Frequency Response H(f)"
      minHeightClass={minHeightClass}
      headerMeta={
        <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#15803D] font-mono text-[11.5px] font-semibold">
          H(f+fc) + H(f−fc) = 1.00 (|f| ≤ W)
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>H(f)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#7C3AED] inline-block" />
            <span>H(2fc − f)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#16A34A] inline-block" />
            <span>Sum = 1</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
          {vestX2 > vestX1 && (
            <rect
              x={vestX1}
              y={padding.top}
              width={vestX2 - vestX1}
              height={plotH}
              fill="#F59E0B"
              fillOpacity={0.14}
            />
          )}
          {fullX2 > fullX1 && (
            <rect
              x={fullX1}
              y={padding.top}
              width={fullX2 - fullX1}
              height={plotH}
              fill="#0D9488"
              fillOpacity={0.08}
            />
          )}

          {[0, 0.5, 1.0].map((yt) => {
            const yp = getY(yt);
            return (
              <g key={`fy-${yt}`}>
                <line
                  x1={padding.left}
                  y1={yp}
                  x2={width - padding.right}
                  y2={yp}
                  stroke={yt === 1.0 ? '#CBD5E1' : '#E2E8F0'}
                  strokeDasharray={yt > 0 ? '4 3' : undefined}
                  strokeWidth={1}
                />
                <text
                  x={padding.left - 8}
                  y={yp + 4}
                  textAnchor="end"
                  className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {yt.toFixed(1)}
                </text>
              </g>
            );
          })}

          {fTicks.map((ft) => {
            const xp = getX(ft);
            return (
              <g key={`fx-${ft}`}>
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
                  y={height - padding.bottom + 16}
                  textAnchor="middle"
                  className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {ft}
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

          {/* Carrier fc reference */}
          <line
            x1={getX(fc)}
            y1={padding.top}
            x2={getX(fc)}
            y2={getY(0)}
            stroke="#475569"
            strokeDasharray="4 3"
            strokeWidth={1.3}
          />
          <text
            x={getX(fc)}
            y={padding.top - 7}
            textAnchor="middle"
            className="text-[11.5px] font-mono font-bold fill-[#0F172A] tabular-nums"
          >
            fc = {fc} Hz
          </text>

          {fillArea && <path d={fillArea} fill="#0D9488" fillOpacity={0.14} />}
          {mirrorPath && (
            <path
              d={mirrorPath}
              fill="none"
              stroke="#7C3AED"
              strokeWidth={1.8}
              strokeDasharray="5 3"
              opacity={0.85}
            />
          )}
          {sumPath && (
            <path
              d={sumPath}
              fill="none"
              stroke="#16A34A"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          )}
          {hPath && (
            <path
              d={hPath}
              fill="none"
              stroke="#0D9488"
              strokeWidth={2.8}
              strokeLinecap="round"
            />
          )}

          <circle
            cx={getX(fc)}
            cy={getY(0.5)}
            r={4.2}
            fill="#FFFFFF"
            stroke="#0D9488"
            strokeWidth={2.2}
          />

          <text
            x={sideband === 'USB' ? getX(fc + W * 0.6) : getX(fc - W * 0.6)}
            y={padding.top + 15}
            textAnchor="middle"
            className="text-[11px] font-sans font-semibold fill-[#0F766E]"
          >
            Full {sideband}
          </text>
          {fv > 0.1 && (
            <text
              x={(vestX1 + vestX2) / 2}
              y={padding.top + 28}
              textAnchor="middle"
              className="text-[10.5px] font-sans font-semibold fill-[#B45309]"
            >
              Vestige
            </text>
          )}

          <text
            x={padding.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="text-[11.5px] font-sans font-medium fill-[#475569]"
          >
            Frequency f (Hz)
          </text>
          <text
            x={13}
            y={padding.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
            className="text-[11.5px] font-sans font-medium fill-[#475569]"
          >
            |H(f)|
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/**
 * Interactive VSB Frequency Spectrum Chart
 * Clearly identifies: Carrier fc, USB, LSB, Fully Transmitted Sideband,
 * Remaining Vestigial Sideband, and Suppressed Frequency Region.
 */
export function VsbSpectrumChart({
  sim,
  minHeightClass = 'h-[285px] sm:h-[305px] lg:h-[320px]',
}) {
  const [plotRef, { width, height }] = usePlotSize(500, 285);
  const { params, fLsb, fUsb, vsbLsbAmp, vsbUsbAmp, fMax, spectrumCurve, regions, vsbBw } = sim;
  const { fc, sideband } = params;

  const padding = { top: 28, right: 16, bottom: 40, left: 50 };
  const plotW = Math.max(130, width - padding.left - padding.right);
  const plotH = Math.max(95, height - padding.top - padding.bottom);

  const yMax = useMemo(() => {
    let peak = 0.4;
    for (let i = 0; i < spectrumCurve.length; i++) {
      peak = Math.max(peak, spectrumCurve[i].dsbEnv, spectrumCurve[i].vsbEnv);
    }
    return Math.ceil(peak * 1.32 * 4) / 4;
  }, [spectrumCurve]);

  const getX = (f) => padding.left + (Math.max(0, Math.min(fMax, f)) / fMax) * plotW;
  const getY = (a) => padding.top + (1 - Math.max(0, Math.min(yMax, a)) / yMax) * plotH;
  const baseY = getY(0);

  const { dsbPath, vsbPath, vsbArea, fltPath } = useMemo(() => {
    if (spectrumCurve.length < 2) {
      return { dsbPath: '', vsbPath: '', vsbArea: '', fltPath: '' };
    }
    const dsb = spectrumCurve
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt.dsbEnv).toFixed(1)}`
      )
      .join(' ');
    const vsb = spectrumCurve
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt.vsbEnv).toFixed(1)}`
      )
      .join(' ');
    const area = `${vsb} L ${getX(fMax).toFixed(1)} ${baseY.toFixed(1)} L ${getX(0).toFixed(1)} ${baseY.toFixed(1)} Z`;
    const flt = spectrumCurve
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt.H * (yMax * 0.86)).toFixed(1)}`
      )
      .join(' ');
    return { dsbPath: dsb, vsbPath: vsb, vsbArea: area, fltPath: flt };
  }, [spectrumCurve, fMax, yMax, baseY, plotW, plotH, padding.left, padding.top]);

  const fTicks = useMemo(() => {
    const step = fMax > 40 ? 10 : 5;
    const arr = [];
    for (let f = 0; f <= fMax; f += step) arr.push(f);
    return arr;
  }, [fMax]);

  const supX1 = getX(regions.suppressedStart);
  const supX2 = getX(regions.suppressedEnd);
  const vestX1 = getX(regions.vestigeStart);
  const vestX2 = getX(regions.vestigeEnd);
  const fullX1 = getX(regions.fullStart);
  const fullX2 = getX(regions.fullEnd);

  const lsbLabel = sideband === 'LSB' ? 'LSB (Full)' : 'LSB (Vestige)';
  const usbLabel = sideband === 'USB' ? 'USB (Full)' : 'USB (Vestige)';

  return (
    <ChartBox
      title="VSB Frequency Spectrum"
      minHeightClass={minHeightClass}
      headerMeta={
        <span className="font-mono text-[11.5px] font-semibold text-[#6D28D9]">
          BW_VSB = {vsbBw.toFixed(2)} Hz
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>VSB Spectrum</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#7C3AED] inline-block" />
            <span>DSB-SC Input</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dotted border-[#EA580C] inline-block" />
            <span>Filter H(f)</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
          {/* Shaded Regions: Suppressed, Vestigial, Fully Transmitted */}
          {supX2 > supX1 && (
            <rect
              x={supX1}
              y={padding.top}
              width={supX2 - supX1}
              height={plotH}
              fill="#DC2626"
              fillOpacity={0.055}
            />
          )}
          {vestX2 > vestX1 && (
            <rect
              x={vestX1}
              y={padding.top}
              width={vestX2 - vestX1}
              height={plotH}
              fill="#F59E0B"
              fillOpacity={0.14}
            />
          )}
          {fullX2 > fullX1 && (
            <rect
              x={fullX1}
              y={padding.top}
              width={fullX2 - fullX1}
              height={plotH}
              fill="#0D9488"
              fillOpacity={0.08}
            />
          )}

          {[0, yMax / 2, yMax].map((yt) => {
            const yp = getY(yt);
            return (
              <g key={`sy-${yt}`}>
                <line
                  x1={padding.left}
                  y1={yp}
                  x2={width - padding.right}
                  y2={yp}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={padding.left - 8}
                  y={yp + 4}
                  textAnchor="end"
                  className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {yt.toFixed(2)}
                </text>
              </g>
            );
          })}

          {fTicks.map((ft) => {
            const xp = getX(ft);
            return (
              <g key={`sx-${ft}`}>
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
                  y={height - padding.bottom + 16}
                  textAnchor="middle"
                  className="text-[11.5px] font-mono font-medium fill-[#475569] tabular-nums"
                >
                  {ft}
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

          {/* Carrier fc */}
          <line
            x1={getX(fc)}
            y1={padding.top}
            x2={getX(fc)}
            y2={baseY}
            stroke="#475569"
            strokeDasharray="4 3"
            strokeWidth={1.4}
          />
          <text
            x={getX(fc)}
            y={padding.top - 8}
            textAnchor="middle"
            className="text-[11.5px] font-mono font-bold fill-[#0F172A]"
          >
            fc = {fc} Hz
          </text>

          {/* Filter Envelope */}
          {fltPath && (
            <path
              d={fltPath}
              fill="none"
              stroke="#EA580C"
              strokeWidth={1.7}
              strokeDasharray="3 3"
              opacity={0.85}
            />
          )}

          {/* Input DSB-SC */}
          {dsbPath && (
            <path
              d={dsbPath}
              fill="none"
              stroke="#7C3AED"
              strokeWidth={1.8}
              strokeDasharray="5 3"
              opacity={0.8}
            />
          )}

          {/* Output VSB */}
          {vsbArea && <path d={vsbArea} fill="#0D9488" fillOpacity={0.2} />}
          {vsbPath && (
            <path
              d={vsbPath}
              fill="none"
              stroke="#0D9488"
              strokeWidth={2.6}
              strokeLinejoin="round"
            />
          )}

          {/* Region Callouts */}
          {supX2 - supX1 > 20 && (
            <text
              x={(supX1 + supX2) / 2}
              y={padding.top + 14}
              textAnchor="middle"
              className="text-[10.5px] font-sans font-semibold fill-[#B91C1C]"
            >
              Suppressed
            </text>
          )}
          {vestX2 - vestX1 > 14 && (
            <text
              x={(vestX1 + vestX2) / 2}
              y={padding.top + 28}
              textAnchor="middle"
              className="text-[10.5px] font-sans font-semibold fill-[#B45309]"
            >
              Vestige
            </text>
          )}
          {fullX2 - fullX1 > 20 && (
            <text
              x={(fullX1 + fullX2) / 2}
              y={padding.top + 14}
              textAnchor="middle"
              className="text-[10.5px] font-sans font-semibold fill-[#0F766E]"
            >
              Transmitted
            </text>
          )}

          {/* LSB & USB Tone Markers */}
          <circle
            cx={getX(fLsb)}
            cy={getY(vsbLsbAmp)}
            r={3.5}
            fill={sideband === 'LSB' ? '#0D9488' : '#D97706'}
          />
          <text
            x={Math.max(padding.left + 44, getX(fLsb) - 6)}
            y={Math.max(padding.top + 42, getY(vsbLsbAmp) - 8)}
            textAnchor="end"
            paintOrder="stroke"
            stroke="#F8F9FC"
            strokeWidth={3}
            className="text-[11px] font-mono font-semibold fill-[#0F172A]"
          >
            {lsbLabel} ({fLsb.toFixed(1)})
          </text>

          <circle
            cx={getX(fUsb)}
            cy={getY(vsbUsbAmp)}
            r={3.5}
            fill={sideband === 'USB' ? '#0D9488' : '#D97706'}
          />
          <text
            x={Math.min(width - padding.right - 44, getX(fUsb) + 6)}
            y={Math.max(padding.top + 42, getY(vsbUsbAmp) - 8)}
            textAnchor="start"
            paintOrder="stroke"
            stroke="#F8F9FC"
            strokeWidth={3}
            className="text-[11px] font-mono font-semibold fill-[#0F172A]"
          >
            {usbLabel} ({fUsb.toFixed(1)})
          </text>

          <text
            x={padding.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="text-[11.5px] font-sans font-medium fill-[#475569]"
          >
            Frequency f (Hz)
          </text>
          <text
            x={13}
            y={padding.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
            className="text-[11.5px] font-sans font-medium fill-[#475569]"
          >
            Mag
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
