import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, BookOpen } from 'lucide-react';
import { generateAngleModulationSignals } from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ParameterPanel from '../../components/platform/ParameterPanel.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

/**
 * Topic 3.4 — Narrowband FM (NBFM) and Wideband FM (WBFM)
 * Compares NBFM and WBFM using two simple synchronized waveforms and a concise explanation.
 */
export default function NbfmWbfmView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);

  const [fc, setFc] = useState(18);
  const [fm, setFm] = useState(1.5);
  const [betaNb, setBetaNb] = useState(0.4);
  const [betaWb, setBetaWb] = useState(4.5);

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
    setBetaNb(0.4);
    setBetaWb(4.5);
    setTimeOffset(0);
  }, []);

  const deltaFNb = betaNb * fm;
  const deltaFWb = Math.min(fc - 2, betaWb * fm);

  const nbSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am: 1.0,
        Ac: 1.0,
        deltaF: deltaFNb,
        timeOffset,
        duration: 1.0,
        numSamples: 640,
      }),
    [fc, fm, deltaFNb, timeOffset]
  );

  const wbSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am: 1.0,
        Ac: 1.0,
        deltaF: deltaFWb,
        timeOffset,
        duration: 1.0,
        numSamples: 640,
      }),
    [fc, fm, deltaFWb, timeOffset]
  );

  const headerButtons = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setIsPlaying((p) => !p)}
        className="px-2.5 py-1 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer"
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
          {/* Shared Message Signal */}
          <FmChart
            title="Shared Message Signal m(t)"
            subtitle={`Both modulators receive the same ${fm.toFixed(1)} Hz message`}
            timeArray={nbSim.timeArray}
            series={[{ name: 'm(t)', data: nbSim.messageArray, color: '#2563EB', strokeWidth: 2.5 }]}
            dotColor="#2563EB"
            yLabel="Message (V)"
            height={135}
            minHeightClass="h-[270px] sm:h-[290px] lg:h-[315px]"
          />

          {/* Side-by-Side NBFM vs WBFM Comparison */}
          <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-4">
            <FmChart
              title={`Narrowband FM (β = ${betaNb.toFixed(2)} < 1)`}
              subtitle={`Δf = ${deltaFNb.toFixed(2)} Hz · Subtle frequency shift · B_T ≈ ${(2 * fm).toFixed(1)} Hz`}
              timeArray={nbSim.timeArray}
              series={[{ name: 'NBFM', data: nbSim.modulatedArray, color: '#EA580C', strokeWidth: 2.4 }]}
              referenceLines={[
                { value: 1.0, label: '+A_c', color: '#475569' },
                { value: -1.0, label: '−A_c', color: '#475569' },
              ]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              dotColor="#EA580C"
              yLabel="NBFM (V)"
              height={175}
              minHeightClass="h-[270px] sm:h-[290px] lg:h-[315px]"
            />

            <FmChart
              title={`Wideband FM (β = ${(deltaFWb / fm).toFixed(2)} ≥ 1)`}
              subtitle={`Δf = ${deltaFWb.toFixed(2)} Hz · Strong compression & stretch · B_T ≈ ${wbSim.carsonBandwidth.toFixed(1)} Hz`}
              timeArray={wbSim.timeArray}
              series={[{ name: 'WBFM', data: wbSim.modulatedArray, color: '#16A34A', strokeWidth: 2.4 }]}
              referenceLines={[
                { value: 1.0, label: '+A_c', color: '#475569' },
                { value: -1.0, label: '−A_c', color: '#475569' },
              ]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              dotColor="#16A34A"
              yLabel="WBFM (V)"
              height={175}
              minHeightClass="h-[270px] sm:h-[290px] lg:h-[315px]"
            />
          </div>

          {/* Concise Comparison Explanation */}
          <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-3.5 text-[#0F172A]">
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                  Narrowband FM (NBFM)
                </h4>
                <span className="text-[14px] font-mono font-medium text-[#7C3AED]">β &lt; 1</span>
              </div>
              <p className="font-sans text-[14px] text-[#334155] leading-[1.5]">
                Uses a small frequency deviation (Δf &lt; f_m). Its cycle spacing changes only slightly, so it saves bandwidth (B_T ≈ 2f_m, similar to AM) and is used in two-way mobile radios and walkie-talkies.
              </p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                  Wideband FM (WBFM)
                </h4>
                <span className="text-[14px] font-mono font-medium text-[#7C3AED]">β ≥ 1</span>
              </div>
              <p className="font-sans text-[14px] text-[#334155] leading-[1.5]">
                Uses a large frequency deviation (Δf ≥ f_m). Cycles visibly bunch up and stretch out, trading extra bandwidth (B_T ≈ 2Δf) for superior noise immunity in high-fidelity FM radio broadcasting.
              </p>
            </div>
          </div>
        </div>

        <ParameterPanel
          title="NBFM vs WBFM"
          isCollapsed={isPanelCollapsed}
          onToggleCollapse={setIsPanelCollapsed}
          onReset={handleReset}
          headerActions={headerButtons}
        >
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">NBFM Index (β_NB)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{betaNb.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={betaNb}
                onChange={(e) => setBetaNb(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[14px]">
                <span className="font-sans font-medium text-[#475569]">WBFM Index (β_WB)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">{betaWb.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1.5}
                max={8.0}
                step={0.5}
                value={betaWb}
                onChange={(e) => setBetaWb(parseFloat(e.target.value))}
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
                min={0.5}
                max={3.0}
                step={0.5}
                value={fm}
                onChange={(e) => setFm(parseFloat(e.target.value))}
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
                max={28}
                step={1}
                value={fc}
                onChange={(e) => setFc(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#CBD5E1] grid grid-cols-3 gap-1.5 text-center">
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              disabled={isPlaying}
              className="py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-[#FFFFFF] font-sans text-[14px] font-medium cursor-pointer"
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
      moduleLabel="Module 3 · Section 3.4"
      title="Narrowband FM & Wideband FM"
      description="Compare Narrowband FM (β < 1) and Wideband FM (β ≥ 1) side by side using synchronized waveforms."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.4" />}
    />
  );
}
