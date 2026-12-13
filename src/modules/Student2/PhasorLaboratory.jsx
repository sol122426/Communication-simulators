import React, { useMemo } from 'react';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import { SvgPlayhead } from '../../components/platform/PlayheadContext.jsx';
import { SimGraphsPair } from '../../components/platform/SimulationLayout.jsx';
import { TWO_PI } from './eulerMath.js';

export function PhasorOrbitChart({
  amplitude = 1.5,
  currentAngleDeg = 0,
  title = 'Phasor Orbit A·e^(jθ(t))',
}) {
  const angleRad = (currentAngleDeg * Math.PI) / 180;
  const realCoord = amplitude * Math.cos(angleRad);
  const imagCoord = amplitude * Math.sin(angleRad);

  const [plotRef, { width: orbW, height: orbH }] = usePlotSize(460, 300);
  const cx = orbW / 2;
  const cy = orbH / 2 + 2;
  const maxOrbitR = Math.max(48, Math.min((orbW - 120) / 2, (orbH - 54) / 2));
  const basePxPerUnit = amplitude <= 1.2 ? 68 : amplitude <= 2.0 ? 44 : 34;
  const pxPerUnit = basePxPerUnit * (maxOrbitR / 90);
  const orbitR = amplitude * pxPerUnit;
  const axX = Math.max(orbitR + 44, orbW * 0.42);
  const axY = Math.max(orbitR + 22, orbH * 0.42);
  const tipX = cx + realCoord * pxPerUnit;
  const tipY = cy - imagCoord * pxPerUnit;

  return (
    <ChartBox
      title={title}
      minHeightClass="h-[310px] sm:h-[340px] lg:h-[375px]"
      legend={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#0284C7] inline-block" />
            <span>Phasor A·e^(jθ)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 border-t-2 border-dashed border-[#7C3AED] inline-block" />
            <span>Re cos</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 border-t-2 border-dashed border-[#0D9488] inline-block" />
            <span>Im sin</span>
          </span>
        </div>
      }
      headerMeta={
        <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums">
          {amplitude.toFixed(1)}∠{currentAngleDeg.toFixed(0)}°
        </span>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${orbW} ${orbH}`} className="w-full h-full select-none block">
          <line x1={cx - axX} y1={cy} x2={cx + axX} y2={cy} stroke="#64748B" strokeWidth={1.4} />
          <line x1={cx} y1={cy + axY} x2={cx} y2={cy - axY} stroke="#64748B" strokeWidth={1.4} />
          <circle
            cx={cx}
            cy={cy}
            r={orbitR}
            fill="rgba(124, 58, 237, 0.05)"
            stroke="#CBD5E1"
            strokeDasharray="4 3"
            strokeWidth={1.5}
          />

          <line x1={tipX} y1={tipY} x2={tipX} y2={cy} stroke="#7C3AED" strokeWidth={1.8} strokeDasharray="3 2" />
          <line x1={tipX} y1={tipY} x2={cx} y2={tipY} stroke="#0D9488" strokeWidth={1.8} strokeDasharray="3 2" />
          <line x1={cx} y1={cy} x2={tipX} y2={tipY} stroke="#0284C7" strokeWidth={3.2} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={3.2} fill="#0F172A" />
          <circle cx={tipX} cy={tipY} r={8.5} fill="rgba(220, 38, 38, 0.2)" />
          <circle cx={tipX} cy={tipY} r={5} fill="#DC2626" stroke="#FFFFFF" strokeWidth={2} />

          <text x={cx + orbitR + 6} y={cy + 15} textAnchor="start" fill="#334155" fontSize={12} fontWeight={500} className="font-mono tabular-nums">+{amplitude.toFixed(1)}</text>
          <text x={cx - orbitR - 6} y={cy + 15} textAnchor="end" fill="#334155" fontSize={12} fontWeight={500} className="font-mono tabular-nums">-{amplitude.toFixed(1)}</text>
          <text x={cx + 8} y={cy - axY + 12} fill="#334155" fontSize={12.5} fontWeight={600} className="font-sans">+j Im</text>
          <text x={cx + axX + 4} y={cy + 4} textAnchor="start" fill="#334155" fontSize={12.5} fontWeight={600} className="font-sans">Re</text>
        </svg>
      </div>
    </ChartBox>
  );
}

export function PhasorWavesChart({
  amplitude = 1.5,
  frequency = 0.5,
  phaseDeg = 0,
  currentAngleDeg = 0,
}) {
  const angleRad = (currentAngleDeg * Math.PI) / 180;
  const realCoord = amplitude * Math.cos(angleRad);
  const imagCoord = amplitude * Math.sin(angleRad);

  const [plotRef, { width: plotW, height: plotH }] = usePlotSize(460, 290);
  const pad = { top: 12, right: 14, bottom: 42, left: 50 };
  const innerW = Math.max(120, plotW - pad.left - pad.right);
  const innerH = Math.max(80, plotH - pad.top - pad.bottom);
  const maxY = Math.max(1.2, amplitude * 1.2);
  const getX = (theta) => pad.left + (theta / TWO_PI) * innerW;
  const getY = (val) => pad.top + (1 - (val + maxY) / (2 * maxY)) * innerH;
  const zeroY = getY(0);

  const { cosPath, sinPath } = useMemo(() => {
    const steps = 120;
    const cPts = [];
    const sPts = [];
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * TWO_PI;
      const x = (pad.left + (th / TWO_PI) * innerW).toFixed(1);
      const yCos = (pad.top + (1 - (amplitude * Math.cos(th) + maxY) / (2 * maxY)) * innerH).toFixed(1);
      const ySin = (pad.top + (1 - (amplitude * Math.sin(th) + maxY) / (2 * maxY)) * innerH).toFixed(1);
      cPts.push(`${i === 0 ? 'M' : 'L'} ${x} ${yCos}`);
      sPts.push(`${i === 0 ? 'M' : 'L'} ${x} ${ySin}`);
    }
    return { cosPath: cPts.join(' '), sinPath: sPts.join(' ') };
  }, [amplitude, maxY, pad.left, pad.top, innerW, innerH]);

  const normRad = ((currentAngleDeg % 360) / 360) * TWO_PI;
  const cursorX = getX(normRad);

  return (
    <ChartBox
      title="Re & Im Projections"
      minHeightClass="h-[310px] sm:h-[340px] lg:h-[375px]"
      legend={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
            <span>Re cos(θ)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>Im sin(θ)</span>
          </span>
        </div>
      }
      headerMeta={
        <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums">
          ω = {(TWO_PI * frequency).toFixed(1)} rad/s
        </span>
      }
    >
      <div ref={plotRef} className="w-full h-full flex-1 min-h-0 overflow-hidden">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none block">
          {[-amplitude, 0, amplitude].map((yt) => {
            const yp = getY(yt);
            return (
              <g key={`py-${yt}`}>
                <line x1={pad.left} y1={yp} x2={plotW - pad.right} y2={yp} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth={1} />
                <text x={pad.left - 8} y={yp + 4} textAnchor="end" fill="#334155" fontSize={12} fontWeight={500} className="font-mono tabular-nums">
                  {yt.toFixed(1)}
                </text>
              </g>
            );
          })}

          {[
            { r: 0, l: '0' },
            { r: Math.PI, l: 'π' },
            { r: TWO_PI, l: '2π' },
          ].map((xt) => (
            <g key={`px-${xt.l}`}>
              <line x1={getX(xt.r)} y1={pad.top} x2={getX(xt.r)} y2={plotH - pad.bottom} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth={1} />
              <text x={getX(xt.r)} y={plotH - pad.bottom + 17} textAnchor="middle" fill="#334155" fontSize={12} fontWeight={500} className="font-mono tabular-nums">
                {xt.l}
              </text>
            </g>
          ))}

          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={plotH - pad.bottom} stroke="#64748B" strokeWidth={1.5} />
          <line x1={pad.left} y1={plotH - pad.bottom} x2={plotW - pad.right} y2={plotH - pad.bottom} stroke="#64748B" strokeWidth={1.5} />
          <line x1={pad.left} y1={zeroY} x2={plotW - pad.right} y2={zeroY} stroke="#94A3B8" strokeWidth={1.1} />

          <path d={cosPath} fill="none" stroke="#7C3AED" strokeWidth={2.8} strokeLinecap="round" />
          <path d={sinPath} fill="none" stroke="#0D9488" strokeWidth={2.8} strokeLinecap="round" />

          <SvgPlayhead x={cursorX} yTop={pad.top} yBottom={plotH - pad.bottom} cy={getY(realCoord)} visible />
          <circle cx={cursorX} cy={getY(imagCoord)} r={4.5} fill="#0D9488" stroke="#F8F9FC" strokeWidth={2} />

          <text x={(pad.left + plotW - pad.right) / 2} y={plotH - 7} textAnchor="middle" fill="#334155" fontSize={12} fontWeight={500} className="font-sans">
            Phase ωt + ϕ (ϕ = {phaseDeg}°)
          </text>
          <text x={13} y={pad.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 13 ${pad.top + innerH / 2})`} fill="#334155" fontSize={12} fontWeight={500} className="font-sans">
            Amplitude
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/**
 * Side-by-side Phasor Laboratory visualization
 */
export default function PhasorLaboratory({
  amplitude = 1.5,
  frequency = 0.5,
  phaseDeg = 0,
  currentAngleDeg = 0,
}) {
  return (
    <SimGraphsPair>
      <PhasorOrbitChart amplitude={amplitude} currentAngleDeg={currentAngleDeg} />
      <PhasorWavesChart
        amplitude={amplitude}
        frequency={frequency}
        phaseDeg={phaseDeg}
        currentAngleDeg={currentAngleDeg}
      />
    </SimGraphsPair>
  );
}
