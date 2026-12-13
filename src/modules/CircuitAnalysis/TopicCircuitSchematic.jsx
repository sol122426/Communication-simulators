import React from 'react';
import { formatSI } from './circuitTypes.js';

/**
 * Parameter-responsive schematic diagram tailored to each topic (1.1 through 2.3),
 * displaying live updated R, L, C, voltage, and frequency values directly on the circuit.
 */
export default function TopicCircuitSchematic({ topicId, params }) {
  const ink = '#0F172A';
  const accent = '#7C3AED';
  const muted = '#475569';
  const blue = '#2563EB';

  const Ground = ({ x, y }) => (
    <g transform={`translate(${x}, ${y})`}>
      <line x1="0" y1="0" x2="0" y2="12" stroke={ink} strokeWidth="2" />
      <line x1="-11" y1="12" x2="11" y2="12" stroke={ink} strokeWidth="2" />
      <line x1="-7" y1="17" x2="7" y2="17" stroke={ink} strokeWidth="1.8" />
      <line x1="-3" y1="22" x2="3" y2="22" stroke={ink} strokeWidth="1.6" />
    </g>
  );

  const ResistorH = ({ x, y, label, val }) => (
    <g transform={`translate(${x}, ${y})`}>
      <polyline
        points="-28,0 -20,0 -16,-7 -10,7 -4,-7 2,7 8,-7 14,7 18,0 28,0"
        fill="none"
        stroke={ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <text x="0" y="-14" fontSize="11" fontWeight="700" fill={ink} textAnchor="middle">
        {label}
      </text>
      <text x="0" y="20" fontSize="10" fontFamily='"JetBrains Mono", ui-monospace, monospace' fill={accent} textAnchor="middle">
        {val}
      </text>
    </g>
  );

  const CapacitorV = ({ x, y, label, val }) => (
    <g transform={`translate(${x}, ${y})`}>
      <line x1="0" y1="-28" x2="0" y2="-4" stroke={ink} strokeWidth="2" />
      <line x1="-13" y1="-4" x2="13" y2="-4" stroke={ink} strokeWidth="2.4" />
      <line x1="-13" y1="4" x2="13" y2="4" stroke={ink} strokeWidth="2.4" />
      <line x1="0" y1="4" x2="0" y2="28" stroke={ink} strokeWidth="2" />
      <text x="19" y="-2" fontSize="11" fontWeight="700" fill={ink}>
        {label}
      </text>
      <text x="19" y="12" fontSize="10" fontFamily='"JetBrains Mono", ui-monospace, monospace' fill={accent}>
        {val}
      </text>
    </g>
  );

  const InductorH = ({ x, y, label, val }) => (
    <g transform={`translate(${x}, ${y})`}>
      <line x1="-28" y1="0" x2="-20" y2="0" stroke={ink} strokeWidth="2" />
      <path d="M -20 0 A 5 6 0 0 1 -10 0 A 5 6 0 0 1 0 0 A 5 6 0 0 1 10 0 A 5 6 0 0 1 20 0" fill="none" stroke={ink} strokeWidth="2" />
      <line x1="20" y1="0" x2="28" y2="0" stroke={ink} strokeWidth="2" />
      <text x="0" y="-14" fontSize="11" fontWeight="700" fill={ink} textAnchor="middle">
        {label}
      </text>
      <text x="0" y="20" fontSize="10" fontFamily='"JetBrains Mono", ui-monospace, monospace' fill={accent} textAnchor="middle">
        {val}
      </text>
    </g>
  );

  const SourceV = ({ x, y, label, val, isAc = false }) => (
    <g transform={`translate(${x}, ${y})`}>
      <line x1="0" y1="-34" x2="0" y2="-17" stroke={ink} strokeWidth="2" />
      <circle cx="0" cy="0" r="17" fill="#FFF" stroke={ink} strokeWidth="2" />
      <line x1="0" y1="17" x2="0" y2="34" stroke={ink} strokeWidth="2" />
      {isAc ? (
        <path d="M -9 0 Q -4.5 -8, 0 0 T 9 0" fill="none" stroke={accent} strokeWidth="2" />
      ) : (
        <>
          <path d="M -4 -6 H 4 M 0 -10 V -2" stroke={accent} strokeWidth="1.8" />
          <line x1="-4" y1="7" x2="4" y2="7" stroke={ink} strokeWidth="1.8" />
        </>
      )}
      <text x="-24" y="-3" fontSize="11" fontWeight="700" fill={ink} textAnchor="end">
        {label}
      </text>
      <text x="-24" y="11" fontSize="10" fontFamily='"JetBrains Mono", ui-monospace, monospace' fill={muted} textAnchor="end">
        {val}
      </text>
    </g>
  );

  return (
    <svg viewBox="0 0 460 190" className="w-full h-auto block select-none bg-[#FFFFFF] rounded-lg border border-[#E2E8F0]">
      {(topicId === '1.1' || topicId === '1.4' || topicId === '1.6' || (topicId === '1.3' && params.topology !== 'opamp_inv')) && (
        <>
          <SourceV
            x={96}
            y={95}
            label={topicId === '1.6' ? 'White Noise' : 'Vin(t)'}
            val={
              topicId === '1.1'
                ? `${params.amplitude}V · ${params.f0}Hz`
                : topicId === '1.6'
                ? `${params.noiseNvRtHz} nV/√Hz`
                : `${params.vin} V`
            }
            isAc={topicId === '1.1' || topicId === '1.6'}
          />
          <polyline points="96,61 96,46 168,46" fill="none" stroke={ink} strokeWidth="2" />
          <ResistorH x={196} y={46} label="R" val={formatSI(params.resistance, 'Ω')} />
          <polyline points="224,46 310,46 310,67" fill="none" stroke={ink} strokeWidth="2" />
          <CapacitorV x={310} y={95} label="C" val={formatSI(params.capacitance, 'F')} />
          <polyline points="96,129 96,144 310,144 310,123" fill="none" stroke={ink} strokeWidth="2" />
          <Ground x={96} y={144} />
          <line x1="310" y1="46" x2="386" y2="46" stroke={blue} strokeWidth="2" />
          <circle cx="386" cy="46" r="3.5" fill={blue} />
          <text x="394" y="50" fontSize="11" fontWeight="700" fill={blue}>
            Vout(t)
          </text>
        </>
      )}

      {(topicId === '1.2' || topicId === '2.2' || topicId === '2.3') && (
        <>
          <SourceV
            x={82}
            y={95}
            label={topicId === '2.2' ? 'Mixer' : 'Vs'}
            val={
              topicId === '1.2'
                ? `${params.amplitude}V∠${params.phaseDeg}°`
                : topicId === '2.3'
                ? `${params.sideband}`
                : `ϕ=${params.phaseDeg}°`
            }
            isAc
          />
          <polyline points="82,61 82,46 130,46" fill="none" stroke={ink} strokeWidth="2" />
          <ResistorH x={158} y={46} label="R" val={formatSI(params.resistance, 'Ω')} />
          <line x1="186" y1="46" x2="226" y2="46" stroke={ink} strokeWidth="2" />
          <InductorH x={254} y={46} label="L" val={formatSI(params.inductance, 'H')} />
          <polyline points="282,46 352,46 352,67" fill="none" stroke={ink} strokeWidth="2" />
          <CapacitorV x={352} y={95} label="C" val={formatSI(params.capacitance, 'F')} />
          <polyline points="82,129 82,144 352,144 352,123" fill="none" stroke={ink} strokeWidth="2" />
          <Ground x={82} y={144} />
          <line x1="352" y1="46" x2="404" y2="46" stroke={blue} strokeWidth="2" />
          <circle cx="404" cy="46" r="3.5" fill={blue} />
          <text x="412" y="50" fontSize="11" fontWeight="700" fill={blue}>
            Vout
          </text>
        </>
      )}

      {topicId === '1.3' && params.topology === 'opamp_inv' && (
        <>
          <SourceV x={78} y={115} label="Vin" val={`${params.vin} V`} />
          <polyline points="78,81 78,76 122,76" fill="none" stroke={ink} strokeWidth="2" />
          <ResistorH x={150} y={76} label="Rin" val={formatSI(params.rin, 'Ω')} />
          <line x1="178" y1="76" x2="236" y2="76" stroke={ink} strokeWidth="2" />
          {/* Feedback Rf */}
          <polyline points="208,76 208,30 248,30" fill="none" stroke={ink} strokeWidth="2" />
          <ResistorH x={276} y={30} label="Rf" val={formatSI(params.rf, 'Ω')} />
          <polyline points="304,30 356,30 356,92" fill="none" stroke={ink} strokeWidth="2" />
          {/* Op-Amp */}
          <polygon points="236,60 236,124 316,92" fill="#FFF" stroke={ink} strokeWidth="2" />
          <text x="246" y="81" fontSize="13" fontWeight="700" fill={accent}>−</text>
          <text x="246" y="112" fontSize="12" fontWeight="700" fill="#16A34A">+</text>
          <line x1="316" y1="92" x2="394" y2="92" stroke={blue} strokeWidth="2" />
          <circle cx="394" cy="92" r="3.5" fill={blue} />
          <text x="402" y="96" fontSize="11" fontWeight="700" fill={blue}>Vout</text>
          {/* Ground non-inv and source */}
          <polyline points="236,108 214,108 214,148" fill="none" stroke={ink} strokeWidth="2" />
          <polyline points="78,149 78,154 214,154 214,148" fill="none" stroke={ink} strokeWidth="2" />
          <Ground x={214} y={154} />
        </>
      )}

      {(topicId === '1.5' || topicId === '1.7') && (
        <>
          <SourceV
            x={88}
            y={95}
            label={topicId === '1.5' ? 'Vs + vn' : '±Vs + w'}
            val={topicId === '1.5' ? `${params.vBias}V (${params.tempK}K)` : `±${params.vSignal}V`}
          />
          <polyline points="88,61 88,46 156,46" fill="none" stroke={ink} strokeWidth="2" />
          <ResistorH x={184} y={46} label="R1" val={formatSI(params.r1, 'Ω')} />
          <polyline points="212,46 286,46 286,67" fill="none" stroke={ink} strokeWidth="2" />
          {/* R2 Vertical */}
          <polyline points="286,67 286,74 278,78 294,85 278,92 294,99 278,106 294,113 286,117 286,144" fill="none" stroke={ink} strokeWidth="2" />
          <text x="304" y="92" fontSize="11" fontWeight="700" fill={ink}>R2</text>
          <text x="304" y="106" fontSize="10" fontFamily='"JetBrains Mono", ui-monospace, monospace' fill={accent}>{formatSI(params.r2, 'Ω')}</text>
          <polyline points="88,129 88,144 286,144" fill="none" stroke={ink} strokeWidth="2" />
          <Ground x={88} y={144} />
          <line x1="286" y1="46" x2="370" y2="46" stroke={blue} strokeWidth="2" />
          <circle cx="370" cy="46" r="3.5" fill={blue} />
          <text x="378" y="50" fontSize="11" fontWeight="700" fill={blue}>
            {topicId === '1.5' ? 'Vout(t)' : 'Comparator'}
          </text>
        </>
      )}

      {topicId === '2.1' && (
        <>
          <SourceV x={76} y={95} label="sAM(t)" val={`${params.ac}V · μ=${params.mu}`} isAc />
          <polyline points="76,61 76,46 132,46" fill="none" stroke={ink} strokeWidth="2" />
          {/* Diode */}
          <polygon points="132,35 132,57 154,46" fill="#FFF" stroke={ink} strokeWidth="2" />
          <line x1="154" y1="34" x2="154" y2="58" stroke={accent} strokeWidth="2.4" />
          <text x="143" y="26" fontSize="10" fontWeight="700" fill={ink} textAnchor="middle">D1 (Vf={params.vf}V)</text>
          <line x1="154" y1="46" x2="320" y2="46" stroke={ink} strokeWidth="2" />
          {/* C Hold */}
          <line x1="226" y1="46" x2="226" y2="67" stroke={ink} strokeWidth="2" />
          <CapacitorV x={226} y={95} label="C" val={formatSI(params.cHold, 'F')} />
          <line x1="226" y1="123" x2="226" y2="144" stroke={ink} strokeWidth="2" />
          {/* RL Load */}
          <polyline points="320,46 320,74 312,78 328,85 312,92 328,99 312,106 328,113 320,117 320,144" fill="none" stroke={ink} strokeWidth="2" />
          <text x="336" y="92" fontSize="11" fontWeight="700" fill={ink}>RL</text>
          <text x="336" y="106" fontSize="10" fontFamily='"JetBrains Mono", ui-monospace, monospace' fill={accent}>{formatSI(params.rLoad, 'Ω')}</text>
          <polyline points="76,129 76,144 320,144" fill="none" stroke={ink} strokeWidth="2" />
          <Ground x={76} y={144} />
          <line x1="320" y1="46" x2="394" y2="46" stroke={blue} strokeWidth="2" />
          <circle cx="394" cy="46" r="3.5" fill={blue} />
          <text x="402" y="50" fontSize="11" fontWeight="700" fill={blue}>Vc(t)</text>
        </>
      )}
    </svg>
  );
}
