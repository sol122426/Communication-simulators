import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import katex from 'katex';
import { Play, Pause, RotateCcw, BookOpen, Radio, Compass } from 'lucide-react';
import { FM_LIMITS, generateAngleModulationSignals } from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';
import ExplanationSection from '../../components/platform/ExplanationSection.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

const WAVE_SHAPES = [
  { id: 'sine', label: 'Sinusoidal m(t)' },
  { id: 'triangle', label: 'Triangle Wave m(t)' },
  { id: 'pulse', label: 'Smooth Pulse m(t)' },
];

const MODES = [
  { id: 'FM', label: 'FM: f_i(t) ∝ m(t)', shortLabel: 'FM', Icon: Radio },
  { id: 'PM', label: 'PM: f_i(t) ∝ dm/dt', shortLabel: 'PM', Icon: Compass },
];

/**
 * Topic 3.2 — Instantaneous Frequency
 */
export default function InstantaneousFreqView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [mode, setMode] = useState('FM');
  const [shape, setShape] = useState('sine');
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);

  const [fc, setFc] = useState(18);
  const [fm, setFm] = useState(1.5);
  const [Am, setAm] = useState(1.0);
  const [kf, setKf] = useState(6.0);
  const [deltaPhi, setDeltaPhi] = useState(3.0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [timeOffset, setTimeOffset] = useState(0);
  const lastRef = useRef(null);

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
    setKf(6.0);
    setDeltaPhi(3.0);
    setShape('sine');
    setTimeOffset(0);
  }, []);

  const deltaF = Math.min(12, Math.max(0.5, kf * Am));

  const sim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode,
        fc,
        fm,
        Am,
        Ac: 1.0,
        deltaF,
        deltaPhi,
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 680,
      }),
    [mode, fc, fm, Am, deltaF, deltaPhi, shape, timeOffset]
  );

  const freqYRange = useMemo(() => {
    const minVal = Math.max(0, Math.floor((sim.fMin - 3) / 2) * 2);
    const maxVal = Math.ceil((sim.fMax + 3) / 2) * 2;
    const span = maxVal - minVal;
    const step = span > 20 ? 5 : span > 12 ? 4 : 2;
    return { min: minVal, max: maxVal, step };
  }, [sim.fMin, sim.fMax]);

  const formulaHtml = useMemo(
    () =>
      katex.renderToString(
        mode === 'FM'
          ? 'f_i(t) = \\frac{1}{2\\pi}\\frac{d\\theta_i(t)}{dt} = f_c + k_f\\,m(t)'
          : 'f_i(t) = \\frac{1}{2\\pi}\\frac{d\\theta_i(t)}{dt} = f_c + \\frac{k_p}{2\\pi}\\frac{dm(t)}{dt}',
        { throwOnError: false, displayMode: false }
      ),
    [mode]
  );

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
      <div className="flex flex-col lg:flex-row items-start gap-5">
        <div className="flex-1 min-w-0 w-full space-y-3.5">
          <FmChart
            title="1. Message Signal m(t)"
            subtitle={`Positive peaks increase f_i(t) · Negative troughs decrease f_i(t)`}
            timeArray={sim.timeArray}
            series={[{ name: 'm(t)', data: sim.messageArray, color: '#0369A1', strokeWidth: 2.1 }]}
            dotColor="#0369A1"
            yLabel="Message (V)"
            legend={[{ label: 'm(t)', color: '#0369A1' }]}
            height={155}
          />

          <FmChart
            title="2. Instantaneous Frequency f_i(t) (Hz)"
            subtitle={
              mode === 'FM'
                ? `f_i(t) = f_c + k_f·m(t) swings between ${sim.fMin.toFixed(1)} Hz and ${sim.fMax.toFixed(1)} Hz`
                : `In PM, f_i(t) follows the slope dm(t)/dt`
            }
            timeArray={sim.timeArray}
            series={[{ name: 'fi(t)', data: sim.instFreqArray, color: '#C2410C', strokeWidth: 2.2 }]}
            referenceLines={[{ value: fc, label: `f_c = ${fc} Hz`, color: '#64748B' }]}
            fixedYRange={freqYRange}
            dotColor="#C2410C"
            yLabel="Freq (Hz)"
            legend={[
              { label: 'f_i(t)', color: '#C2410C' },
              { label: 'f_c', color: '#64748B', dashed: true },
            ]}
            height={165}
          />

          <FmChart
            title="3. Modulated Carrier s(t)"
            subtitle="Tightest cycles occur where f_i(t) is maximum"
            timeArray={sim.timeArray}
            series={[{ name: 's(t)', data: sim.modulatedArray, color: '#047857', strokeWidth: 1.7 }]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#C2410C' },
              { value: -1.0, label: '−A_c', color: '#C2410C' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            dotColor="#047857"
            yLabel="s(t) (V)"
            legend={[{ label: 's(t)', color: '#047857' }]}
            height={165}
          />
        </div>

        <ParameterPanel
          title="Frequency Controls"
          isCollapsed={isPanelCollapsed}
          onToggleCollapse={setIsPanelCollapsed}
          onReset={handleReset}
          headerActions={headerButtons}
        >
          <div className="space-y-1.5">
            <label htmlFor="inst-shape" className="font-sans text-[14px] font-medium text-[#475569] block">
              Message Waveform
            </label>
            <select
              id="inst-shape"
              value={shape}
              onChange={(e) => setShape(e.target.value)}
              className="w-full px-3 py-2 rounded-2xl bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer focus:outline-none"
            >
              {WAVE_SHAPES.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#CBD5E1]">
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

            {mode === 'FM' ? (
              <div className="space-y-1">
                <div className="flex justify-between text-[14px]">
                  <span className="font-sans font-medium text-[#475569]">Sensitivity (k_f)</span>
                  <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{kf.toFixed(1)} Hz/V</span>
                </div>
                <input
                  type="range"
                  min={FM_LIMITS.kf.min}
                  max={FM_LIMITS.kf.max}
                  step={0.5}
                  value={kf}
                  onChange={(e) => setKf(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex justify-between text-[14px]">
                  <span className="font-sans font-medium text-[#475569]">Phase Deviation (Δθ)</span>
                  <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{deltaPhi.toFixed(1)} rad</span>
                </div>
                <input
                  type="range"
                  min={FM_LIMITS.deltaPhi.min}
                  max={FM_LIMITS.deltaPhi.max}
                  step={0.5}
                  value={deltaPhi}
                  onChange={(e) => setDeltaPhi(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            )}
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

          <div className="pt-2 border-t border-[#CBD5E1] glass-row rounded-2xl p-3 space-y-1 text-[14px] font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="font-sans text-[#475569]">f_max</span>
              <span className="text-[#047857] font-medium">{sim.fMax.toFixed(1)} Hz</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#475569]">f_min</span>
              <span className="text-[#7C3AED] font-medium">{sim.fMin.toFixed(1)} Hz</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#475569]">Δf</span>
              <span className="text-[#7C3AED] font-medium">{sim.effectiveDeltaF.toFixed(2)} Hz</span>
            </div>
          </div>
        </ParameterPanel>
      </div>

      <ExplanationSection
        formulaTitle="Instantaneous Frequency Relation"
        formulaContent={<div dangerouslySetInnerHTML={{ __html: formulaHtml }} />}
        metricsText={`f_c = ${fc} Hz · f_max = ${sim.fMax.toFixed(1)} Hz · f_min = ${sim.fMin.toFixed(1)} Hz`}
        summaryTitle="How m(t) Maps to Frequency"
        summaryText={
          mode === 'FM'
            ? 'In FM, instantaneous frequency is a direct linear copy of m(t) shifted up by f_c. Try the Smooth Pulse waveform to watch frequency jump smoothly between two levels!'
            : 'In PM, instantaneous frequency depends on the derivative dm(t)/dt. Notice how a triangle wave produces square-wave frequency steps!'
        }
      />

      <FmTheoryModal isOpen={isTheoryOpen} onClose={() => setIsTheoryOpen(false)} mode={mode} />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 3 · Section 3.2"
      title="Instantaneous Frequency"
      description="Visualize the exact point-by-point relationship between the message signal m(t) and the instantaneous carrier frequency fi(t)."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      subTabs={MODES}
      activeSubTab={mode}
      onSubTabChange={setMode}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.2" />}
    />
  );
}
