import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import katex from 'katex';
import { Play, Pause, RotateCcw, BookOpen } from 'lucide-react';
import { FM_LIMITS, computeFmSpectrum, generateAngleModulationSignals } from './fmMath.js';
import FmSpectrumChart from './FmSpectrumChart.jsx';
import FmChart from './FmChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';
import ExplanationSection from '../../components/platform/ExplanationSection.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

/**
 * Topic 3.5 — FM Spectrum and Bandwidth
 * Introduces carrier, sidebands, and Carson's rule: BT ≈ 2(Δf + fm).
 */
export default function FmSpectrumView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);

  const [fc, setFc] = useState(18);
  const [fm, setFm] = useState(1.5);
  const [deltaF, setDeltaF] = useState(6.0);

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
    setDeltaF(6.0);
    setTimeOffset(0);
  }, []);

  const spectrum = useMemo(() => computeFmSpectrum({ fc, fm, deltaF }), [fc, fm, deltaF]);

  const timeSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am: 1.0,
        Ac: 1.0,
        deltaF,
        timeOffset,
        duration: 1.0,
        numSamples: 600,
      }),
    [fc, fm, deltaF, timeOffset]
  );

  const carsonFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        `B_T \\approx 2(\\Delta f + f_m) = 2(${deltaF.toFixed(1)} + ${fm.toFixed(1)}) = ${spectrum.carsonBw.toFixed(1)}\\text{ Hz}`,
        { throwOnError: false, displayMode: false }
      ),
    [deltaF, fm, spectrum.carsonBw]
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
        <div className="flex-1 min-w-0 w-full space-y-4">
          <FmSpectrumChart
            title="FM Frequency Spectrum (Carrier, Sidebands & Carson's Rule)"
            lines={spectrum.lines}
            fc={fc}
            fm={fm}
            carsonBw={spectrum.carsonBw}
            fLow={spectrum.fLow}
            fHigh={spectrum.fHigh}
          />

          <FmChart
            title="Corresponding FM Time-Domain Waveform s(t)"
            subtitle={`Higher Δf spreads spectral sidebands across ${spectrum.carsonBw.toFixed(1)} Hz`}
            timeArray={timeSim.timeArray}
            series={[{ name: 's(t)', data: timeSim.modulatedArray, color: '#047857', strokeWidth: 1.7 }]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            dotColor="#047857"
            yLabel="s(t) (V)"
            height={155}
          />
        </div>

        <ParameterPanel
          title="Spectrum Controls"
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
                <span className="font-sans font-medium text-[#475569]">Frequency Deviation (Δf)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{deltaF.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={0.5}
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

          <div className="pt-2 border-t border-[#CBD5E1] glass-row rounded-2xl p-3 space-y-1.5 text-[14px] font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="font-sans text-[#475569]">Mod Index (β)</span>
              <span className="text-[#7C3AED] font-medium">{spectrum.beta.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#475569]">Sideband Spacing</span>
              <span className="text-[#7C3AED] font-medium">{fm.toFixed(1)} Hz</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#475569]">Carson Band</span>
              <span className="text-[#047857] font-medium">
                {spectrum.fLow.toFixed(1)}–{spectrum.fHigh.toFixed(1)} Hz
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-[#E2E8F0]">
              <span className="font-sans text-[#475569]">Bandwidth B_T</span>
              <span className="text-[#7C3AED] font-medium">{spectrum.carsonBw.toFixed(1)} Hz</span>
            </div>
          </div>
        </ParameterPanel>
      </div>

      <ExplanationSection
        formulaTitle="Carson's Bandwidth Rule"
        formulaContent={<div dangerouslySetInnerHTML={{ __html: carsonFormulaHtml }} />}
        metricsText={`Carrier = ${fc} Hz · Sidebands at f_c ± n·f_m · B_T ≈ 2(Δf + f_m) = ${spectrum.carsonBw.toFixed(1)} Hz`}
        summaryTitle="Understanding the FM Spectrum"
        summaryText="Unlike AM which has only two sidebands, FM produces a carrier at f_c plus multiple pairs of sidebands spaced by f_m. Carson's rule B_T ≈ 2(Δf + f_m) estimates the practical channel width containing ~98% of the signal power."
      />

      <FmTheoryModal isOpen={isTheoryOpen} onClose={() => setIsTheoryOpen(false)} mode="FM" />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 3 · Section 3.5"
      title="FM Spectrum & Bandwidth"
      description="Explore the carrier, sideband pairs spaced by fm, and Carson's rule BT ≈ 2(Δf + fm) visually."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.5" />}
    />
  );
}
