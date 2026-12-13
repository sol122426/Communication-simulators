import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  BookOpen,
  Radio,
  Compass,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import { FM_LIMITS, generateAngleModulationSignals } from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

const ANGLE_MODES = [
  { id: 'FM', label: 'Frequency Modulation (FM)', shortLabel: 'FM', Icon: Radio },
  { id: 'PM', label: 'Phase Modulation (PM)', shortLabel: 'PM', Icon: Compass },
];

const WHAT_HAPPENS_ITEMS = [
  {
    id: 'am',
    question: 'What happens when message amplitude (A_m) increases?',
    answer:
      'Because Δf = k_f · A_m, raising A_m directly increases the frequency deviation Δf and modulation index β. The FM wave swings farther above and below f_c, compressing more tightly at peaks and stretching wider at troughs, while its amplitude remains constant at A_c.',
  },
  {
    id: 'fm',
    question: 'What happens when message frequency (f_m) increases?',
    answer:
      'The carrier alternates between high and low frequencies more rapidly (faster modulation cycles). Peak deviation Δf = k_f · A_m does not change, so the modulation index β = Δf / f_m decreases.',
  },
  {
    id: 'df',
    question: 'What happens when frequency deviation (Δf) increases?',
    answer:
      'The instantaneous frequency travels farther from the resting carrier f_c: f_max = f_c + Δf increases and f_min = f_c − Δf decreases. Both β = Δf / f_m and the occupied bandwidth grow.',
  },
  {
    id: 'const-amp',
    question: 'Why does the amplitude of FM remain constant?',
    answer:
      'In s(t) = A_c cos[2πf_c t + 2πk_f ∫m(τ)dτ], the message m(t) only modifies the angle inside the cosine function—never the outer multiplier A_c. Because cos(θ) always stays between −1 and +1, the FM envelope stays fixed at ±A_c.',
  },
];

export default function FmBasicsView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [angleMode, setAngleMode] = useState('FM'); // 'FM' | 'PM'
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);
  const [openWhatIfId, setOpenWhatIfId] = useState('am');

  // Essential simulation parameters
  const [fc, setFc] = useState(FM_LIMITS.fc.default);
  const [fm, setFm] = useState(FM_LIMITS.fm.default);
  const [Am, setAm] = useState(FM_LIMITS.Am.default);
  const [kf, setKf] = useState(FM_LIMITS.deltaF.default / FM_LIMITS.Am.default);
  const [deltaPhi, setDeltaPhi] = useState(FM_LIMITS.deltaPhi.default);

  // Derived frequency deviation Δf = kf * Am (clamped for clean carrier display)
  const deltaF = Math.min(12.0, Math.max(0.5, Number((kf * Am).toFixed(2))));

  const [isPlaying, setIsPlaying] = useState(true);
  const [timeOffset, setTimeOffset] = useState(0);
  const lastTimestampRef = useRef(null);

  useEffect(() => {
    if (!isPlaying) {
      lastTimestampRef.current = null;
      return undefined;
    }
    let rafId;
    const animate = (timestamp) => {
      if (lastTimestampRef.current !== null) {
        const dt = (timestamp - lastTimestampRef.current) / 1000;
        setTimeOffset((prev) => prev + dt * 0.22);
      }
      lastTimestampRef.current = timestamp;
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const handleReset = useCallback(() => {
    setFc(FM_LIMITS.fc.default);
    setFm(FM_LIMITS.fm.default);
    setAm(FM_LIMITS.Am.default);
    setKf(FM_LIMITS.deltaF.default / FM_LIMITS.Am.default);
    setDeltaPhi(FM_LIMITS.deltaPhi.default);
    setTimeOffset(0);
  }, []);

  const handleDeltaFChange = (newDeltaF) => {
    setKf(newDeltaF / Math.max(0.1, Am));
  };

  const sim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: angleMode,
        fc,
        fm,
        Am,
        Ac: 1.0,
        deltaF,
        deltaPhi,
        shape: 'sine',
        timeOffset,
        duration: 1.0,
        numSamples: 680,
      }),
    [angleMode, fc, fm, Am, deltaF, deltaPhi, timeOffset]
  );

  // Current instantaneous state at the start of the visible window (t = timeOffset)
  const mNow = sim.messageArray[0] ?? 0;
  const fiNow = sim.instFreqArray[0] ?? fc;
  const regimeText =
    Math.abs(mNow) < 0.08
      ? 'm(t) ≈ 0 → f_i(t) ≈ f_c (carrier frequency)'
      : mNow > 0
      ? 'm(t) > 0 → f_i(t) > f_c (higher frequency, tighter cycles)'
      : 'm(t) < 0 → f_i(t) < f_c (lower frequency, wider cycles)';

  const headerActionButtons = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setIsPlaying((p) => !p)}
        className="px-2.5 py-1 rounded-xl bg-[#8DC63F] hover:bg-[#9FD44E] text-[#1D2B05] font-sans text-[14px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
        title={isPlaying ? 'Pause animation' : 'Play animation'}
      >
        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        <span>{isPlaying ? 'Pause' : 'Play'}</span>
      </button>
      <button
        type="button"
        onClick={() => setIsTheoryOpen(true)}
        className="px-2.5 py-1 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
        title="Open FM Theory & Equations"
      >
        <BookOpen className="w-3 h-3 text-[#7C3AED]" />
        <span>Theory</span>
      </button>
    </div>
  );

  const simulationContent = (
    <div className="w-full flex-1 flex flex-col gap-4">
      {/* Main Two-Zone Workspace: 3 Synchronized Graphs + Controls */}
      <div className="flex flex-col lg:flex-row items-start gap-5">
        {/* Left: Three Synchronized Animated Graphs */}
        <div className="flex-1 min-w-0 w-full space-y-3.5">
          <FmChart
            title="1. Message Signal m(t)"
            subtitle={`f_m = ${fm.toFixed(1)} Hz · A_m = ${Am.toFixed(1)} V`}
            timeArray={sim.timeArray}
            series={[
              {
                name: 'm(t)',
                data: sim.messageArray,
                color: '#0369A1',
                strokeWidth: 2.1,
              },
            ]}
            dotColor="#0369A1"
            yLabel="Message (V)"
            legend={[{ label: 'm(t)', color: '#0369A1' }]}
            height={160}
          />

          <FmChart
            title="2. Carrier Signal c(t)"
            subtitle={`Unmodulated carrier at f_c = ${fc.toFixed(0)} Hz`}
            timeArray={sim.timeArray}
            series={[
              {
                name: 'c(t)',
                data: sim.carrierArray,
                color: '#C2410C',
                strokeWidth: 1.5,
              },
            ]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#64748B' },
              { value: -1.0, label: '−A_c', color: '#64748B' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            dotColor="#C2410C"
            yLabel="Carrier (V)"
            legend={[{ label: 'c(t)', color: '#C2410C' }]}
            height={155}
          />

          <FmChart
            title={angleMode === 'FM' ? '3. Frequency-Modulated Signal s(t)' : '3. Phase-Modulated Signal s(t)'}
            subtitle="Frequency changes with message while amplitude stays fixed at ±A_c"
            timeArray={sim.timeArray}
            series={[
              {
                name: 's(t)',
                data: sim.modulatedArray,
                color: '#047857',
                strokeWidth: 1.7,
              },
            ]}
            referenceLines={[
              { value: 1.0, label: 'Constant +A_c', color: '#C2410C' },
              { value: -1.0, label: 'Constant −A_c', color: '#C2410C' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            dotColor="#047857"
            yLabel="Output s(t) (V)"
            legend={[
              { label: 's(t)', color: '#047857' },
              { label: '±A_c constant', color: '#C2410C', dashed: true },
            ]}
            height={175}
          />
        </div>

        {/* Right: Essential Controls + Live Numerical Values */}
        <ParameterPanel
          title={angleMode === 'FM' ? 'FM Controls' : 'PM Controls'}
          isCollapsed={isPanelCollapsed}
          onToggleCollapse={setIsPanelCollapsed}
          onReset={handleReset}
          headerActions={headerActionButtons}
        >
          {/* Essential Sliders */}
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="font-sans text-[#475569] font-medium">Carrier Frequency (f_c)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {fc.toFixed(0)} Hz
                </span>
              </div>
              <input
                type="range"
                min={FM_LIMITS.fc.min}
                max={FM_LIMITS.fc.max}
                step={FM_LIMITS.fc.step}
                value={fc}
                onChange={(e) => setFc(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Carrier frequency fc"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="font-sans text-[#475569] font-medium">Message Frequency (f_m)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {fm.toFixed(1)} Hz
                </span>
              </div>
              <input
                type="range"
                min={FM_LIMITS.fm.min}
                max={FM_LIMITS.fm.max}
                step={FM_LIMITS.fm.step}
                value={fm}
                onChange={(e) => setFm(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Message frequency fm"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="font-sans text-[#475569] font-medium">Message Amplitude (A_m)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {Am.toFixed(1)} V
                </span>
              </div>
              <input
                type="range"
                min={FM_LIMITS.Am.min}
                max={FM_LIMITS.Am.max}
                step={FM_LIMITS.Am.step}
                value={Am}
                onChange={(e) => setAm(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Message amplitude Am"
              />
            </div>

            {angleMode === 'FM' ? (
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[14px]">
                  <span className="font-sans text-[#475569] font-medium">Frequency Deviation (Δf)</span>
                  <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                    {deltaF.toFixed(1)} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={FM_LIMITS.deltaF.min}
                  max={FM_LIMITS.deltaF.max}
                  step={FM_LIMITS.deltaF.step}
                  value={Math.min(FM_LIMITS.deltaF.max, deltaF)}
                  onChange={(e) => handleDeltaFChange(parseFloat(e.target.value))}
                  className="w-full"
                  aria-label="Frequency deviation deltaF"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[14px]">
                  <span className="font-sans text-[#475569] font-medium">Phase Deviation (Δθ)</span>
                  <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                    {deltaPhi.toFixed(1)} rad
                  </span>
                </div>
                <input
                  type="range"
                  min={FM_LIMITS.deltaPhi.min}
                  max={FM_LIMITS.deltaPhi.max}
                  step={FM_LIMITS.deltaPhi.step}
                  value={deltaPhi}
                  onChange={(e) => setDeltaPhi(parseFloat(e.target.value))}
                  className="w-full"
                  aria-label="Phase deviation deltaPhi"
                />
              </div>
            )}
          </div>

          {/* Play / Pause / Reset Bar */}
          <div className="pt-2 border-t border-[#CBD5E1] grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              disabled={isPlaying}
              className="py-1.5 rounded-xl bg-[#8DC63F] disabled:opacity-50 text-[#1D2B05] font-sans text-[14px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:cursor-default"
            >
              <Play className="w-3 h-3" />
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(false)}
              disabled={!isPlaying}
              className="py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] disabled:opacity-50 border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:cursor-default"
            >
              <Pause className="w-3 h-3" />
              <span>Pause</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-sans text-[14px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {/* 6 Required Numerical Values */}
          <div className="pt-2 border-t border-[#CBD5E1] space-y-2">
            <div className="font-sans text-[14px] font-medium text-[#475569]">
              Live Numerical Values
            </div>
            <div className="grid grid-cols-2 gap-2 text-[14px] font-mono tabular-nums">
              <div className="glass-row rounded-xl px-2.5 py-2">
                <div className="font-sans text-[13px] text-[#475569]">Carrier Freq (f_c)</div>
                <div className="font-medium text-[#7C3AED] mt-0.5">{fc.toFixed(1)} Hz</div>
              </div>
              <div className="glass-row rounded-xl px-2.5 py-2">
                <div className="font-sans text-[13px] text-[#475569]">Message Freq (f_m)</div>
                <div className="font-medium text-[#7C3AED] mt-0.5">{fm.toFixed(1)} Hz</div>
              </div>
              <div className="glass-row rounded-xl px-2.5 py-2">
                <div className="font-sans text-[13px] text-[#475569]">Max Freq (f_max)</div>
                <div className="font-medium text-[#047857] mt-0.5">{sim.fMax.toFixed(1)} Hz</div>
              </div>
              <div className="glass-row rounded-xl px-2.5 py-2">
                <div className="font-sans text-[13px] text-[#475569]">Min Freq (f_min)</div>
                <div className="font-medium text-[#7C3AED] mt-0.5">{sim.fMin.toFixed(1)} Hz</div>
              </div>
              <div className="glass-row rounded-xl px-2.5 py-2">
                <div className="font-sans text-[13px] text-[#475569]">Deviation (Δf)</div>
                <div className="font-medium text-[#7C3AED] mt-0.5">{sim.effectiveDeltaF.toFixed(2)} Hz</div>
              </div>
              <div className="glass-row rounded-xl px-2.5 py-2">
                <div className="font-sans text-[13px] text-[#475569]">Mod Index (β)</div>
                <div className="font-medium text-[#7C3AED] mt-0.5">{sim.beta.toFixed(2)}</div>
              </div>
            </div>
          </div>
        </ParameterPanel>
      </div>

      {/* Simple "What Happens If" Section */}
      <section className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3 text-[#0F172A]">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#7C3AED] shrink-0" />
          <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            What Happens If…?
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {WHAT_HAPPENS_ITEMS.map((item) => {
            const isOpen = openWhatIfId === item.id;
            return (
              <div key={item.id} className="glass-row rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenWhatIfId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer hover:bg-[#F1F5F9] transition-colors"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#475569] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-4 pb-3.5 font-sans text-[14px] text-[#334155] leading-[1.5] border-t border-[#E2E8F0] pt-2.5">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <FmTheoryModal
        isOpen={isTheoryOpen}
        onClose={() => setIsTheoryOpen(false)}
        mode={angleMode}
      />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 3 · Section 3.1"
      title={angleMode === 'FM' ? 'FM Basics — Frequency Modulation' : 'Angle Modulation — Phase Modulation (PM)'}
      description="Observe how the message signal m(t) modulates the instantaneous frequency of the carrier while keeping the carrier amplitude constant."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      subTabs={ANGLE_MODES}
      activeSubTab={angleMode}
      onSubTabChange={setAngleMode}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.1" />}
    />
  );
}
