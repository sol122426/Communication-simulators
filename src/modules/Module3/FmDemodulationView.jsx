import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, BookOpen, Cpu, RefreshCw } from 'lucide-react';
import { FM_LIMITS, generateFmDemodSignals } from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

const DEMOD_TYPES = [
  { id: 'discriminator', label: 'Frequency Discriminator', shortLabel: 'Discriminator', Icon: Cpu },
  { id: 'pll', label: 'Phase-Locked Loop (PLL)', shortLabel: 'PLL', Icon: RefreshCw },
];

function DiscriminatorBlockDiagram({ activeStep, onSelectStep }) {
  const blocks = [
    { id: 'in', x: 16, w: 96, title: 'FM Input', sub: 's(t)' },
    { id: 'diff', x: 142, w: 118, title: 'Differentiator', sub: 'd/dt (FM → AM)' },
    { id: 'env', x: 290, w: 122, title: 'Envelope Detector', sub: 'Tracks |ds/dt|' },
    { id: 'lpf', x: 442, w: 110, title: 'DC Block / LPF', sub: 'Removes f_c' },
    { id: 'out', x: 582, w: 92, title: 'Output', sub: 'm̂(t) ≈ m(t)' },
  ];

  return (
    <svg viewBox="0 0 690 116" className="w-full h-auto select-none">
      {blocks.slice(0, -1).map((b, idx) => {
        const next = blocks[idx + 1];
        const x1 = b.x + b.w;
        const x2 = next.x;
        return (
          <g key={`arrow-${b.id}`}>
            <line x1={x1} y1={58} x2={x2 - 6} y2={58} stroke="#6B5145" strokeWidth={2} />
            <polygon points={`${x2 - 7},53 ${x2},58 ${x2 - 7},63`} fill="#6B5145" />
          </g>
        );
      })}
      {blocks.map((b) => {
        const isActive = activeStep === b.id;
        return (
          <g
            key={b.id}
            onClick={() => onSelectStep(b.id)}
            className="cursor-pointer"
          >
            <rect
              x={b.x}
              y={26}
              width={b.w}
              height={64}
              rx={14}
              fill={isActive ? '#FEF3C7' : '#FFFFFF'}
              stroke={isActive ? '#D97706' : '#CBD5E1'}
              strokeWidth={isActive ? 2.2 : 1.5}
            />
            <text
              x={b.x + b.w / 2}
              y={52}
              textAnchor="middle"
              className="text-[11px] font-sans font-bold fill-[#3B2923]"
            >
              {b.title}
            </text>
            <text
              x={b.x + b.w / 2}
              y={70}
              textAnchor="middle"
              className="text-[10px] font-mono fill-[#6B5145]"
            >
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
    { id: 'in', x: 24, y: 20, w: 96, h: 52, title: 'FM Input', sub: 's(t)' },
    { id: 'pd', x: 162, y: 20, w: 124, h: 52, title: 'Phase Detector', sub: 'Compares phase' },
    { id: 'lpf', x: 332, y: 20, w: 124, h: 52, title: 'Loop Filter (LPF)', sub: 'Smooths error' },
    { id: 'out', x: 506, y: 20, w: 150, h: 52, title: 'Demodulated Output', sub: 'v_c(t) ∝ m(t)' },
    { id: 'vco', x: 260, y: 98, w: 140, h: 48, title: 'VCO (Feedback)', sub: 'Matches f_i(t)' },
  ];

  return (
    <svg viewBox="0 0 680 164" className="w-full h-auto select-none">
      {/* Forward path arrows */}
      <line x1={120} y1={46} x2={156} y2={46} stroke="#6B5145" strokeWidth={2} />
      <polygon points="155,41 162,46 155,51" fill="#6B5145" />

      <line x1={286} y1={46} x2={326} y2={46} stroke="#6B5145" strokeWidth={2} />
      <polygon points="325,41 332,46 325,51" fill="#6B5145" />

      <line x1={456} y1={46} x2={500} y2={46} stroke="#6B5145" strokeWidth={2} />
      <polygon points="499,41 506,46 499,51" fill="#6B5145" />

      {/* Feedback path: from LPF output down to VCO and back up to Phase Detector */}
      <circle cx={480} cy={46} r={3.5} fill="#0369A1" />
      <polyline
        points="480,46 480,122 406,122"
        fill="none"
        stroke="#0369A1"
        strokeWidth={2}
      />
      <polygon points="407,117 400,122 407,127" fill="#0369A1" />

      <polyline
        points="260,122 224,122 224,78"
        fill="none"
        stroke="#0369A1"
        strokeWidth={2}
      />
      <polygon points="219,79 224,72 229,79" fill="#0369A1" />

      {blocks.map((b) => {
        const isActive = activeStep === b.id;
        return (
          <g key={b.id} onClick={() => onSelectStep(b.id)} className="cursor-pointer">
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={14}
              fill={isActive ? '#E0F2FE' : '#FFFFFF'}
              stroke={isActive ? '#0369A1' : '#CBD5E1'}
              strokeWidth={isActive ? 2.2 : 1.5}
            />
            <text
              x={b.x + b.w / 2}
              y={b.y + 22}
              textAnchor="middle"
              className="text-[11px] font-sans font-bold fill-[#3B2923]"
            >
              {b.title}
            </text>
            <text
              x={b.x + b.w / 2}
              y={b.y + 39}
              textAnchor="middle"
              className="text-[10px] font-mono fill-[#6B5145]"
            >
              {b.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const STEP_EXPLANATIONS = {
  discriminator: {
    in: 'The constant-amplitude FM wave s(t) arrives at the receiver with message information stored in its varying frequency.',
    diff: 'Taking the time derivative converts frequency variations into amplitude variations: d/dt[cos θ(t)] = −(2π f_i(t)) sin θ(t).',
    env: 'A standard diode-RC envelope detector traces the new amplitude envelope, which is proportional to f_c + k_f m(t).',
    lpf: 'A DC blocker removes the constant f_c offset, leaving only the desired message term k_f m(t).',
    out: 'The recovered baseband output m̂(t) accurately matches the original transmitted message signal m(t).',
  },
  pll: {
    in: 'The incoming FM wave s(t) enters the Phase-Locked Loop.',
    pd: 'The Phase Detector compares the incoming FM phase against the local VCO output and outputs a phase-error voltage.',
    lpf: 'The Loop Filter (LPF) removes high-frequency mixing components, leaving a smooth control voltage.',
    vco: 'The VCO shifts its own oscillation frequency to stay locked to the incoming f_i(t).',
    out: 'Because VCO frequency tracks f_c + k_f m(t), the VCO control voltage itself is directly proportional to the recovered message m(t).',
  },
};

/**
 * Topic 3.6 — FM Demodulation
 * Introduces Frequency Discriminator and PLL using simple interactive block diagrams.
 */
export default function FmDemodulationView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [demodType, setDemodType] = useState('discriminator');
  const [activeStep, setActiveStep] = useState('diff');
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);

  const [fc, setFc] = useState(18);
  const [fm, setFm] = useState(1.5);
  const [Am, setAm] = useState(1.0);
  const [deltaF, setDeltaF] = useState(6.0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [timeOffset, setTimeOffset] = useState(0);
  const lastRef = useRef(null);

  useEffect(() => {
    setActiveStep(demodType === 'discriminator' ? 'diff' : 'pd');
  }, [demodType]);

  useEffect(() => {
    if (!isPlaying) {
      lastRef.current = null;
      return undefined;
    }
    let rafId;
    const step = (ts) => {
      if (lastRef.current !== null) {
        setTimeOffset((prev) => prev + ((ts - lastRef.current) / 1000) * 0.2);
      }
      lastRef.current = ts;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const handleReset = useCallback(() => {
    setFc(18);
    setFm(1.5);
    setAm(1.0);
    setDeltaF(6.0);
    setTimeOffset(0);
  }, []);

  const sim = useMemo(
    () =>
      generateFmDemodSignals({
        fc,
        fm,
        Am,
        deltaF,
        timeOffset,
        duration: 1.0,
        numSamples: 640,
      }),
    [fc, fm, Am, deltaF, timeOffset]
  );

  const isDisc = demodType === 'discriminator';
  const stepNote = STEP_EXPLANATIONS[demodType][activeStep] || '';

  const headerButtons = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setIsPlaying((p) => !p)}
        className="px-2.5 py-1 rounded-xl bg-[#8DC63F] hover:bg-[#9FD44E] text-[#1D2B05] font-sans text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer"
      >
        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        <span>{isPlaying ? 'Pause' : 'Play'}</span>
      </button>
      <button
        type="button"
        onClick={() => setIsTheoryOpen(true)}
        className="px-2.5 py-1 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer"
      >
        <BookOpen className="w-3 h-3 text-[#7C3AED]" />
        <span>Theory</span>
      </button>
    </div>
  );

  const simulationContent = (
    <div className="w-full flex-1 flex flex-col gap-4">
      {/* Interactive Block Diagram Card */}
      <section className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3 text-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            {isDisc ? 'Frequency Discriminator Block Diagram' : 'Phase-Locked Loop (PLL) Block Diagram'}
          </h3>
          <span className="font-sans text-[14px] text-[#64748B]">
            Click any block to inspect how m(t) is recovered
          </span>
        </div>

        <div className="plot-stage-light p-2.5">
          {isDisc ? (
            <DiscriminatorBlockDiagram activeStep={activeStep} onSelectStep={setActiveStep} />
          ) : (
            <PllBlockDiagram activeStep={activeStep} onSelectStep={setActiveStep} />
          )}
        </div>
      </section>

      <div className="flex flex-col lg:flex-row items-start gap-5">
        <div className="flex-1 min-w-0 w-full space-y-3.5">
          <FmChart
            title="1. Received FM Signal s(t)"
            subtitle={`Constant amplitude ±A_c · Frequency varies by ±${deltaF.toFixed(1)} Hz`}
            timeArray={sim.timeArray}
            series={[{ name: 's(t)', data: sim.modulatedArray, color: '#0369A1', strokeWidth: 1.65 }]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            dotColor="#0369A1"
            yLabel="Input s(t)"
            height={145}
          />

          <FmChart
            title={
              isDisc
                ? '2. Differentiator Output (FM → AM Conversion) & Envelope'
                : '2. PLL Control Voltage (Tracks Instantaneous Frequency)'
            }
            subtitle={
              isDisc
                ? 'Higher input frequency creates larger output amplitude'
                : 'Loop filter output follows f_i(t) − f_c in real time'
            }
            timeArray={sim.timeArray}
            series={
              isDisc
                ? [
                    { name: 'ds/dt', data: sim.differentiatedArray, color: '#C2410C', strokeWidth: 1.35 },
                    { name: 'Envelope', data: sim.envelopeArray, color: '#047857', strokeWidth: 2.0 },
                  ]
                : [{ name: 'PLL Control', data: sim.pllControlArray, color: '#C2410C', strokeWidth: 2.0 }]
            }
            dotColor="#C2410C"
            yLabel={isDisc ? 'Slope (norm)' : 'VCO Ctrl (V)'}
            legend={
              isDisc
                ? [
                    { label: 'ds/dt', color: '#C2410C' },
                    { label: 'Envelope', color: '#047857' },
                  ]
                : [{ label: 'v_c(t)', color: '#C2410C' }]
            }
            height={155}
          />

          <FmChart
            title="3. Recovered Message m̂(t) vs Original m(t)"
            subtitle="DC-blocked output restores the original message waveform"
            timeArray={sim.timeArray}
            series={[
              { name: 'Original m(t)', data: sim.messageArray, color: '#0369A1', strokeWidth: 2.0, strokeDasharray: '5 3' },
              { name: 'Recovered m̂(t)', data: sim.recoveredArray, color: '#047857', strokeWidth: 2.0 },
            ]}
            dotColor="#047857"
            yLabel="Output (V)"
            legend={[
              { label: 'Original m(t)', color: '#0369A1', dashed: true },
              { label: 'Recovered m̂(t)', color: '#047857' },
            ]}
            height={155}
          />
        </div>

        <ParameterPanel
          title="Demodulator Controls"
          isCollapsed={isPanelCollapsed}
          onToggleCollapse={setIsPanelCollapsed}
          onReset={handleReset}
          headerActions={headerButtons}
        >
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">Carrier Freq (f_c)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{fc} Hz</span>
              </div>
              <input
                type="range"
                min={FM_LIMITS.fc.min}
                max={FM_LIMITS.fc.max}
                step={1}
                value={fc}
                onChange={(e) => setFc(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">Message Freq (f_m)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{fm.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={FM_LIMITS.fm.min}
                max={FM_LIMITS.fm.max}
                step={0.5}
                value={fm}
                onChange={(e) => setFm(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">Message Amp (A_m)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{Am.toFixed(1)} V</span>
              </div>
              <input
                type="range"
                min={FM_LIMITS.Am.min}
                max={FM_LIMITS.Am.max}
                step={0.1}
                value={Am}
                onChange={(e) => setAm(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">Freq Deviation (Δf)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{deltaF.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={10.0}
                step={0.5}
                value={deltaF}
                onChange={(e) => setDeltaF(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#CBD5E1] grid grid-cols-3 gap-1.5 text-center">
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              disabled={isPlaying}
              className="py-1.5 rounded-xl bg-[#8DC63F] disabled:opacity-50 text-[#1D2B05] font-sans text-[14px] font-medium cursor-pointer"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(false)}
              disabled={!isPlaying}
              className="py-1.5 rounded-xl bg-[#FFFFFF] disabled:opacity-50 border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium cursor-pointer"
            >
              Pause
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </ParameterPanel>
      </div>

      <FmTheoryModal isOpen={isTheoryOpen} onClose={() => setIsTheoryOpen(false)} mode="FM" />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 3 · Section 3.6"
      title="FM Demodulation"
      description="See how a Frequency Discriminator or Phase-Locked Loop (PLL) converts frequency changes back into the original message m(t)."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      subTabs={DEMOD_TYPES}
      activeSubTab={demodType}
      onSubTabChange={setDemodType}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.6" />}
    />
  );
}
