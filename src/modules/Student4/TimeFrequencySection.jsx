import React, { useState, useMemo, useRef, useCallback } from 'react';
import katex from 'katex';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { CHART_COLORS, SimGraphsPair } from '../../components/platform/SimulationLayout.jsx';
import { TimeSignalPlot } from './ConvolutionChart.jsx';
import { computeTimeFrequencyData } from './convolutionMath.js';

function Formula({ math, display = false }) {
  const html = useMemo(() => {
    if (!math) return '';
    try {
      return katex.renderToString(math, {
        throwOnError: false,
        displayMode: display,
      });
    } catch {
      return math;
    }
  }, [math, display]);

  return (
    <span
      className={display ? 'block overflow-x-auto py-1' : 'inline-block'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function MagnitudeSpectrumPlot({
  title,
  data,
  dataKey,
  secondaryKey = null,
  primaryLabel = '',
  secondaryLabel = '',
  color = CHART_COLORS.primary,
  secondaryColor = '#64748B',
  yLabel = 'Magnitude',
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const svgRef = useRef(null);
  const [plotRef, { width, height }] = usePlotSize(560, 255);

  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotW = Math.max(120, width - padding.left - padding.right);
  const plotH = Math.max(80, height - padding.top - padding.bottom);

  const fMin = data.length > 0 ? data[0].f : 0;
  const fMax = data.length > 0 ? data[data.length - 1].f : 2.0;

  const { yMax, yTicks, step } = useMemo(() => {
    let maxVal = 0;
    for (let i = 0; i < data.length; i++) {
      if (data[i][dataKey] > maxVal) maxVal = data[i][dataKey];
      if (secondaryKey && data[i][secondaryKey] > maxVal) maxVal = data[i][secondaryKey];
    }
    const rawTop = Math.max(1.0, maxVal * 1.15);
    const s = rawTop <= 2 ? 0.5 : rawTop <= 5 ? 1 : rawTop <= 12 ? 2 : 5;
    const top = Math.ceil(rawTop / s) * s;
    const ticks = [];
    for (let v = 0; v <= top + 1e-6; v += s) {
      ticks.push(Number(v.toFixed(2)));
    }
    return { yMax: top, yTicks: ticks, step: s };
  }, [data, dataKey, secondaryKey]);

  const getX = useCallback(
    (f) => padding.left + ((f - fMin) / (fMax - fMin || 1)) * plotW,
    [fMin, fMax, plotW, padding.left]
  );
  const getY = useCallback(
    (v) => padding.top + (1 - v / (yMax || 1)) * plotH,
    [yMax, plotH, padding.top]
  );

  const { primaryPath, primaryArea, secondaryPath } = useMemo(() => {
    if (!data.length) return { primaryPath: '', primaryArea: '', secondaryPath: '' };
    const pCoords = data.map(
      (pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt[dataKey]).toFixed(1)}`
    );
    const pLine = pCoords.join(' ');
    const base = getY(0).toFixed(1);
    const area = `${pLine} L ${getX(fMax).toFixed(1)} ${base} L ${getX(fMin).toFixed(1)} ${base} Z`;

    let sLine = '';
    if (secondaryKey) {
      sLine = data
        .map(
          (pt, i) =>
            `${i === 0 ? 'M' : 'L'} ${getX(pt.f).toFixed(1)} ${getY(pt[secondaryKey]).toFixed(1)}`
        )
        .join(' ');
    }
    return { primaryPath: pLine, primaryArea: area, secondaryPath: sLine };
  }, [data, dataKey, secondaryKey, getX, getY, fMin, fMax]);

  const fTicks = useMemo(() => {
    const ticks = [];
    for (let f = 0; f <= fMax + 1e-6; f += 0.5) {
      ticks.push(Number(f.toFixed(1)));
    }
    return ticks;
  }, [fMax]);

  const handleMouseMove = (e) => {
    if (!svgRef.current || !data.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = width / rect.width;
    const svgX = (e.clientX - rect.left) * scaleX;
    const ratio = (svgX - padding.left) / plotW;
    if (ratio < 0 || ratio > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.round(ratio * (data.length - 1));
    setHoverIdx(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const hovered = hoverIdx !== null ? data[hoverIdx] : null;
  const decimals = step < 1 ? 1 : 0;

  const headerMeta = hovered ? (
    <span className="font-mono text-[12px] tabular-nums text-[#0F172A] font-medium">
      {hovered.f.toFixed(2)} Hz · {hovered[dataKey].toFixed(2)}
    </span>
  ) : null;

  const legend = secondaryKey ? (
    <div className="flex items-center gap-3 font-sans text-[12px] font-medium text-[#334155]">
      <span className="flex items-center gap-1.5">
        <span className="w-3 h-[2.5px] rounded-full inline-block" style={{ backgroundColor: color }} />
        <span>{primaryLabel}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span
          className="w-3 h-0.5 inline-block border-t-2 border-dashed"
          style={{ borderColor: secondaryColor }}
        />
        <span>{secondaryLabel}</span>
      </span>
    </div>
  ) : (
    <span className="flex items-center gap-1.5 font-sans text-[12px] font-medium text-[#334155]">
      <span className="w-3 h-[2.5px] rounded-full inline-block" style={{ backgroundColor: color }} />
      <span>{yLabel}</span>
    </span>
  );

  return (
    <ChartBox
      title={title}
      headerMeta={headerMeta}
      legend={legend}
      minHeightClass="h-[255px] sm:h-[275px] lg:h-[295px]"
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
            <g key={`syt-${tick}`}>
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

        {fTicks.map((tick) => {
          const xPos = getX(tick);
          return (
            <g key={`sft-${tick}`}>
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
                {tick.toFixed(1)}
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

        <path d={primaryArea} fill={color} fillOpacity={0.14} />
        <path
          d={primaryPath}
          fill="none"
          stroke={color}
          strokeWidth={2.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {secondaryPath && (
          <path
            d={secondaryPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth={2.3}
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {hovered && (
          <g pointerEvents="none">
            <line
              x1={getX(hovered.f)}
              y1={padding.top}
              x2={getX(hovered.f)}
              y2={height - padding.bottom}
              stroke="#64748B"
              strokeDasharray="2 2"
              strokeWidth={1.2}
            />
            <circle
              cx={getX(hovered.f)}
              cy={getY(hovered[dataKey])}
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
          className="text-[12px] font-sans font-medium"
        >
          Frequency f (Hz)
        </text>
        <text
          x={13}
          y={padding.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${padding.top + plotH / 2})`}
          fill="#475569"
          className="text-[12px] font-sans font-medium"
        >
          {yLabel}
        </text>
        </svg>
      </div>
    </ChartBox>
  );
}

export default function TimeFrequencySection({
  inputType,
  inputParams,
  systemType,
  systemParams,
  xResult,
  hResult,
  yResult,
}) {
  const spectrumData = useMemo(
    () =>
      computeTimeFrequencyData(
        inputType,
        inputParams,
        systemType,
        systemParams,
        xResult,
        hResult,
        yResult
      ),
    [inputType, inputParams, systemType, systemParams, xResult, hResult, yResult]
  );

  return (
    <div className="w-full flex flex-col gap-4 text-[#0F172A]">
      <section className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <h3 className="font-title text-[17px] font-bold text-[#0F172A]">
              Time-Domain Convolution = Frequency-Domain Multiplication
            </h3>
            <p className="font-sans text-[13.5px] text-[#334155] leading-[1.5]">
              Evaluating a sliding integral in time is identical to multiplying input spectrum{' '}
              <span className="font-mono text-[#0F172A]">X(f)</span> by frequency response{' '}
              <span className="font-mono text-[#0F172A]">H(f)</span>.
            </p>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 text-[13.5px] text-[#0F172A] shrink-0">
            <Formula
              display
              math="y(t) = x(t) * h(t) \;\;\Longleftrightarrow\;\; Y(f) = X(f) \cdot H(f)"
            />
            <div className="text-[12px] font-mono text-[#475569] text-center mt-0.5">
              |Y(f)| = |X(f)| · |H(f)| &nbsp;&nbsp;and&nbsp;&nbsp; ∠Y(f) = ∠X(f) + ∠H(f)
            </div>
          </div>
        </div>
      </section>

      <SimGraphsPair>
        <div className="space-y-4">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl px-4 py-2.5 flex items-center justify-between">
            <h4 className="font-title text-[15px] font-bold text-[#0F172A]">
              Time Domain: Convolution (*)
            </h4>
            <span className="text-[12px] font-mono font-medium text-[#475569]">y(t) = ∫ x(τ)h(t−τ) dτ</span>
          </div>

          <TimeSignalPlot
            title="Input Signal x(t)"
            points={xResult.points}
            impulses={xResult.impulses}
            color={CHART_COLORS.primary}
            xLabel="Time t (s)"
            yLabel="Amplitude (V)"
            unit="V"
            minHeightClass="h-[255px] sm:h-[275px] lg:h-[295px]"
            compact
          />

          <TimeSignalPlot
            title="System Impulse Response h(t)"
            points={hResult.points}
            impulses={hResult.impulses}
            color={CHART_COLORS.secondary}
            xLabel="Time t (s)"
            yLabel="Amplitude"
            minHeightClass="h-[255px] sm:h-[275px] lg:h-[295px]"
            compact
          />

          <TimeSignalPlot
            title="Time Output y(t) = x(t) * h(t)"
            points={yResult.points}
            impulses={yResult.impulses}
            color={CHART_COLORS.tertiary}
            xLabel="Time t (s)"
            yLabel="Output"
            minHeightClass="h-[255px] sm:h-[275px] lg:h-[295px]"
            compact
          />
        </div>

        <div className="space-y-4">
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl px-4 py-2.5 flex items-center justify-between">
            <h4 className="font-title text-[15px] font-bold text-[#0F172A]">
              Frequency Domain: Multiplication (×)
            </h4>
            <span className="text-[12px] font-mono font-medium text-[#475569]">Y(f) = X(f) · H(f)</span>
          </div>

          <MagnitudeSpectrumPlot
            title="Input Spectrum |X(f)|"
            data={spectrumData}
            dataKey="magX"
            color={CHART_COLORS.primary}
            yLabel="|X(f)|"
          />

          <MagnitudeSpectrumPlot
            title="System Frequency Response |H(f)|"
            data={spectrumData}
            dataKey="magH"
            color={CHART_COLORS.secondary}
            yLabel="|H(f)|"
          />

          <MagnitudeSpectrumPlot
            title="Output Spectrum |Y(f)| = |X(f)| · |H(f)|"
            data={spectrumData}
            dataKey="magYProd"
            secondaryKey="magYTime"
            primaryLabel="|X(f)·H(f)|"
            secondaryLabel="|FT{y(t)}|"
            color={CHART_COLORS.tertiary}
            secondaryColor="#64748B"
            yLabel="|Y(f)|"
          />
        </div>
      </SimGraphsPair>

      <section className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="px-5 py-3.5 border-b border-[#F1F5F9]">
          <h4 className="font-title text-[16px] font-bold text-[#0F172A]">
            Time Domain vs. Frequency Domain Comparison
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-sans text-[13.5px] leading-[1.5]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]">
                <th className="py-2.5 px-4 font-semibold">Aspect</th>
                <th className="py-2.5 px-4 font-semibold">Time Domain</th>
                <th className="py-2.5 px-4 font-semibold">Frequency Domain</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#475569]">
              <tr>
                <td className="py-2.5 px-4 font-medium text-[#0F172A]">Core Operation</td>
                <td className="py-2.5 px-4">
                  <Formula math="y(t) = \int_{-\infty}^{\infty} x(\tau)h(t-\tau)\,d\tau" />
                </td>
                <td className="py-2.5 px-4">
                  <Formula math="Y(f) = X(f) \cdot H(f)" />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-[#0F172A]">How to Interpret</td>
                <td className="py-2.5 px-4">
                  Shows how past input values blend together over time via overlap area.
                </td>
                <td className="py-2.5 px-4">
                  Shows which frequencies the system passes, boosts, or attenuates.
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-[#0F172A]">Low-Pass Filtering (RC / Moving Avg)</td>
                <td className="py-2.5 px-4">
                  Rounds off sharp corners and stretches pulse duration.
                </td>
                <td className="py-2.5 px-4">
                  Multiplying by <span className="font-mono text-[#0F172A]">|H(f)|</span> suppresses high-frequency lobes.
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-[#0F172A]">Pure Time Delay δ(t − D)</td>
                <td className="py-2.5 px-4">
                  Shifts waveform right by <span className="font-mono text-[#0F172A]">D</span> seconds without changing shape.
                </td>
                <td className="py-2.5 px-4">
                  Multiplies by <Formula math="e^{-j2\pi f D}" />: magnitude stays constant, phase shifts linearly.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
