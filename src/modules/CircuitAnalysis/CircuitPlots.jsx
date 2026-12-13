import React, { useMemo } from 'react';
import ChartBox from '../../components/platform/ChartBox.jsx';
import { formatSI } from './circuitTypes.js';

function SvgAxisFrame({ width = 520, height = 248, pad = { l: 64, r: 22, t: 22, b: 38 }, children }) {
  const pw = width - pad.l - pad.r;
  const ph = height - pad.t - pad.b;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full block select-none">
      {[0.25, 0.5, 0.75].map((f) => (
        <React.Fragment key={f}>
          <line
            x1={pad.l}
            y1={pad.t + ph * f}
            x2={pad.l + pw}
            y2={pad.t + ph * f}
            stroke="rgba(15,15,13,0.16)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <line
            x1={pad.l + pw * f}
            y1={pad.t}
            x2={pad.l + pw * f}
            y2={pad.t + ph}
            stroke="rgba(15,15,13,0.16)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        </React.Fragment>
      ))}
      <line x1={pad.l} y1={pad.t} x2={pad.l} y2={pad.t + ph} stroke="#0F0F0D" strokeWidth="1.6" />
      <line x1={pad.l} y1={pad.t + ph} x2={pad.l + pw} y2={pad.t + ph} stroke="#0F0F0D" strokeWidth="1.6" />
      {children({ width, height, pad, pw, ph })}
    </svg>
  );
}

/**
 * Interactive plots wrapped in unified ChartBox for Transient, AC Bode/Phasor, Op-Amp Transfer, and DC Power.
 */
export default function CircuitPlots({ analysisResult }) {
  const plotData = analysisResult?.plotData;
  if (!analysisResult?.ok || !plotData) return null;

  if (plotData.kind === 'transient') {
    const { series, tau, tEnd, hasCap, probeLabel } = plotData;
    const vVals = series.map((p) => p.vMain);
    const iVals = series.map((p) => p.iMain);
    const vMin = Math.min(0, ...vVals);
    const vMax = Math.max(0.1, ...vVals);
    const vSpan = Math.max(1e-6, vMax - vMin) * 1.15;
    const iMin = Math.min(0, ...iVals);
    const iMax = Math.max(1e-6, ...iVals);
    const iSpan = Math.max(1e-9, iMax - iMin) * 1.15;

    return (
      <div className="grid grid-cols-1 min-[900px]:grid-cols-[48%_48%] min-[900px]:justify-between gap-6">
        <ChartBox
          title={`Transient Voltage Response (${probeLabel})`}
          accentColor="#EA580C"
          exportName="circuit-transient-voltage.png"
          minHeightClass="min-h-[195px] min-[900px]:h-[34vh]"
          headerMeta={<span>Time constant τ = {formatSI(tau, 's')} · Window [0, 5τ]</span>}
        >
          <SvgAxisFrame>
            {({ pad, pw, ph }) => {
              const mapX = (t) => pad.l + (t / tEnd) * pw;
              const mapY = (v) => pad.t + ph - ((v - (vMin - 0.05 * vSpan)) / vSpan) * ph;
              const pathD = series
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(1)} ${mapY(p.vMain).toFixed(1)}`)
                .join(' ');
              const tauX = mapX(tau);
              return (
                <>
                  <line x1={tauX} y1={pad.t} x2={tauX} y2={pad.t + ph} stroke="#EA580C" strokeOpacity="0.65" strokeWidth="1.3" strokeDasharray="4 3" />
                  <text x={tauX + 4} y={pad.t + 14} className="font-mono text-[13px] font-medium" fill="#EA580C">
                    1τ
                  </text>
                  <path d={pathD} fill="none" stroke="#EA580C" strokeWidth="2.6" strokeLinecap="round" />
                  <text x={pad.l - 6} y={pad.t + 10} textAnchor="end" fill="#334155" className="font-mono text-[13px] font-medium">
                    {vMax.toFixed(2)}V
                  </text>
                  <text x={pad.l - 6} y={pad.t + ph} textAnchor="end" fill="#334155" className="font-mono text-[13px] font-medium">
                    {vMin.toFixed(2)}V
                  </text>
                  <text x={pad.l + pw / 2} y={pad.t + ph + 28} textAnchor="middle" fill="#334155" className="font-sans text-[13px] font-medium">
                    Time t (0 to {formatSI(tEnd, 's')})
                  </text>
                </>
              );
            }}
          </SvgAxisFrame>
        </ChartBox>

        <ChartBox
          title={`Transient Current Response (${hasCap ? 'I_C(t)' : 'I_L(t)'})`}
          accentColor="#2563EB"
          exportName="circuit-transient-current.png"
          minHeightClass="min-h-[195px] min-[900px]:h-[34vh]"
          headerMeta={<span>Peak |I| = {formatSI(Math.max(...iVals.map(Math.abs)), 'A')}</span>}
        >
          <SvgAxisFrame>
            {({ pad, pw, ph }) => {
              const mapX = (t) => pad.l + (t / tEnd) * pw;
              const mapY = (iv) => pad.t + ph - ((iv - (iMin - 0.05 * iSpan)) / iSpan) * ph;
              const pathD = series
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(1)} ${mapY(p.iMain).toFixed(1)}`)
                .join(' ');
              const zeroY = mapY(0);
              return (
                <>
                  {zeroY >= pad.t && zeroY <= pad.t + ph && (
                    <line x1={pad.l} y1={zeroY} x2={pad.l + pw} y2={zeroY} stroke="rgba(15,15,13,0.45)" strokeWidth="1.15" />
                  )}
                  <path d={pathD} fill="none" stroke="#2563EB" strokeWidth="2.6" strokeLinecap="round" />
                  <text x={pad.l - 6} y={pad.t + 10} textAnchor="end" fill="#334155" className="font-mono text-[13px] font-medium">
                    {formatSI(iMax, 'A')}
                  </text>
                  <text x={pad.l - 6} y={pad.t + ph} textAnchor="end" fill="#334155" className="font-mono text-[13px] font-medium">
                    {formatSI(iMin, 'A')}
                  </text>
                  <text x={pad.l + pw / 2} y={pad.t + ph + 28} textAnchor="middle" fill="#334155" className="font-sans text-[13px] font-medium">
                    Time t (0 to {formatSI(tEnd, 's')})
                  </text>
                </>
              );
            }}
          </SvgAxisFrame>
        </ChartBox>
      </div>
    );
  }

  if (plotData.kind === 'ac') {
    const { sweepPoints, f0, resonantHz, probeLabel, phasors } = plotData;
    const minLogF = sweepPoints.length ? Math.log10(sweepPoints[0].freq) : 1;
    const maxLogF = sweepPoints.length ? Math.log10(sweepPoints[sweepPoints.length - 1].freq) : 5;
    const dbVals = sweepPoints.map((p) => p.gainDb);
    const dbMin = Math.min(-40, ...dbVals);
    const dbMax = Math.max(3, ...dbVals);
    const dbSpan = Math.max(6, dbMax - dbMin);

    const maxPhasor = Math.max(1e-3, ...phasors.map((p) => p.mag));
    const phasorColors = ['#EA580C', '#2563EB', '#16A34A', '#C2410C', '#6B5145'];

    return (
      <div className="grid grid-cols-1 min-[900px]:grid-cols-[48%_48%] min-[900px]:justify-between gap-6">
        <ChartBox
          title={`AC Frequency Response (${probeLabel} Magnitude & Phase)`}
          accentColor="#EA580C"
          exportName="circuit-ac-bode.png"
          minHeightClass="min-h-[195px] min-[900px]:h-[34vh]"
          headerMeta={
            <span>
              Operating f = {formatSI(f0, 'Hz')}
              {resonantHz ? ` · Resonant f₀ = ${formatSI(resonantHz, 'Hz')}` : ''}
            </span>
          }
        >
          <SvgAxisFrame>
            {({ pad, pw, ph }) => {
              const mapX = (freq) =>
                pad.l + ((Math.log10(freq) - minLogF) / Math.max(0.1, maxLogF - minLogF)) * pw;
              const mapDbY = (db) => pad.t + ph - ((db - dbMin) / dbSpan) * ph;
              const mapPhY = (deg) => pad.t + ph - ((deg + 180) / 360) * ph;

              const magPath = sweepPoints
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.freq).toFixed(1)} ${mapDbY(p.gainDb).toFixed(1)}`)
                .join(' ');
              const phPath = sweepPoints
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.freq).toFixed(1)} ${mapPhY(p.phaseDeg).toFixed(1)}`)
                .join(' ');
              const f0X = mapX(f0);

              return (
                <>
                  <line x1={f0X} y1={pad.t} x2={f0X} y2={pad.t + ph} stroke="#16A34A" strokeWidth="1.4" strokeDasharray="4 3" />
                  <text x={f0X + 4} y={pad.t + 14} fill="#16A34A" className="font-mono text-[13px] font-medium">
                    f={formatSI(f0, 'Hz')}
                  </text>
                  <path d={phPath} fill="none" stroke="#2563EB" strokeWidth="2.1" strokeDasharray="4 3" />
                  <path d={magPath} fill="none" stroke="#EA580C" strokeWidth="2.6" strokeLinecap="round" />
                  <text x={pad.l - 6} y={pad.t + 10} textAnchor="end" fill="#334155" className="font-mono text-[13px] font-medium">
                    {dbMax.toFixed(0)} dB
                  </text>
                  <text x={pad.l - 6} y={pad.t + ph} textAnchor="end" fill="#334155" className="font-mono text-[13px] font-medium">
                    {dbMin.toFixed(0)} dB
                  </text>
                  <text x={pad.l + pw / 2} y={pad.t + ph + 28} textAnchor="middle" fill="#334155" className="font-sans text-[13px] font-medium">
                    Log Frequency (Solid: |H| dB · Dashed: Phase °)
                  </text>
                </>
              );
            }}
          </SvgAxisFrame>
        </ChartBox>

        <ChartBox
          title="AC Component Voltage Phasor Diagram"
          accentColor="#2563EB"
          exportName="circuit-ac-phasor.png"
          minHeightClass="min-h-[195px] min-[900px]:h-[34vh]"
          headerMeta={<span>Peak magnitude &amp; phase angles at {formatSI(f0, 'Hz')}</span>}
        >
          <svg viewBox="0 -28 450 258" className="w-full h-full block select-none">
            <circle cx="135" cy="115" r="82" fill="none" stroke="rgba(15,15,13,0.28)" strokeWidth="1.2" strokeDasharray="4 3" />
            <line x1="40" y1="115" x2="230" y2="115" stroke="#0F0F0D" strokeWidth="1.4" />
            <line x1="135" y1="20" x2="135" y2="210" stroke="#0F0F0D" strokeWidth="1.4" />
            {phasors.map((ph, idx) => {
              const color = phasorColors[idx % phasorColors.length];
              const scale = 76 / maxPhasor;
              const x2 = 135 + ph.re * scale;
              const y2 = 115 - ph.im * scale;
              return (
                <g key={ph.label}>
                  <line x1="135" y1="115" x2={x2} y2={y2} stroke={color} strokeWidth="2.6" strokeLinecap="round" />
                  <circle cx={x2} cy={y2} r="4" fill={color} />
                  <text x="242" y={36 + idx * 24} fill={color} className="font-mono text-[13px] font-medium">
                    {`${ph.label}: ${ph.mag.toFixed(2)}V ∠ ${ph.deg.toFixed(1)}°`}
                  </text>
                </g>
              );
            })}
          </svg>
        </ChartBox>
      </div>
    );
  }

  if (plotData.kind === 'opamp') {
    const { transferCurve, vin, vout, vSatPos, vSatNeg } = plotData;
    const vinVals = transferCurve.map((p) => p.vin);
    const minVin = Math.min(...vinVals);
    const maxVin = Math.max(...vinVals);
    const maxY = Math.max(Math.abs(vSatPos), Math.abs(vSatNeg), 5) * 1.18;

    return (
      <div className="w-full min-[900px]:w-[58%] min-[900px]:mx-auto">
        <ChartBox
          title="Op-Amp Voltage Transfer Curve (Vout vs Vin)"
          accentColor="#EA580C"
          exportName="opamp-transfer-curve.png"
          minHeightClass="min-h-[210px] min-[900px]:h-[38vh]"
          headerMeta={<span>Supply saturation rails: {vSatNeg} V to +{vSatPos} V</span>}
        >
          <SvgAxisFrame>
            {({ pad, pw, ph }) => {
              const mapX = (x) => pad.l + ((x - minVin) / Math.max(1e-6, maxVin - minVin)) * pw;
              const mapY = (y) => pad.t + ph / 2 - (y / maxY) * (ph / 2);
              const curveD = transferCurve
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.vin).toFixed(1)} ${mapY(p.vout).toFixed(1)}`)
                .join(' ');
              const opX = mapX(Math.max(minVin, Math.min(maxVin, vin)));
              const opY = mapY(vout);
              const anchorEnd = opX > pad.l + pw - 105;
              const labelY = opY - pad.t < 18 ? opY + 16 : opY - 6;
              return (
                <>
                  <line x1={pad.l} y1={mapY(vSatPos)} x2={pad.l + pw} y2={mapY(vSatPos)} stroke="#EA580C" strokeOpacity="0.65" strokeWidth="1.2" strokeDasharray="4 3" />
                  <line x1={pad.l} y1={mapY(vSatNeg)} x2={pad.l + pw} y2={mapY(vSatNeg)} stroke="#EA580C" strokeOpacity="0.65" strokeWidth="1.2" strokeDasharray="4 3" />
                  <line x1={pad.l} y1={pad.t + ph / 2} x2={pad.l + pw} y2={pad.t + ph / 2} stroke="rgba(15,15,13,0.45)" strokeWidth="1.15" />
                  <line x1={mapX(0)} y1={pad.t} x2={mapX(0)} y2={pad.t + ph} stroke="rgba(15,15,13,0.45)" strokeWidth="1.15" />
                  <path d={curveD} fill="none" stroke="#EA580C" strokeWidth="2.7" strokeLinecap="round" />
                  <circle cx={opX} cy={opY} r="5.2" fill="#16A34A" stroke="#EAECE3" strokeWidth="1.8" />
                  <text
                    x={anchorEnd ? opX - 8 : opX + 8}
                    y={labelY}
                    textAnchor={anchorEnd ? 'end' : 'start'}
                    fill="#16A34A"
                    className="font-mono text-[13px] font-medium"
                  >
                    Q({vin.toFixed(1)}V, {vout.toFixed(2)}V)
                  </text>
                </>
              );
            }}
          </SvgAxisFrame>
        </ChartBox>
      </div>
    );
  }

  // DC Bar Summary (Component Voltage Drops & Power)
  const dcRows = useMemo(() => (plotData.components || []).slice(0, 8), [plotData]);
  const maxP = Math.max(1e-6, ...dcRows.map((r) => Math.abs(r.power || 0)));

  return (
    <div className="w-full min-[900px]:w-[58%] min-[900px]:mx-auto">
      <ChartBox
        title="DC Component Power & Voltage Distribution"
        accentColor="#EA580C"
        exportName="circuit-dc-distribution.png"
        minHeightClass="min-h-[210px] min-[900px]:h-[38vh]"
        headerMeta={<span>Comparing absolute power supplied/dissipated across components</span>}
      >
        <div className="space-y-2 px-3 py-3 overflow-y-auto">
          {dcRows.map((row) => {
            const frac = Math.min(100, (Math.abs(row.power || 0) / maxP) * 100);
            return (
              <div key={row.id} className="grid grid-cols-[minmax(90px,auto)_1fr_auto] items-center gap-3 text-[14px]">
                <span className="font-mono font-medium text-[#0F172A]">
                  {row.label}
                </span>
                <div className="h-3 rounded-full bg-[#DCE0D4] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(2, frac)}%`,
                      backgroundColor: row.type.includes('Source') ? '#16A34A' : '#EA580C',
                    }}
                  />
                </div>
                <span className="font-mono font-medium text-right text-[#7C3AED] tabular-nums whitespace-nowrap">
                  {`${row.voltage.toFixed(2)}V · ${formatSI(Math.abs(row.power || 0), 'W')}`}
                </span>
              </div>
            );
          })}
        </div>
      </ChartBox>
    </div>
  );
}
