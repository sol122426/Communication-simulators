import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';

function EmptyChartState() {
  return (
    <div className="h-full min-h-[180px] flex items-center justify-center text-[14px] font-normal text-[#64748B] text-center px-3">
      Press Play to generate signals
    </div>
  );
}

/**
 * Graph-First Time-Domain Signal Chart
 */
export function TimeSeriesChart({
  title,
  waveformPoints,
  valueKey,
  strokeColor,
  yBound,
  referenceKey = null,
  referenceColor = '#7C3AED',
  referenceLabel = 'Original',
  primaryLabel = 'Signal',
  minHeightClass = 'h-[265px] sm:h-[285px] lg:h-[310px]',
  playheadNorm = null,
}) {
  const [plotRef, { width, height }] = usePlotSize(480, 265);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const yTicks = useMemo(() => [-yBound, 0, yBound], [yBound]);

  const { primaryPath, refPath, nStart, nEnd } = useMemo(() => {
    if (!waveformPoints || waveformPoints.length === 0) {
      return { primaryPath: '', refPath: '', nStart: 0, nEnd: 0 };
    }
    const len = waveformPoints.length;
    const maxIdx = Math.max(1, len - 1);
    const getX = (idx) => padding.left + (idx / maxIdx) * plotW;
    const getY = (val) =>
      padding.top + (1 - (val + yBound) / (2 * yBound || 1)) * plotH;

    const pPath = waveformPoints
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt[valueKey]).toFixed(1)}`
      )
      .join(' ');

    const rPath = referenceKey
      ? waveformPoints
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt[referenceKey]).toFixed(1)}`
          )
          .join(' ')
      : '';

    return {
      primaryPath: pPath,
      refPath: rPath,
      nStart: waveformPoints[0].n,
      nEnd: waveformPoints[len - 1].n,
    };
  }, [waveformPoints, valueKey, referenceKey, yBound, plotW, plotH, padding.left, padding.top]);

  const getY = (val) =>
    padding.top + (1 - (val + yBound) / (2 * yBound || 1)) * plotH;

  const nMid = Math.round(0.5 * (nStart + nEnd));

  let playX = null;
  let playY = null;
  if (typeof playheadNorm === 'number' && Number.isFinite(playheadNorm) && waveformPoints.length > 1) {
    const len = waveformPoints.length;
    const clamped = Math.max(0, Math.min(1, playheadNorm));
    const idx = Math.min(len - 1, Math.max(0, Math.round(clamped * (len - 1))));
    playX = padding.left + (idx / (len - 1)) * plotW;
    playY = getY(waveformPoints[idx][valueKey]);
  }

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          {referenceKey && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-4 border-t-2 border-dashed inline-block"
                style={{ borderColor: referenceColor }}
              />
              <span>{referenceLabel}</span>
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
        {waveformPoints.length === 0 ? (
          <EmptyChartState />
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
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
              { label: nStart, x: padding.left, anchor: 'start' },
              { label: nMid, x: padding.left + plotW / 2, anchor: 'middle' },
              { label: nEnd, x: width - padding.right, anchor: 'end' },
            ].map((tick, idx) => (
              <g key={`xt-${idx}`}>
                <line
                  x1={tick.x}
                  y1={padding.top}
                  x2={tick.x}
                  y2={height - padding.bottom}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={tick.x}
                  y={height - padding.bottom + 17}
                  textAnchor={tick.anchor}
                  className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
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

            {refPath && (
              <path
                d={refPath}
                fill="none"
                stroke={referenceColor}
                strokeOpacity={0.85}
                strokeWidth={2.0}
                strokeDasharray="4 3"
                strokeLinejoin="round"
              />
            )}

            <path
              d={primaryPath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2.6}
              strokeLinejoin="round"
            />

            <SvgPlayhead
              x={playX}
              yTop={padding.top}
              yBottom={height - padding.bottom}
              cy={playY}
              visible={playX !== null}
            />

            <text
              x={padding.left + plotW / 2}
              y={height - 7}
              textAnchor="middle"
              className="text-[12px] font-sans font-medium fill-[#475569]"
            >
              Sample (n)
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
        )}
      </div>
    </ChartBox>
  );
}

/**
 * Graph-First PMF Chart
 */
export function PmfChart({
  pmfData,
  hasSamples,
  minHeightClass = 'h-[265px] sm:h-[285px] lg:h-[310px]',
}) {
  const [plotRef, { width, height }] = usePlotSize(480, 265);
  const padding = { top: 16, right: 14, bottom: 42, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const yMax = 0.85;
  const yTicks = [0, 0.4, 0.8];

  const minLvl = pmfData[0]?.level ?? -1;
  const maxLvl = pmfData[pmfData.length - 1]?.level ?? 1;
  const padSpan = Math.max(0.8, (maxLvl - minLvl) * 0.35);
  const xLow = minLvl - padSpan;
  const xHigh = maxLvl + padSpan;

  const getX = (v) => padding.left + ((v - xLow) / (xHigh - xLow || 1)) * plotW;
  const getY = (p) => padding.top + (1 - Math.min(yMax, Math.max(0, p)) / yMax) * plotH;
  const baseY = getY(0);

  const { pmfCurvePath, pmfAreaPath } = useMemo(() => {
    if (!pmfData || pmfData.length === 0) return { pmfCurvePath: '', pmfAreaPath: '' };
    const sigma = Math.max(0.14, Math.min(0.28, (maxLvl - minLvl) * 0.09));
    const samples = 140;
    const pts = [];
    for (let i = 0; i <= samples; i++) {
      const xVal = xLow + (i / samples) * (xHigh - xLow);
      let yVal = 0;
      for (let k = 0; k < pmfData.length; k++) {
        const diff = xVal - pmfData[k].level;
        yVal += pmfData[k].empiricalProb * Math.exp(-(diff * diff) / (2 * sigma * sigma));
      }
      pts.push({ x: getX(xVal), y: getY(yVal) });
    }
    const lineD = pts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const areaD = `${lineD} L ${getX(xHigh).toFixed(1)} ${baseY.toFixed(1)} L ${getX(xLow).toFixed(1)} ${baseY.toFixed(1)} Z`;
    return { pmfCurvePath: lineD, pmfAreaPath: areaD };
  }, [pmfData, xLow, xHigh, minLvl, maxLvl, baseY, plotW, plotH, padding.left, padding.top]);

  return (
    <ChartBox
      title="PMF P(S = sₖ)"
      minHeightClass={minHeightClass}
      legend={
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#334155]">
          <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
          <span>Empirical discrete mass at ±A</span>
        </span>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        {!hasSamples ? (
          <EmptyChartState />
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
            {yTicks.map((yt) => {
              const yPos = getY(yt);
              return (
                <g key={`pmf-yt-${yt}`}>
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

            {pmfAreaPath && (
              <path d={pmfAreaPath} fill="rgba(124, 58, 237, 0.14)" />
            )}
            {pmfCurvePath && (
              <path
                d={pmfCurvePath}
                fill="none"
                stroke="#7C3AED"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {pmfData.map((item) => {
              const cx = getX(item.level);
              const cy = getY(item.empiricalProb);
              return (
                <g key={`pmf-lvl-${item.level}`}>
                  <line
                    x1={cx}
                    y1={baseY}
                    x2={cx}
                    y2={cy}
                    stroke="#C4B5FD"
                    strokeDasharray="3 3"
                    strokeWidth={1.2}
                  />
                  <text
                    x={cx}
                    y={Math.max(padding.top + 11, cy - 8)}
                    textAnchor="middle"
                    paintOrder="stroke"
                    stroke="#F8F9FC"
                    strokeWidth={3}
                    className="text-[12px] font-mono font-semibold fill-[#6D28D9] tabular-nums"
                  >
                    {item.empiricalProb.toFixed(2)}
                  </text>
                  <text
                    x={cx}
                    y={height - padding.bottom + 17}
                    textAnchor="middle"
                    className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
                  >
                    {item.level.toFixed(1)}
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
              Level (V)
            </text>
            <text
              x={12}
              y={padding.top + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 12 ${padding.top + plotH / 2})`}
              className="text-[12px] font-sans font-medium fill-[#475569]"
            >
              Prob
            </text>
          </svg>
        )}
      </div>
    </ChartBox>
  );
}

/**
 * Graph-First PDF Chart
 */
export function PdfChart({
  xMin,
  xMax,
  pdfBins,
  pdfCurve,
  hasSamples,
  minHeightClass = 'h-[265px] sm:h-[285px] lg:h-[310px]',
}) {
  const [plotRef, { width, height }] = usePlotSize(480, 265);
  const padding = { top: 12, right: 14, bottom: 42, left: 52 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const yMax = useMemo(() => {
    let peak = 0.25;
    for (let i = 0; i < pdfBins.length; i++) peak = Math.max(peak, pdfBins[i].density);
    for (let i = 0; i < pdfCurve.length; i++) peak = Math.max(peak, pdfCurve[i].density);
    const padded = peak * 1.18;
    const step = padded <= 0.4 ? 0.2 : padded <= 0.8 ? 0.4 : 0.5;
    return Math.ceil(padded / step) * step;
  }, [pdfBins, pdfCurve]);

  const yTicks = [0, yMax / 2, yMax];
  const getX = (x) => padding.left + ((x - xMin) / (xMax - xMin || 1)) * plotW;
  const getY = (d) => padding.top + (1 - Math.min(yMax, Math.max(0, d)) / yMax) * plotH;
  const baseY = getY(0);

  const { empLinePath, empAreaPath } = useMemo(() => {
    if (!pdfBins || pdfBins.length === 0) return { empLinePath: '', empAreaPath: '' };
    const pts = pdfBins.map((b) => ({ x: getX(b.x), y: getY(b.density) }));
    const lineD = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;
    return { empLinePath: lineD, empAreaPath: areaD };
  }, [pdfBins, xMin, xMax, yMax, baseY, plotW, plotH, padding.left, padding.top]);

  const curvePath = useMemo(
    () =>
      pdfCurve
        .map(
          (pt, i) =>
            `${i === 0 ? 'M' : 'L'} ${getX(pt.x).toFixed(1)} ${getY(pt.density).toFixed(1)}`
        )
        .join(' '),
    [pdfCurve, xMin, xMax, yMax, plotW, plotH, padding.left, padding.top]
  );

  const xTicks = [xMin, 0.5 * (xMin + xMax), xMax];

  return (
    <ChartBox
      title="PDF f_X(x) (Density Function)"
      minHeightClass={minHeightClass}
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>Empirical histogram</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#7C3AED] inline-block" />
            <span>Gaussian mixture</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        {!hasSamples ? (
          <EmptyChartState />
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
            {yTicks.map((yt) => {
              const yPos = getY(yt);
              return (
                <g key={`pdf-yt-${yt}`}>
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
                    {yt.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {xTicks.map((xt, idx) => {
              const xp = getX(xt);
              return (
                <g key={`pdf-xt-${idx}`}>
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
                    textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
                    className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
                  >
                    {xt.toFixed(1)}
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

            {empAreaPath && (
              <path d={empAreaPath} fill="rgba(13, 148, 136, 0.16)" />
            )}
            {empLinePath && (
              <path
                d={empLinePath}
                fill="none"
                stroke="#0D9488"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {curvePath && (
              <path
                d={curvePath}
                fill="none"
                stroke="#7C3AED"
                strokeWidth={2.2}
                strokeDasharray="4 3"
              />
            )}

            <text
              x={padding.left + plotW / 2}
              y={height - 7}
              textAnchor="middle"
              className="text-[12px] font-sans font-medium fill-[#475569]"
            >
              Amplitude (V)
            </text>
            <text
              x={12}
              y={padding.top + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 12 ${padding.top + plotH / 2})`}
              className="text-[12px] font-sans font-medium fill-[#475569]"
            >
              Density
            </text>
          </svg>
        )}
      </div>
    </ChartBox>
  );
}

/**
 * Graph-First CDF Chart
 */
export function CdfChart({
  xMin,
  xMax,
  cdfPoints,
  hasSamples,
  minHeightClass = 'h-[265px] sm:h-[285px] lg:h-[310px]',
}) {
  const [plotRef, { width, height }] = usePlotSize(480, 265);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const yTicks = [0, 0.5, 1.0];
  const getX = (x) => padding.left + ((x - xMin) / (xMax - xMin || 1)) * plotW;
  const getY = (p) => padding.top + (1 - Math.min(1, Math.max(0, p))) * plotH;

  const { empPath, theoPath } = useMemo(() => {
    const emp = cdfPoints
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.x).toFixed(1)} ${getY(pt.empiricalCdf).toFixed(1)}`
      )
      .join(' ');
    const theo = cdfPoints
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getX(pt.x).toFixed(1)} ${getY(pt.theoreticalCdf).toFixed(1)}`
      )
      .join(' ');
    return { empPath: emp, theoPath: theo };
  }, [cdfPoints, xMin, xMax, plotW, plotH, padding.left, padding.top]);

  const xTicks = [xMin, 0.5 * (xMin + xMax), xMax];

  return (
    <ChartBox
      title="CDF F_X(x) (Cumulative)"
      minHeightClass={minHeightClass}
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>Empirical CDF</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#7C3AED] inline-block" />
            <span>Theoretical CDF</span>
          </span>
        </div>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        {!hasSamples ? (
          <EmptyChartState />
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
            {yTicks.map((yt) => {
              const yPos = getY(yt);
              return (
                <g key={`cdf-yt-${yt}`}>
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

            {xTicks.map((xt, idx) => {
              const xp = getX(xt);
              return (
                <g key={`cdf-xt-${idx}`}>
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
                    textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
                    className="text-[12px] font-mono font-medium fill-[#475569] tabular-nums"
                  >
                    {xt.toFixed(1)}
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

            {theoPath && (
              <path
                d={theoPath}
                fill="none"
                stroke="#7C3AED"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            )}

            {empPath && (
              <path
                d={empPath}
                fill="none"
                stroke="#0D9488"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            <text
              x={padding.left + plotW / 2}
              y={height - 7}
              textAnchor="middle"
              className="text-[12px] font-sans font-medium fill-[#475569]"
            >
              Amplitude (V)
            </text>
            <text
              x={12}
              y={padding.top + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 12 ${padding.top + plotH / 2})`}
              className="text-[12px] font-sans font-medium fill-[#475569]"
            >
              Prob
            </text>
          </svg>
        )}
      </div>
    </ChartBox>
  );
}
