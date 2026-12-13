import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';
import { TWO_PI, generateWaveformPoints } from './eulerMath.js';

function SingleTrigChart({
  title,
  color,
  points,
  currentThetaRad,
  currentValue,
  amplitude,
  yLabel,
}) {
  const [plotRef, { width, height }] = usePlotSize(440, 260);
  const padding = { top: 12, right: 14, bottom: 42, left: 50 };
  const plotWidth = Math.max(120, width - padding.left - padding.right);
  const plotHeight = Math.max(80, height - padding.top - padding.bottom);
  const spanRad = TWO_PI;

  const yMax = Math.max(1.2, amplitude * 1.25);
  const yMin = -yMax;

  const getX = (theta) => padding.left + (theta / spanRad) * plotWidth;
  const getY = (val) => padding.top + (1 - (val - yMin) / (yMax - yMin || 1)) * plotHeight;
  const zeroY = getY(0);

  const pathD = useMemo(() => {
    return points
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${(padding.left + (pt.theta / spanRad) * plotWidth).toFixed(1)} ${(
            padding.top +
            (1 - (pt.value - yMin) / (yMax - yMin || 1)) * plotHeight
          ).toFixed(1)}`
      )
      .join(' ');
  }, [points, yMin, yMax, padding.left, padding.top, plotWidth, plotHeight, spanRad]);

  const xTicks = [
    { rad: 0, label: '0' },
    { rad: Math.PI / 2, label: 'π/2' },
    { rad: Math.PI, label: 'π' },
    { rad: (3 * Math.PI) / 2, label: '3π/2' },
    { rad: TWO_PI, label: '2π' },
  ];

  const yStep = amplitude >= 1.5 ? 1.0 : 0.5;
  const yTicks = [-amplitude, 0, amplitude].map((v) => Number((Math.round(v / (yStep / 2)) * (yStep / 2)).toFixed(2)));
  const uniqueYTicks = Array.from(new Set(yTicks)).sort((a, b) => a - b);

  const normTheta = ((currentThetaRad % TWO_PI) + TWO_PI) % TWO_PI;
  const indX = getX(normTheta);
  const indY = getY(currentValue);

  return (
    <ChartBox
      title={title}
      accentColor={color}
      minHeightClass="h-[290px] sm:h-[325px] lg:h-[365px]"
      exportName={`waveform-${yLabel.toLowerCase()}.png`}
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none block">
        {uniqueYTicks.map((tickVal) => {
          const yPos = getY(tickVal);
          return (
            <g key={`yt-${tickVal}`}>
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
                y={yPos + 4.5}
                textAnchor="end"
                fill="#334155"
                fontSize={13}
                fontWeight={500}
                className="font-mono tabular-nums"
              >
                {tickVal.toFixed(1)}
              </text>
            </g>
          );
        })}

        {xTicks.map((tick) => {
          const xPos = getX(tick.rad);
          return (
            <g key={`xt-${tick.label}`}>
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
                fill="#334155"
                fontSize={13}
                fontWeight={500}
                className="font-mono tabular-nums"
              >
                {tick.label}
              </text>
            </g>
          );
        })}

        <line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={height - padding.bottom}
          stroke="#0F172A"
          strokeWidth={1.6}
        />
        <line
          x1={padding.left}
          y1={height - padding.bottom}
          x2={width - padding.right}
          y2={height - padding.bottom}
          stroke="#0F172A"
          strokeWidth={1.6}
        />
        <line
          x1={padding.left}
          y1={zeroY}
          x2={width - padding.right}
          y2={zeroY}
          stroke="#64748B"
          strokeWidth={1.1}
        />

        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <SvgPlayhead x={indX} yTop={padding.top} yBottom={height - padding.bottom} cy={indY} visible />

        <text
          x={(padding.left + width - padding.right) / 2}
          y={height - 5}
          textAnchor="middle"
          fill="#334155"
          fontSize={13}
          fontWeight={500}
          className="font-sans"
        >
          Angle θ (rad)
        </text>
        <text
          x={12}
          y={padding.top + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 12 ${padding.top + plotHeight / 2})`}
          fill="#334155"
          fontSize={13}
          fontWeight={500}
          className="font-sans"
        >
          {yLabel}
        </text>
      </svg>
      </div>
    </ChartBox>
  );
}

/**
 * Side-by-side Cosine & Sine waveform plots.
 */
export default function WaveformGraphs({
  angleDeg,
  frequency = 1,
  phaseDeg = 0,
  amplitude = 1,
}) {
  const angleRad = (angleDeg * Math.PI) / 180;
  const phaseRad = (phaseDeg * Math.PI) / 180;
  const spanRad = TWO_PI;

  const { cosPoints, sinPoints } = useMemo(
    () =>
      generateWaveformPoints({
        frequency,
        phaseRad,
        amplitude,
        spanRad,
        samples: 200,
      }),
    [frequency, phaseRad, amplitude, spanRad]
  );

  const currentCos = amplitude * Math.cos(frequency * angleRad + phaseRad);
  const currentSin = amplitude * Math.sin(frequency * angleRad + phaseRad);

  return (
    <div className="w-full grid grid-cols-1 min-[900px]:grid-cols-2 gap-3.5">
      <SingleTrigChart
        title="Cosine: x(θ) = A cos(fθ + ϕ)"
        color="#2563EB"
        points={cosPoints}
        currentThetaRad={angleRad}
        currentValue={currentCos}
        amplitude={amplitude}
        yLabel="Re"
      />

      <SingleTrigChart
        title="Sine: y(θ) = A sin(fθ + ϕ)"
        color="#EA580C"
        points={sinPoints}
        currentThetaRad={angleRad}
        currentValue={currentSin}
        amplitude={amplitude}
        yLabel="Im"
      />
    </div>
  );
}
