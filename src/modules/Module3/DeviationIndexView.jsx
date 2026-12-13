import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import katex from 'katex';
import { Play, Pause, RotateCcw, BookOpen } from 'lucide-react';
import { FM_LIMITS, generateAngleModulationSignals } from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

const NUMERICAL_EXAMPLES = [
  {
    id: 'ex1',
    label: 'Example 1: Narrowband Voice (β = 0.50)',
    params: { kf: 2.0, Am: 1.0, fm: 4.0, fc: 18 },
  },
  {
    id: 'ex2',
    label: 'Example 2: Standard FM (β = 4.00)',
    params: { kf: 6.0, Am: 1.0, fm: 1.5, fc: 18 },
  },
  {
    id: 'ex3',
    label: 'Example 3: Double Amplitude (A_m = 2.0 V)',
    params: { kf: 5.0, Am: 2.0, fm: 2.0, fc: 20 },
  },
  {
    id: 'ex4',
    label: 'Example 4: High Deviation (β = 10.0)',
    params: { kf: 5.0, Am: 2.0, fm: 1.0, fc: 20 },
  },
];

/**
 * Topic 3.3 — Frequency Deviation and Modulation Index
 * Teaches Δf = kf·Am and β = Δf / fm with interactive numerical examples.
 */
export default function DeviationIndexView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState('ex2');

  const [kf, setKf] = useState(6.0);
  const [Am, setAm] = useState(1.0);
  const [fm, setFm] = useState(1.5);
  const [fc, setFc] = useState(18);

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
    setKf(6.0);
    setAm(1.0);
    setFm(1.5);
    setFc(18);
    setSelectedPresetId('ex2');
    setTimeOffset(0);
  }, []);

  const handleSelectPreset = useCallback((id) => {
    const found = NUMERICAL_EXAMPLES.find((e) => e.id === id);
    if (!found) return;
    setSelectedPresetId(id);
    setKf(found.params.kf);
    setAm(found.params.Am);
    setFm(found.params.fm);
    setFc(found.params.fc);
  }, []);

  const deltaF = kf * Am;
  const beta = deltaF / fm;

  const sim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am,
        Ac: 1.0,
        deltaF: Math.min(fc - 2, deltaF),
        timeOffset,
        duration: 1.0,
        numSamples: 680,
      }),
    [fc, fm, Am, deltaF, timeOffset]
  );

  const deltaFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        `\\Delta f = k_f \\cdot A_m = ${kf.toFixed(1)}\\text{ Hz/V} \\times ${Am.toFixed(1)}\\text{ V} = ${deltaF.toFixed(2)}\\text{ Hz}`,
        { throwOnError: false, displayMode: false }
      ),
    [kf, Am, deltaF]
  );

  const betaFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        `\\beta = \\frac{\\Delta f}{f_m} = \\frac{${deltaF.toFixed(2)}\\text{ Hz}}{${fm.toFixed(1)}\\text{ Hz}} = ${beta.toFixed(2)}`,
        { throwOnError: false, displayMode: false }
      ),
    [deltaF, fm, beta]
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
      {/* Live Interactive Numerical Calculation Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="glass-row rounded-3xl p-4 space-y-2 text-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              1. Peak Frequency Deviation
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
              Δf = {deltaF.toFixed(2)} Hz
            </span>
          </div>
          <div className="rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] px-3.5 py-2.5 text-[14px] text-[#0F172A] overflow-x-auto">
            <div dangerouslySetInnerHTML={{ __html: deltaFormulaHtml }} />
          </div>
          <p className="font-sans text-[14px] leading-[1.5] text-[#475569]">
            Notice that Δf depends only on modulator sensitivity k_f and message amplitude A_m—not on f_m.
          </p>
        </div>

        <div className="glass-row rounded-3xl p-4 space-y-2 text-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              2. Modulation Index
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[14px] font-mono font-medium tabular-nums ${
                beta < 1 ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#8DC63F] text-[#1D2B05]'
              }`}
            >
              β = {beta.toFixed(2)} ({beta < 1 ? 'Narrowband' : 'Wideband'})
            </span>
          </div>
          <div className="rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] px-3.5 py-2.5 text-[14px] text-[#0F172A] overflow-x-auto">
            <div dangerouslySetInnerHTML={{ __html: betaFormulaHtml }} />
          </div>
          <p className="font-sans text-[14px] leading-[1.5] text-[#475569]">
            β measures the maximum phase swing (in radians) produced by the message signal.
          </p>
        </div>
      </section>

      <div className="flex flex-col lg:flex-row items-start gap-5">
        <div className="flex-1 min-w-0 w-full space-y-3.5">
          <FmChart
            title="Message Signal m(t)"
            subtitle={`A_m = ${Am.toFixed(1)} V · f_m = ${fm.toFixed(1)} Hz`}
            timeArray={sim.timeArray}
            series={[{ name: 'm(t)', data: sim.messageArray, color: '#0369A1', strokeWidth: 2.1 }]}
            dotColor="#0369A1"
            yLabel="Message (V)"
            legend={[{ label: 'm(t)', color: '#0369A1' }]}
            height={165}
          />

          <FmChart
            title="Frequency-Modulated Signal s(t)"
            subtitle={`f_max = ${sim.fMax.toFixed(1)} Hz · f_min = ${sim.fMin.toFixed(1)} Hz · β = ${beta.toFixed(2)}`}
            timeArray={sim.timeArray}
            series={[{ name: 's(t)', data: sim.modulatedArray, color: '#047857', strokeWidth: 1.75 }]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#C2410C' },
              { value: -1.0, label: '−A_c', color: '#C2410C' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            dotColor="#047857"
            yLabel="s(t) (V)"
            legend={[{ label: 's(t)', color: '#047857' }]}
            height={185}
          />
        </div>

        <ParameterPanel
          title="Deviation Controls"
          isCollapsed={isPanelCollapsed}
          onToggleCollapse={setIsPanelCollapsed}
          onReset={handleReset}
          headerActions={headerButtons}
          presets={NUMERICAL_EXAMPLES}
          selectedPresetId={selectedPresetId}
          onSelectPreset={handleSelectPreset}
        >
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">Sensitivity (k_f)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{kf.toFixed(1)} Hz/V</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={8.0}
                step={0.5}
                value={kf}
                onChange={(e) => {
                  setSelectedPresetId('');
                  setKf(parseFloat(e.target.value));
                }}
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
                onChange={(e) => {
                  setSelectedPresetId('');
                  setAm(parseFloat(e.target.value));
                }}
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
                onChange={(e) => {
                  setSelectedPresetId('');
                  setFm(parseFloat(e.target.value));
                }}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">Carrier Freq (f_c)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{fc} Hz</span>
              </div>
              <input
                type="range"
                min={14}
                max={30}
                step={1}
                value={fc}
                onChange={(e) => {
                  setSelectedPresetId('');
                  setFc(parseFloat(e.target.value));
                }}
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
      moduleLabel="Module 3 · Section 3.3"
      title="Frequency Deviation & Modulation Index"
      description="Calculate Δf = kf·Am and β = Δf / fm interactively and see how each parameter shapes the FM waveform."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.3" />}
    />
  );
}
