import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';

/**
 * Angle-modulation (FM / PM) Spectrum visualization showing carrier fc (#EA580C),
 * significant upper/lower sidebands (#2563EB inside Carson, #64748B outside),
 * shaded Carson bandwidth region [f_L, f_H] (#16A34A), and dynamic Carson width.
 */
export default function FmSpectrumChart({
  title = "FM Spectrum & Carson's Rule",
  bwLabel = 'B_FM',
  lines = [],
  fc = 18,
  fm = 1.5,
  deltaF = null,
  carsonBw = 15,
  fLow = 10.5,
  fHigh = 25.5,
  width: propWidth = 480,
  height: propHeight = 275,
  minHeightClass = 'h-[285px] sm:h-[310px] lg:h-[335px]',
}) {
  const effDeltaF = deltaF !== null ? deltaF : Math.max(0, carsonBw / 2 - fm);
  const [plotRef, { width, height }] = usePlotSize(propWidth, propHeight);

  const padding = { top: 30, right: 14, bottom: 42, left: 52 };
  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);

  const { fMin, fMax, xTicks } = useMemo(() => {
    const span = Math.max(18, carsonBw * 1.55);
    const minFreq = Math.max(0, Math.floor((fc - span / 2) / 2) * 2);
    const maxFreq = Math.ceil((fc + span / 2) / 2) * 2;
    const ticks = [];
    const total = maxFreq - minFreq;
    const step = total > 34 ? 6 : total > 18 ? 4 : 2;
    for (let f = minFreq; f <= maxFreq + 0.01; f += step) {
      ticks.push(Math.round(f));
    }
    return { fMin: minFreq, fMax: maxFreq, xTicks: ticks };
  }, [fc, carsonBw]);

  const mapX = (f) => padding.left + ((f - fMin) / Math.max(1, fMax - fMin)) * plotWidth;
  const mapY = (mag) => padding.top + (1 - Math.min(1, mag)) * plotHeight;
  const baseY = mapY(0);

  const bandX1 = Math.max(padding.left, mapX(fLow));
  const bandX2 = Math.min(width - padding.right, mapX(fHigh));
  const leftLabelFitsOutside = bandX1 - padding.left >= 62;
  const rightLabelFitsOutside = width - padding.right - bandX2 >= 62;
  const narrowBandStagger = bandX2 - bandX1 < 115 && (!leftLabelFitsOutside || !rightLabelFitsOutside);

  const { envPath, envAreaPath, carrierEnvPath, carrierAreaPath, carrierLine } = useMemo(() => {
    const visibleLines = lines.filter((l) => l.freq >= fMin && l.freq <= fMax);
    const cLine = visibleLines.find((l) => l.isCarrier) || null;
    const sigma = Math.min(Math.max(0.2, fm * 0.24), Math.max(0.26, (fMax - fMin) * 0.014));
    const samples = 220;

    const allPts = [];
    const carrierPts = [];
    for (let i = 0; i <= samples; i++) {
      const f = fMin + (i / samples) * (fMax - fMin);
      let sbMag = 0;
      let cMag = 0;
      for (let k = 0; k < visibleLines.length; k++) {
        const ln = visibleLines[k];
        const diff = f - ln.freq;
        const g = ln.magnitude * Math.exp(-(diff * diff) / (2 * sigma * sigma));
        if (ln.isCarrier) cMag = Math.max(cMag, g);
        sbMag += g;
      }
      allPts.push({ x: mapX(f), y: mapY(Math.min(1, sbMag)) });
      carrierPts.push({ x: mapX(f), y: mapY(Math.min(1, cMag)) });
    }

    const lineD = allPts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const areaD = `${lineD} L ${mapX(fMax).toFixed(1)} ${baseY.toFixed(1)} L ${mapX(fMin).toFixed(1)} ${baseY.toFixed(1)} Z`;

    const cLineD = carrierPts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const cAreaD = `${cLineD} L ${mapX(fMax).toFixed(1)} ${baseY.toFixed(1)} L ${mapX(fMin).toFixed(1)} ${baseY.toFixed(1)} Z`;

    return {
      envPath: lineD,
      envAreaPath: areaD,
      carrierEnvPath: cLine ? cLineD : '',
      carrierAreaPath: cLine ? cAreaD : '',
      carrierLine: cLine,
    };
  }, [lines, fMin, fMax, fm, baseY, plotWidth, plotHeight, padding.left, padding.top]);

  const legend = (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-medium text-[#334155]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] inline-block" />
        f_c
      </span>
      <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-medium text-[#334155]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED] inline-block" />
        Sidebands
      </span>
      <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-medium text-[#334155]">
        <span className="w-2.5 h-2.5 rounded-sm bg-[#0D9488] inline-block" />
        {bwLabel}
      </span>
    </div>
  );

  const formulaReadout = (
    <span className="font-mono text-[12px] font-medium text-[#475569] tabular-nums">
      {bwLabel} = 2({effDeltaF.toFixed(1)} + {fm.toFixed(1)}) = {carsonBw.toFixed(1)} Hz
    </span>
  );

  return (
    <ChartBox
      title={title}
      minHeightClass={minHeightClass}
      legend={legend}
      headerMeta={formulaReadout}
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none font-sans block">
          {/* Shaded Carson Bandwidth Region */}
          <rect
            x={bandX1}
            y={padding.top}
            width={Math.max(2, bandX2 - bandX1)}
            height={plotHeight}
            fill="rgba(13, 148, 136, 0.10)"
            stroke="#0D9488"
            strokeDasharray="4 3"
            strokeWidth={1.4}
          />

          {/* Carson's Bandwidth Top Bracket */}
          <line
            x1={bandX1}
            y1={padding.top - 10}
            x2={bandX2}
            y2={padding.top - 10}
            stroke="#0D9488"
            strokeWidth={1.8}
          />
          <line
            x1={bandX1}
            y1={padding.top - 14}
            x2={bandX1}
            y2={padding.top - 6}
            stroke="#0D9488"
            strokeWidth={1.8}
          />
          <line
            x1={bandX2}
            y1={padding.top - 14}
            x2={bandX2}
            y2={padding.top - 6}
            stroke="#0D9488"
            strokeWidth={1.8}
          />
          <text
            x={(bandX1 + bandX2) / 2}
            y={padding.top - 16}
            textAnchor="middle"
            className="text-[12px] font-mono font-medium fill-[#0D9488]"
          >
            {bwLabel} = {carsonBw.toFixed(1)} Hz
          </text>

          {/* Lower & Upper Bandwidth Limit Labels */}
          <text
            x={leftLabelFitsOutside ? bandX1 - 5 : bandX1 + 5}
            y={padding.top + 16}
            textAnchor={leftLabelFitsOutside ? 'end' : 'start'}
            className="text-[12px] font-mono font-medium fill-[#0D9488]"
            stroke="#F8F9FC"
            strokeWidth={3}
            paintOrder="stroke"
          >
            f_L={fLow.toFixed(1)}
          </text>
          <text
            x={rightLabelFitsOutside ? bandX2 + 5 : bandX2 - 5}
            y={narrowBandStagger ? padding.top + 30 : padding.top + 16}
            textAnchor={rightLabelFitsOutside ? 'start' : 'end'}
            className="text-[12px] font-mono font-medium fill-[#0D9488]"
            stroke="#F8F9FC"
            strokeWidth={3}
            paintOrder="stroke"
          >
            f_H={fHigh.toFixed(1)}
          </text>

          {/* Horizontal Y Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((v) => {
            const yPos = mapY(v);
            return (
              <g key={v}>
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
                  {v.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* X Gridlines & Ticks */}
          {xTicks.map((f) => {
            const xPos = mapX(f);
            return (
              <g key={f}>
                <line
                  x1={xPos}
                  y1={padding.top}
                  x2={xPos}
                  y2={baseY}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={xPos}
                  y={baseY + 17}
                  textAnchor="middle"
                  className="text-[12px] font-mono font-medium fill-[#475569]"
                >
                  {f}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line x1={padding.left} y1={padding.top} x2={padding.left} y2={baseY} stroke="#64748B" strokeWidth={1.6} />
          <line x1={padding.left} y1={baseY} x2={width - padding.right} y2={baseY} stroke="#64748B" strokeWidth={1.6} />

          {/* Continuous Spectral Envelope (Bessel Lobes) */}
          {envAreaPath && <path d={envAreaPath} fill="rgba(124, 58, 237, 0.13)" />}
          {envPath && (
            <path
              d={envPath}
              fill="none"
              stroke="#7C3AED"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Carrier Lobe Highlight */}
          {carrierAreaPath && <path d={carrierAreaPath} fill="rgba(2, 132, 199, 0.16)" />}
          {carrierEnvPath && (
            <path
              d={carrierEnvPath}
              fill="none"
              stroke="#0284C7"
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {carrierLine && (
            <text
              x={mapX(carrierLine.freq)}
              y={Math.min(
                baseY - 12,
                Math.max(padding.top + (narrowBandStagger ? 42 : 28), mapY(carrierLine.magnitude) - 8)
              )}
              textAnchor="middle"
              className="text-[12px] font-mono font-medium fill-[#0284C7]"
              stroke="#F8F9FC"
              strokeWidth={3}
              paintOrder="stroke"
            >
              f_c={fc.toFixed(0)}
            </text>
          )}

          {/* Axis Labels */}
          <text
            x={(padding.left + width - padding.right) / 2}
            y={height - 7}
            textAnchor="middle"
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            Frequency f (Hz)
          </text>
          <text
            x={13}
            y={padding.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${padding.top + plotHeight / 2})`}
            className="text-[12px] font-sans font-medium fill-[#475569]"
          >
            Normalized Amp
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
