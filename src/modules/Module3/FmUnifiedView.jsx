import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import katex from 'katex';
import {
  BookOpen,
  Radio,
  Waves,
  Cpu,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import {
  FM_LIMITS,
  computeFmSpectrum,
  generateAngleModulationSignals,
  generateFmDemodSignals,
} from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmSpectrumChart from './FmSpectrumChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import {
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ParamChoiceGrid,
  ParamSlider,
  PlaybackControlRow,
  MoreParamsSection,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import { usePlayheadAnimation } from '../../components/platform/PlayheadContext.jsx';

const FM_INPUT_SHAPES = [
  { id: 'sine', label: 'Sinusoidal', shortLabel: 'Sine' },
  { id: 'triangle', label: 'Triangle', shortLabel: 'Tri' },
  { id: 'square', label: 'Square', shortLabel: 'Square' },
];

const FM_TOPICS = [
  { id: 'basics', label: 'FM Basics', shortLabel: 'Basics', Icon: Radio },
  { id: 'nb-wb', label: 'NBFM vs WBFM', shortLabel: 'NB/WB', Icon: Waves },
  { id: 'demod', label: 'FM Demodulation', shortLabel: 'Demod', Icon: Cpu },
];

const DEMOD_OPTIONS = [
  { id: 'discriminator', label: 'Discriminator', shortLabel: 'Discrim' },
  { id: 'pll', label: 'Phase-Locked Loop', shortLabel: 'PLL' },
];

const FM_PRESETS = [
  { id: 'standard', label: 'Standard WBFM (β = 4.0)', shape: 'sine', fc: 18, fm: 1.5, Am: 1.0, deltaF: 6.0 },
  { id: 'narrowband', label: 'Narrowband FM (β = 0.5)', shape: 'sine', fc: 18, fm: 2.0, Am: 1.0, deltaF: 1.0 },
  { id: 'high-dev', label: 'High Deviation (Δf = 9 Hz)', shape: 'sine', fc: 20, fm: 1.5, Am: 1.5, deltaF: 9.0 },
  { id: 'triangle', label: 'Triangle Modulating Wave', shape: 'triangle', fc: 18, fm: 1.5, Am: 1.0, deltaF: 6.0 },
  { id: 'square', label: 'Square FSK-Like Swing', shape: 'square', fc: 18, fm: 1.5, Am: 1.0, deltaF: 6.0 },
  { id: 'custom', label: 'Custom' },
];

const WHAT_HAPPENS_ITEMS = [
  {
    id: 'am',
    question: 'What happens when message amplitude (A_m) increases?',
    answer:
      'Since Δf = k_f · A_m, increasing A_m raises the frequency deviation Δf and modulation index β. The FM wave swings farther above and below f_c while keeping constant amplitude A_c.',
  },
  {
    id: 'fm',
    question: 'What happens when message frequency (f_m) increases?',
    answer:
      'The FM frequency alternates faster between f_max and f_min. Peak deviation Δf = k_f · A_m stays unchanged, so the modulation index β = Δf / f_m decreases.',
  },
  {
    id: 'df',
    question: 'What happens when frequency deviation (Δf) increases?',
    answer:
      'f_max = f_c + Δf rises and f_min = f_c − Δf drops, increasing the modulation index β = Δf / f_m and creating wider frequency compression and expansion.',
  },
  {
    id: 'const-amp',
    question: 'Why does the amplitude of FM remain constant?',
    answer:
      'In s(t) = A_c cos[2πf_c t + 2πk_f ∫m(τ)dτ], m(t) only modifies the cosine angle—never the outer amplitude A_c.',
  },
];

function DiscriminatorBlockDiagram({ activeStep, onSelectStep }) {
  const blocks = [
    { id: 'in', x: 8, w: 72, title: 'FM In', sub: 's(t)' },
    { id: 'diff', x: 98, w: 86, title: 'Diff d/dt', sub: 'FM → AM' },
    { id: 'env', x: 202, w: 88, title: 'Envelope', sub: '|ds/dt|' },
    { id: 'lpf', x: 308, w: 78, title: 'DC/LPF', sub: 'Cut f_c' },
    { id: 'out', x: 404, w: 78, title: 'Output', sub: 'm̂(t)' },
  ];

  return (
    <svg viewBox="0 0 490 76" className="w-full h-auto select-none">
      {blocks.slice(0, -1).map((b, idx) => {
        const next = blocks[idx + 1];
        const x1 = b.x + b.w;
        const x2 = next.x;
        return (
          <g key={`arr-${b.id}`}>
            <line x1={x1} y1={38} x2={x2 - 5} y2={38} stroke="#475569" strokeWidth={1.6} />
            <polygon points={`${x2 - 5},34 ${x2},38 ${x2 - 5},42`} fill="#475569" />
          </g>
        );
      })}
      {blocks.map((b) => {
        const isActive = activeStep === b.id;
        return (
          <g key={b.id} onClick={() => onSelectStep(b.id)} className="cursor-pointer">
            <rect
              x={b.x}
              y={12}
              width={b.w}
              height={52}
              rx={10}
              fill={isActive ? '#F5F3FF' : '#FFFFFF'}
              stroke={isActive ? '#7C3AED' : '#CBD5E1'}
              strokeWidth={isActive ? 2 : 1.4}
            />
            <text x={b.x + b.w / 2} y={33} textAnchor="middle" className="text-[11px] font-sans font-semibold fill-[#0F172A]">
              {b.title}
            </text>
            <text x={b.x + b.w / 2} y={50} textAnchor="middle" className="text-[10px] font-mono font-medium fill-[#475569]">
              {b.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function PllBlockDiagram({ activeStep, onSelectStep }) {
  const blocks = [
    { id: 'in', x: 10, y: 8, w: 72, h: 42, title: 'FM In', sub: 's(t)' },
    { id: 'pd', x: 106, y: 8, w: 94, h: 42, title: 'Phase Det', sub: 'Δφ error' },
    { id: 'lpf', x: 224, y: 8, w: 94, h: 42, title: 'Loop LPF', sub: 'Smooths' },
    { id: 'out', x: 344, y: 8, w: 120, h: 42, title: 'Demod Out', sub: 'v_c(t) ∝ m(t)' },
    { id: 'vco', x: 176, y: 68, w: 112, h: 40, title: 'VCO (Feedback)', sub: 'Tracks f_i(t)' },
  ];

  return (
    <svg viewBox="0 0 476 116" className="w-full h-auto select-none">
      <line x1={82} y1={29} x2={101} y2={29} stroke="#475569" strokeWidth={1.6} />
      <polygon points="100,25 106,29 100,33" fill="#475569" />
      <line x1={200} y1={29} x2={219} y2={29} stroke="#475569" strokeWidth={1.6} />
      <polygon points="218,25 224,29 218,33" fill="#475569" />
      <line x1={318} y1={29} x2={339} y2={29} stroke="#475569" strokeWidth={1.6} />
      <polygon points="338,25 344,29 338,33" fill="#475569" />
      <circle cx={330} cy={29} r={3} fill="#0D9488" />
      <polyline points="330,29 330,88 293,88" fill="none" stroke="#0D9488" strokeWidth={1.6} />
      <polygon points="294,84 288,88 294,92" fill="#0D9488" />
      <polyline points="176,88 152,88 152,55" fill="none" stroke="#0D9488" strokeWidth={1.6} />
      <polygon points="148,56 152,50 156,56" fill="#0D9488" />
      {blocks.map((b) => {
        const isActive = activeStep === b.id;
        return (
          <g key={b.id} onClick={() => onSelectStep(b.id)} className="cursor-pointer">
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={10}
              fill={isActive ? '#F5F3FF' : '#FFFFFF'}
              stroke={isActive ? '#7C3AED' : '#CBD5E1'}
              strokeWidth={isActive ? 2 : 1.4}
            />
            <text x={b.x + b.w / 2} y={b.y + 18} textAnchor="middle" className="text-[11px] font-sans font-semibold fill-[#0F172A]">
              {b.title}
            </text>
            <text x={b.x + b.w / 2} y={b.y + 33} textAnchor="middle" className="text-[10px] font-mono font-medium fill-[#475569]">
              {b.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const DEMOD_STEP_NOTES = {
  discriminator: {
    in: 'Constant-amplitude FM signal s(t) arrives with message encoded in instantaneous frequency.',
    diff: 'Differentiating converts frequency variations into amplitude variations: d/dt[cos θ(t)] = −2π f_i(t) sin θ(t).',
    env: 'Envelope detector extracts the varying amplitude peak, which is proportional to f_c + k_f m(t).',
    lpf: 'DC block / LPF removes the constant f_c offset, leaving only k_f m(t).',
    out: 'Recovered message m̂(t) reproduces the original message signal m(t).',
  },
  pll: {
    in: 'Incoming FM wave s(t) enters the Phase-Locked Loop.',
    pd: 'Phase Detector compares incoming FM phase with the local VCO output.',
    lpf: 'Loop Filter smooths the phase error into a clean baseband control voltage.',
    vco: 'VCO shifts its frequency to track incoming f_i(t) = f_c + k_f m(t).',
    out: 'The VCO control voltage directly gives the recovered message m̂(t).',
  },
};

/**
 * Unified Frequency Modulation (FM) Module (3.1) — Two-Zone Graph-First Layout.
 */
export default function FmUnifiedView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeTopic, setActiveTopic] = useState('basics');
  const [selectedPreset, setSelectedPreset] = useState('standard');
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);
  const [openWhatIfId, setOpenWhatIfId] = useState('am');
  const [moreOpen, setMoreOpen] = useState(false);

  // Core FM controls
  const [shape, setShape] = useState('sine');
  const [fc, setFc] = useState(FM_LIMITS.fc.default);
  const [fm, setFm] = useState(FM_LIMITS.fm.default);
  const [Am, setAm] = useState(FM_LIMITS.Am.default);
  const [kf, setKf] = useState(FM_LIMITS.deltaF.default / FM_LIMITS.Am.default);

  // NBFM vs WBFM comparison indices
  const [betaNb, setBetaNb] = useState(0.4);
  const [betaWb, setBetaWb] = useState(4.5);

  // Demodulation mode
  const [demodType, setDemodType] = useState('discriminator');
  const [demodStep, setDemodStep] = useState('diff');

  const deltaF = Math.min(12.0, Math.max(0.5, Number((kf * Am).toFixed(2))));

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [timeOffset, setTimeOffset] = useState(0);
  const lastRef = useRef(null);
  const playheadNorm = usePlayheadAnimation(isPlaying, speed, 6.5);

  useEffect(() => {
    setDemodStep(demodType === 'discriminator' ? 'diff' : 'pd');
  }, [demodType]);

  useEffect(() => {
    if (!isPlaying) {
      lastRef.current = null;
      return undefined;
    }
    let rafId;
    const step = (ts) => {
      if (lastRef.current !== null) {
        setTimeOffset((prev) => prev + ((ts - lastRef.current) / 1000) * 0.22 * speed);
      }
      lastRef.current = ts;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed]);

  const handleSelectPreset = useCallback((presetId) => {
    setSelectedPreset(presetId);
    const p = FM_PRESETS.find((item) => item.id === presetId);
    if (!p || presetId === 'custom') return;
    setShape(p.shape);
    setFc(p.fc);
    setFm(p.fm);
    setAm(p.Am);
    setKf(p.deltaF / Math.max(0.1, p.Am));
  }, []);

  const handleReset = useCallback(() => {
    setSelectedPreset('standard');
    setShape('sine');
    setFc(FM_LIMITS.fc.default);
    setFm(FM_LIMITS.fm.default);
    setAm(FM_LIMITS.Am.default);
    setKf(FM_LIMITS.deltaF.default / FM_LIMITS.Am.default);
    setBetaNb(0.4);
    setBetaWb(4.5);
    setDemodType('discriminator');
    setSpeed(1);
    setTimeOffset(0);
    setIsPlaying(true);
  }, []);

  const shapeLabel = FM_INPUT_SHAPES.find((s) => s.id === shape)?.label || 'Sinusoidal';

  const sim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am,
        Ac: 1.0,
        deltaF,
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 660,
      }),
    [fc, fm, Am, deltaF, shape, timeOffset]
  );

  const nbSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am: 1.0,
        Ac: 1.0,
        deltaF: betaNb * fm,
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 600,
      }),
    [fc, fm, betaNb, shape, timeOffset]
  );

  const wbSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am: 1.0,
        Ac: 1.0,
        deltaF: Math.min(fc - 2, betaWb * fm),
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 600,
      }),
    [fc, fm, betaWb, shape, timeOffset]
  );

  const demodSim = useMemo(
    () =>
      generateFmDemodSignals({
        fc,
        fm,
        Am,
        deltaF,
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 600,
      }),
    [fc, fm, Am, deltaF, shape, timeOffset]
  );

  const fmSpectrum = useMemo(
    () => computeFmSpectrum({ fc, fm, deltaF }),
    [fc, fm, deltaF]
  );

  const instFreqFormulaHtml = useMemo(
    () => katex.renderToString('f_i(t) = f_c + k_f\\,m(t)', { throwOnError: false }),
    []
  );
  const signalFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        's(t) = A_c \\cos\\!\\left[2\\pi f_c t + 2\\pi k_f \\int m(\\tau)\\,d\\tau\\right]',
        { throwOnError: false }
      ),
    []
  );

  const topicInlineMeta = useMemo(() => {
    if (activeTopic === 'nb-wb') {
      return `NBFM β=${betaNb.toFixed(2)} vs WBFM β=${betaWb.toFixed(1)} · f_m=${fm.toFixed(1)} Hz`;
    }
    if (activeTopic === 'demod') {
      return `${demodType === 'discriminator' ? 'Discriminator' : 'PLL'} Recovery · Δf=${deltaF.toFixed(1)} Hz`;
    }
    return `Δf=${deltaF.toFixed(1)} Hz · β=${sim.beta.toFixed(2)} · B_FM=${fmSpectrum.carsonBw.toFixed(1)} Hz`;
  }, [activeTopic, betaNb, betaWb, fm, demodType, deltaF, sim.beta, fmSpectrum.carsonBw]);

  const explanationData = useMemo(() => {
    if (activeTopic === 'nb-wb') {
      return {
        summary: `Narrowband FM keeps modulation index β = ${betaNb.toFixed(2)} < 1 (mostly single sideband pair, bandwidth ≈ 2f_m), while Wideband FM raises β = ${betaWb.toFixed(1)} ≥ 1 to trade extra Carson bandwidth for strong noise immunity.`,
        formulaHtml: instFreqFormulaHtml,
        cards: [
          {
            title: 'Narrowband FM (β < 1)',
            text: `With Δf = ${(betaNb * fm).toFixed(2)} Hz, phase swing stays small so the spectrum resembles AM with inverted lower sideband phase.`,
            dotColor: '#0284C7',
          },
          {
            title: 'Wideband FM (β ≥ 1)',
            text: `Larger deviation Δf = ${(betaWb * fm).toFixed(2)} Hz visibly compresses cycles on positive message peaks and spreads cycles on troughs.`,
            dotColor: '#0D9488',
          },
          {
            title: 'Shared Message m(t)',
            text: `Both modulators encode the same ${fm.toFixed(1)} Hz ${shapeLabel.toLowerCase()} waveform while keeping constant envelope ±A_c.`,
            dotColor: '#7C3AED',
          },
        ],
      };
    }

    if (activeTopic === 'demod') {
      const isDisc = demodType === 'discriminator';
      return {
        summary: isDisc
          ? `Slope discriminator differentiates constant-amplitude FM s(t) into an AM-like signal whose envelope is proportional to instantaneous frequency f_c + k_f m(t), then removes the DC carrier term.`
          : `Phase-Locked Loop (PLL) locks a local VCO onto incoming s(t); the smoothed loop control voltage v_c(t) tracks f_i(t) − f_c directly to recover m̂(t).`,
        formulaHtml: instFreqFormulaHtml,
        cards: [
          {
            title: 'Received s(t)',
            text: `Constant-amplitude FM input carries the message entirely in zero-crossing spacing with peak deviation Δf = ${deltaF.toFixed(1)} Hz.`,
            dotColor: '#7C3AED',
          },
          {
            title: isDisc ? 'FM → AM Conversion' : 'VCO Phase Tracking',
            text: isDisc
              ? 'Taking ds/dt multiplies amplitude by 2π f_i(t), turning frequency swings into a readable envelope.'
              : 'Phase error fed through the loop LPF steers the VCO frequency linearly with m(t).',
            dotColor: '#0284C7',
          },
          {
            title: 'Recovered m̂(t)',
            text: `Clean demodulated output overlays the original ${fm.toFixed(1)} Hz message trace with minimal phase lag.`,
            dotColor: '#0D9488',
          },
        ],
      };
    }

    return {
      summary: `Message m(t) modulates the instantaneous frequency f_i(t) = ${fc} Hz ± ${deltaF.toFixed(1)} Hz while keeping carrier amplitude constant at ±1.0 V; β = ${sim.beta.toFixed(2)} spreads spectral energy across B_FM = ${fmSpectrum.carsonBw.toFixed(1)} Hz.`,
      formulaHtml: signalFormulaHtml,
      cards: [
        {
          title: 'Constant Envelope ±A_c',
          text: 'Unlike AM, peaks of s(t) never shrink or overmodulate—information lives purely in instantaneous frequency density.',
          dotColor: '#0D9488',
        },
        {
          title: 'Deviation Index β',
          text: `Ratio β = Δf / f_m = ${sim.beta.toFixed(2)} controls how many significant Bessel sideband pairs appear around f_c.`,
          dotColor: '#7C3AED',
        },
        {
          title: "Carson's Rule Bandwidth",
          text: `98% of FM power fits inside B_FM = 2(Δf + f_m) = ${fmSpectrum.carsonBw.toFixed(1)} Hz (${fmSpectrum.fLow.toFixed(1)} to ${fmSpectrum.fHigh.toFixed(1)} Hz).`,
          dotColor: '#0284C7',
        },
      ],
    };
  }, [
    activeTopic,
    betaNb,
    betaWb,
    fm,
    shapeLabel,
    demodType,
    deltaF,
    fc,
    sim.beta,
    fmSpectrum,
    instFreqFormulaHtml,
    signalFormulaHtml,
  ]);

  const renderGraphs = () => {
    if (activeTopic === 'nb-wb') {
      return (
        <SimGraphsColumn>
          <SimGraphsPair>
            <FmChart
              title={`Narrowband FM (β = ${betaNb.toFixed(2)} < 1)`}
              timeArray={nbSim.timeArray}
              series={[{ name: 'NBFM', data: nbSim.modulatedArray, color: '#0284C7', strokeWidth: 2.6 }]}
              referenceLines={[
                { value: 1.0, label: '+A_c', color: '#64748B' },
                { value: -1.0, label: '−A_c', color: '#64748B' },
              ]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              yLabel="NBFM (V)"
              height={240}
              minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
              playheadNorm={playheadNorm}
              headerMeta={
                <span className="font-mono text-[12px] font-medium text-[#0284C7] tabular-nums">
                  Δf = {(betaNb * fm).toFixed(2)} Hz
                </span>
              }
            />
            <FmChart
              title={`Wideband FM (β = ${betaWb.toFixed(1)} ≥ 1)`}
              timeArray={wbSim.timeArray}
              series={[{ name: 'WBFM', data: wbSim.modulatedArray, color: '#0D9488', strokeWidth: 2.6 }]}
              referenceLines={[
                { value: 1.0, label: '+A_c', color: '#64748B' },
                { value: -1.0, label: '−A_c', color: '#64748B' },
              ]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              yLabel="WBFM (V)"
              height={240}
              minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
              playheadNorm={playheadNorm}
              headerMeta={
                <span className="font-mono text-[12px] font-medium text-[#0D9488] tabular-nums">
                  Δf = {(betaWb * fm).toFixed(2)} Hz
                </span>
              }
            />
          </SimGraphsPair>

          <FmChart
            title={`Message Signal m(t) · ${shapeLabel}`}
            timeArray={nbSim.timeArray}
            series={[{ name: 'm(t)', data: nbSim.messageArray, color: '#7C3AED', strokeWidth: 2.8 }]}
            yLabel="m(t) (V)"
            wide
            height={235}
            minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
            playheadNorm={playheadNorm}
            legend={[{ label: `m(t) @ ${fm.toFixed(1)} Hz`, color: '#7C3AED' }]}
          />
        </SimGraphsColumn>
      );
    }

    if (activeTopic === 'demod') {
      const isDisc = demodType === 'discriminator';
      return (
        <SimGraphsColumn>
          <SimGraphsPair>
            <FmChart
              title="Received FM Signal s(t)"
              timeArray={demodSim.timeArray}
              series={[{ name: 's(t)', data: demodSim.modulatedArray, color: '#7C3AED', strokeWidth: 2.6 }]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              yLabel="s(t) (V)"
              height={240}
              minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
              playheadNorm={playheadNorm}
              legend={[{ label: `s(t) · Δf=${deltaF.toFixed(1)} Hz`, color: '#7C3AED' }]}
            />
            <FmChart
              title={isDisc ? 'Differentiator & Envelope' : 'PLL Control Voltage'}
              timeArray={demodSim.timeArray}
              series={
                isDisc
                  ? [
                      { name: 'ds/dt', data: demodSim.differentiatedArray, color: '#0284C7', strokeWidth: 2.0 },
                      { name: 'Envelope', data: demodSim.envelopeArray, color: '#0D9488', strokeWidth: 2.8 },
                    ]
                  : [{ name: 'v_c(t)', data: demodSim.pllControlArray, color: '#0D9488', strokeWidth: 2.8 }]
              }
              yLabel={isDisc ? 'Slope' : 'Ctrl (V)'}
              height={240}
              minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
              playheadNorm={playheadNorm}
              playheadSeriesIndex={isDisc ? 1 : 0}
              legend={
                isDisc
                  ? [
                      { label: 'ds/dt', color: '#0284C7' },
                      { label: 'Envelope', color: '#0D9488' },
                    ]
                  : [{ label: 'v_c(t)', color: '#0D9488' }]
              }
            />
          </SimGraphsPair>

          <FmChart
            title="Recovered Output m̂(t) vs Original m(t)"
            timeArray={demodSim.timeArray}
            series={[
              {
                name: 'Original m(t)',
                data: demodSim.messageArray,
                color: '#7C3AED',
                strokeWidth: 2.2,
                strokeDasharray: '6 4',
                opacity: 0.85,
              },
              {
                name: 'Recovered m̂(t)',
                data: isDisc ? demodSim.recoveredArray : demodSim.pllControlArray,
                color: '#0D9488',
                strokeWidth: 2.8,
              },
            ]}
            yLabel="Amplitude (V)"
            wide
            height={235}
            minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
            playheadNorm={playheadNorm}
            playheadSeriesIndex={1}
            legend={[
              { label: 'Original m(t)', color: '#7C3AED', dashed: true },
              { label: isDisc ? 'Discriminator m̂(t)' : 'PLL m̂(t)', color: '#0D9488' },
            ]}
          />
        </SimGraphsColumn>
      );
    }

    // Default FM Basics: 2x2 Grid
    return (
      <SimGraphsColumn>
        <SimGraphsPair>
          <FmChart
            title="Message m(t)"
            timeArray={sim.timeArray}
            series={[{ name: 'm(t)', data: sim.messageArray, color: '#7C3AED', strokeWidth: 2.8 }]}
            yLabel="m(t) (V)"
            legend={[{ label: `${fm.toFixed(1)} Hz`, color: '#7C3AED' }]}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            playheadNorm={playheadNorm}
          />

          <FmChart
            title="Carrier c(t)"
            timeArray={sim.timeArray}
            series={[{ name: 'c(t)', data: sim.carrierArray, color: '#0284C7', strokeWidth: 2.4 }]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#64748B' },
              { value: -1.0, label: '−A_c', color: '#64748B' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            yLabel="c(t) (V)"
            legend={[{ label: `${fc.toFixed(0)} Hz`, color: '#0284C7' }]}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            playheadNorm={playheadNorm}
          />

          <FmChart
            title="FM Signal s(t)"
            timeArray={sim.timeArray}
            series={[{ name: 's(t)', data: sim.modulatedArray, color: '#0D9488', strokeWidth: 2.6 }]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#7C3AED' },
              { value: -1.0, label: '−A_c', color: '#7C3AED' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            yLabel="s(t) (V)"
            legend={[
              { label: 's(t)', color: '#0D9488' },
              { label: '±A_c', color: '#7C3AED', dashed: true },
            ]}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            playheadNorm={playheadNorm}
          />

          <FmSpectrumChart
            title="FM Spectrum & Carson's Rule"
            lines={fmSpectrum.lines}
            fc={fc}
            fm={fm}
            deltaF={deltaF}
            carsonBw={fmSpectrum.carsonBw}
            fLow={fmSpectrum.fLow}
            fHigh={fmSpectrum.fHigh}
            width={480}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
          />
        </SimGraphsPair>
      </SimGraphsColumn>
    );
  };

  const simulationContent = (
    <div className="w-full flex flex-col gap-4">
      <SimMainRow>
        {renderGraphs()}

        <SimAsidePanel ariaLabel="FM Parameters">
          <AsideSection title="Parameters">
            <div className="space-y-1.5">
              <span className="font-sans text-[12.5px] font-medium text-[#475569] block">
                Message Waveform
              </span>
              <ParamChoiceGrid
                options={FM_INPUT_SHAPES}
                value={shape}
                cols={3}
                ariaLabel="Message waveform shape"
                onChange={(val) => {
                  setSelectedPreset('custom');
                  setShape(val);
                }}
              />
            </div>

            {activeTopic === 'demod' && (
              <div className="space-y-1.5">
                <span className="font-sans text-[12.5px] font-medium text-[#475569] block">
                  Demodulator Type
                </span>
                <ParamChoiceGrid
                  options={DEMOD_OPTIONS}
                  value={demodType}
                  cols={2}
                  ariaLabel="Demodulator architecture"
                  onChange={setDemodType}
                />
              </div>
            )}

            {activeTopic === 'nb-wb' ? (
              <>
                <ParamSlider
                  id="fm-beta-nb"
                  label="NBFM Index"
                  symbol="β_NB"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  value={betaNb}
                  displayValue={betaNb.toFixed(2)}
                  onChange={setBetaNb}
                />
                <ParamSlider
                  id="fm-beta-wb"
                  label="WBFM Index"
                  symbol="β_WB"
                  min={1.5}
                  max={8.0}
                  step={0.5}
                  value={betaWb}
                  displayValue={betaWb.toFixed(1)}
                  onChange={setBetaWb}
                />
              </>
            ) : (
              <>
                <ParamSlider
                  id="fm-delta-f"
                  label="Freq Dev"
                  symbol="Δf"
                  min={FM_LIMITS.deltaF.min}
                  max={FM_LIMITS.deltaF.max}
                  step={FM_LIMITS.deltaF.step}
                  value={Math.min(FM_LIMITS.deltaF.max, deltaF)}
                  displayValue={`${deltaF.toFixed(1)} Hz`}
                  onChange={(val) => {
                    setSelectedPreset('custom');
                    setKf(val / Math.max(0.1, Am));
                  }}
                />
                <ParamSlider
                  id="fm-msg-freq"
                  label="Message Freq"
                  symbol="f_m"
                  min={FM_LIMITS.fm.min}
                  max={FM_LIMITS.fm.max}
                  step={FM_LIMITS.fm.step}
                  value={fm}
                  displayValue={`${fm.toFixed(1)} Hz`}
                  onChange={(val) => {
                    setSelectedPreset('custom');
                    setFm(val);
                  }}
                />
              </>
            )}

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection
            isOpen={moreOpen}
            onToggle={() => setMoreOpen((o) => !o)}
            label="More parameters & notes"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="fm-preset-select"
                className="font-sans text-[12.5px] font-medium text-[#475569] block"
              >
                Preset Configuration
              </label>
              <select
                id="fm-preset-select"
                value={selectedPreset}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5 font-sans text-[12.5px] font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED] cursor-pointer"
              >
                {FM_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {activeTopic === 'nb-wb' && (
              <ParamSlider
                id="fm-nbwb-fm"
                label="Message Freq"
                symbol="f_m"
                min={FM_LIMITS.fm.min}
                max={FM_LIMITS.fm.max}
                step={FM_LIMITS.fm.step}
                value={fm}
                displayValue={`${fm.toFixed(1)} Hz`}
                onChange={(val) => {
                  setSelectedPreset('custom');
                  setFm(val);
                }}
              />
            )}

            <ParamSlider
              id="fm-carrier-freq"
              label="Carrier Freq"
              symbol="f_c"
              min={FM_LIMITS.fc.min}
              max={FM_LIMITS.fc.max}
              step={FM_LIMITS.fc.step}
              value={fc}
              displayValue={`${fc.toFixed(0)} Hz`}
              onChange={(val) => {
                setSelectedPreset('custom');
                setFc(val);
              }}
            />

            <ParamSlider
              id="fm-msg-amp"
              label="Message Amp"
              symbol="A_m"
              min={FM_LIMITS.Am.min}
              max={FM_LIMITS.Am.max}
              step={FM_LIMITS.Am.step}
              value={Am}
              displayValue={`${Am.toFixed(1)} V`}
              onChange={(val) => {
                setSelectedPreset('custom');
                setAm(val);
              }}
            />

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9]">
              <MetricTile
                label="Max Freq f_max"
                value={`${(activeTopic === 'nb-wb' ? wbSim.fMax : sim.fMax).toFixed(1)} Hz`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="Min Freq f_min"
                value={`${(activeTopic === 'nb-wb' ? wbSim.fMin : sim.fMin).toFixed(1)} Hz`}
                valueColor="#0284C7"
              />
              <MetricTile
                label="Mod Index β"
                value={
                  activeTopic === 'nb-wb'
                    ? `${betaNb.toFixed(1)} / ${betaWb.toFixed(1)}`
                    : sim.beta.toFixed(2)
                }
                valueColor="#0D9488"
              />
              <MetricTile
                label="Carson BW"
                value={`${fmSpectrum.carsonBw.toFixed(1)} Hz`}
                valueColor="#7C3AED"
              />
            </div>

            {activeTopic === 'demod' && (
              <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
                <span className="font-sans text-[12.5px] font-medium text-[#475569] block">
                  Signal Chain (Click Stage)
                </span>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1.5">
                  {demodType === 'discriminator' ? (
                    <DiscriminatorBlockDiagram activeStep={demodStep} onSelectStep={setDemodStep} />
                  ) : (
                    <PllBlockDiagram activeStep={demodStep} onSelectStep={setDemodStep} />
                  )}
                </div>
                <p className="font-sans text-[12px] text-[#475569] leading-[1.45]">
                  <strong className="text-[#0F172A]">Stage:</strong> {DEMOD_STEP_NOTES[demodType][demodStep]}
                </p>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
              <div className="flex items-center justify-between">
                <span className="font-sans text-[12.5px] font-medium text-[#475569]">Key Equations</span>
                <button
                  type="button"
                  onClick={() => setIsTheoryOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] hover:bg-[#EDE9FE] font-sans text-[12px] font-semibold cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Full Theory</span>
                </button>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2 text-[12px] overflow-x-auto space-y-1.5">
                <div dangerouslySetInnerHTML={{ __html: instFreqFormulaHtml }} />
                <div dangerouslySetInnerHTML={{ __html: signalFormulaHtml }} />
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#F1F5F9]">
              <div className="flex items-center gap-1.5 text-[12.5px] font-sans font-medium text-[#475569]">
                <HelpCircle className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>What Happens If…?</span>
              </div>
              <div className="space-y-1.5">
                {WHAT_HAPPENS_ITEMS.map((item) => {
                  const isOpen = openWhatIfId === item.id;
                  return (
                    <div key={item.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenWhatIfId(isOpen ? null : item.id)}
                        aria-expanded={isOpen}
                        className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left font-sans text-[12px] font-medium text-[#0F172A] cursor-pointer"
                      >
                        <span>{item.question}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 shrink-0 text-[#7C3AED] transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="px-2.5 pb-2.5 font-sans text-[11.5px] text-[#475569] leading-[1.45] border-t border-[#E2E8F0] pt-1.5">
                          {item.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={explanationData.summary}
        formulaHtml={explanationData.formulaHtml}
        cards={explanationData.cards}
      />

      <FmTheoryModal isOpen={isTheoryOpen} onClose={() => setIsTheoryOpen(false)} mode="FM" />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 3 · Section 3.1"
      title="Frequency Modulation (FM)"
      description="Explore Frequency Modulation visually: FM Basics, NBFM vs WBFM, and FM Demodulation with synchronized waveforms and Carson's rule spectrum."
      topicInlineMeta={topicInlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      subTabs={FM_TOPICS}
      activeSubTab={activeTopic}
      onSubTabChange={setActiveTopic}
      extraSimTabs={[
        {
          id: 'theory',
          label: 'Theory',
          Icon: BookOpen,
          isActive: isTheoryOpen,
          onSelect: () => setIsTheoryOpen(true),
        },
      ]}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.1" />}
    />
  );
}
