import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  DEFAULT_VSB_PARAMS,
  VSB_LIMITS,
  validateVsbParams,
  computeVsbSimulation,
} from './vsbMath.js';
import {
  VsbWaveformChart,
  VsbFilterChart,
  VsbSpectrumChart,
} from './VsbCharts.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import {
  CHART_COLORS,
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ParamChoiceGrid,
  MetricTile,
} from '../../components/platform/SimulationLayout.jsx';
import { usePlayheadAnimation } from '../../components/platform/PlayheadContext.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

const SIDEBAND_OPTIONS = [
  { id: 'USB', label: 'Upper sideband with lower vestige' },
  { id: 'LSB', label: 'Lower sideband with upper vestige' },
];

/**
 * Compact Slider + Direct Numerical Input control.
 */
function SliderNumberControl({
  id,
  label,
  symbol = null,
  unit = '',
  min,
  max,
  step,
  value,
  onChange,
  decimals = 1,
}) {
  const formatted = decimals === 0 ? String(Math.round(value)) : Number(value).toFixed(decimals);

  const handleNumberChange = (e) => {
    const raw = e.target.value;
    if (raw === '' || raw === '-') return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      onChange(Math.min(max, Math.max(min, parsed)));
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="font-sans text-[12.5px] font-medium text-[#1E293B] truncate"
        >
          {label}
          {symbol && <span className="text-[#7C3AED] font-semibold ml-1">{symbol}</span>}
        </label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={formatted}
            onChange={handleNumberChange}
            aria-label={`${label} value`}
            className="w-[62px] px-1.5 py-0.5 rounded-md border border-[#DDD6FE] bg-[#F5F3FF] font-mono text-[11.5px] font-bold text-[#6D28D9] text-right tabular-nums focus:outline-none focus:ring-1 focus:ring-[#7C3AED]"
          />
          {unit && <span className="font-mono text-[11px] text-[#64748B]">{unit}</span>}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer"
      />
    </div>
  );
}

export default function VsbSimulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [isRunning, setIsRunning] = useState(true);
  const [params, setParams] = useState(DEFAULT_VSB_PARAMS);
  const [timeOffset, setTimeOffset] = useState(0);

  const playheadNorm = usePlayheadAnimation(isRunning, 1, 6.5);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = window.setInterval(() => {
      setTimeOffset((prev) => prev + 0.015);
    }, 50);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const handleStart = useCallback(() => {
    setIsRunning(true);
  }, []);

  const handlePause = useCallback(() => {
    setIsRunning(false);
  }, []);

  const handleReset = useCallback(() => {
    setParams(DEFAULT_VSB_PARAMS);
    setTimeOffset(0);
    setIsRunning(true);
  }, []);

  const updateParam = useCallback((key, value) => {
    setParams((prev) => validateVsbParams({ ...prev, [key]: value }));
  }, []);

  const sim = useMemo(
    () => computeVsbSimulation(params, timeOffset),
    [params, timeOffset]
  );

  const syncedTxBound = useMemo(() => {
    const peak = Math.max(0.8, params.Am, params.Ac, params.Am * params.Ac);
    const raw = peak * 1.18;
    const step = raw <= 2 ? 0.5 : 1;
    return Math.ceil(raw / step) * step;
  }, [params.Am, params.Ac]);

  const gridCardHeight = 'h-[235px] sm:h-[255px] lg:h-[268px]';
  const inlineMeta = `${params.sideband} (${params.vestigialPct}% vestige) · VSB BW = ${sim.vsbBw.toFixed(2)} Hz · fc = ${params.fc} Hz`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-4">
      <SimMainRow>
        {/* Left/Main Column: 1. Main Simulation -> 2. Spectrum -> 3. Live Results */}
        <SimGraphsColumn>
          {/* 1. MAIN SIMULATION: Four Synchronized Graphs */}
          <SimGraphsPair>
            <VsbWaveformChart
              title="1. Message Signal m(t)"
              points={sim.points}
              valueKey="message"
              strokeColor={CHART_COLORS.primary}
              primaryLabel={`${params.Am.toFixed(1)}cos(2π·${params.fm.toFixed(1)}t)`}
              yBound={syncedTxBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
            <VsbWaveformChart
              title="2. Carrier Signal c(t)"
              points={sim.points}
              valueKey="carrier"
              strokeColor={CHART_COLORS.tertiary}
              primaryLabel={`${params.Ac.toFixed(1)}cos(2π·${params.fc}t)`}
              yBound={syncedTxBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
          </SimGraphsPair>

          <SimGraphsPair>
            <VsbWaveformChart
              title="3. DSB-SC Signal Before Filtering"
              points={sim.points}
              valueKey="dsbSc"
              strokeColor={CHART_COLORS.accentOrange}
              primaryLabel="x(t) = Ac·m(t)·cos(2πfct)"
              yBound={syncedTxBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
            <VsbWaveformChart
              title="4. Final VSB Modulated Signal s(t)"
              points={sim.points}
              valueKey="vsbSignal"
              strokeColor={CHART_COLORS.secondary}
              primaryLabel={`s(t) = BandpassFilter{x(t)} (${params.sideband})`}
              yBound={syncedTxBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
          </SimGraphsPair>

          {/* 3. VSB FREQUENCY SPECTRUM */}
          <section aria-label="VSB Frequency Spectrum" className="space-y-2.5 pt-1">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-title text-[15.5px] font-bold text-[#0F172A]">
                VSB Frequency Spectrum &amp; Shaping Filter
              </h2>
              <div className="w-full sm:w-auto sm:min-w-[380px]">
                <ParamChoiceGrid
                  options={SIDEBAND_OPTIONS}
                  value={params.sideband}
                  onChange={(val) => updateParam('sideband', val)}
                  cols={2}
                  ariaLabel="VSB sideband selection"
                />
              </div>
            </div>

            <SimGraphsPair>
              <VsbFilterChart sim={sim} />
              <VsbSpectrumChart sim={sim} />
            </SimGraphsPair>
          </section>

          {/* 4. LIVE NUMERICAL RESULTS */}
          <section
            aria-label="Live Numerical Results"
            className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5"
          >
            <h2 className="font-title text-[15.5px] font-bold text-[#0F172A]">
              Live Numerical Results
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <MetricTile
                label="Message Amplitude (Am)"
                value={`${params.Am.toFixed(2)} V`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="Message Frequency (fm)"
                value={`${params.fm.toFixed(1)} Hz`}
                valueColor="#0F172A"
              />
              <MetricTile
                label="Carrier Frequency (fc)"
                value={`${params.fc} Hz`}
                valueColor="#0284C7"
              />
              <MetricTile
                label="Vestigial Percentage"
                value={`${params.vestigialPct}% (fv = ${sim.fv.toFixed(2)} Hz)`}
                valueColor="#EA580C"
              />
              <MetricTile
                label="DSB-SC Bandwidth"
                value={`${sim.dsbBw.toFixed(2)} Hz`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="VSB Bandwidth"
                value={`${sim.vsbBw.toFixed(2)} Hz`}
                valueColor="#0D9488"
              />
            </div>
          </section>
        </SimGraphsColumn>

        {/* Compact Side Parameter Panel (5 Modulation Parameters + Start/Pause/Reset) */}
        <SimAsidePanel ariaLabel="VSB Parameters">
          <AsideSection title="Controls">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleStart}
                disabled={isRunning}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all cursor-pointer ${
                  isRunning
                    ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed'
                    : 'border-[#7C3AED] bg-[#7C3AED] text-[#FFFFFF] hover:bg-[#6D28D9]'
                }`}
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>Start</span>
              </button>

              <button
                type="button"
                onClick={handlePause}
                disabled={!isRunning}
                className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all cursor-pointer ${
                  isRunning
                    ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed'
                }`}
              >
                <Pause className="w-3.5 h-3.5 shrink-0" />
                <span>Pause</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reset</span>
              </button>
            </div>
          </AsideSection>

          <AsideSection divider title="Parameters">
            <SliderNumberControl
              id="vsb-am"
              label="Message Amp"
              symbol="Am"
              unit="V"
              min={VSB_LIMITS.Am.min}
              max={VSB_LIMITS.Am.max}
              step={VSB_LIMITS.Am.step}
              value={params.Am}
              onChange={(v) => updateParam('Am', v)}
              decimals={1}
            />

            <SliderNumberControl
              id="vsb-fm"
              label="Message Freq"
              symbol="fm"
              unit="Hz"
              min={VSB_LIMITS.fm.min}
              max={VSB_LIMITS.fm.max}
              step={VSB_LIMITS.fm.step}
              value={params.fm}
              onChange={(v) => updateParam('fm', v)}
              decimals={1}
            />

            <SliderNumberControl
              id="vsb-ac"
              label="Carrier Amp"
              symbol="Ac"
              unit="V"
              min={VSB_LIMITS.Ac.min}
              max={VSB_LIMITS.Ac.max}
              step={VSB_LIMITS.Ac.step}
              value={params.Ac}
              onChange={(v) => updateParam('Ac', v)}
              decimals={1}
            />

            <SliderNumberControl
              id="vsb-fc"
              label="Carrier Freq"
              symbol="fc"
              unit="Hz"
              min={VSB_LIMITS.fc.min}
              max={VSB_LIMITS.fc.max}
              step={VSB_LIMITS.fc.step}
              value={params.fc}
              onChange={(v) => updateParam('fc', v)}
              decimals={0}
            />

            <SliderNumberControl
              id="vsb-vestige"
              label="Vestigial Sideband"
              unit="%"
              min={VSB_LIMITS.vestigialPct.min}
              max={VSB_LIMITS.vestigialPct.max}
              step={VSB_LIMITS.vestigialPct.step}
              value={params.vestigialPct}
              onChange={(v) => updateParam('vestigialPct', v)}
              decimals={0}
            />
          </AsideSection>

          <AsideSection divider title="Live Bandwidth">
            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                label="DSB-SC BW"
                value={`${sim.dsbBw.toFixed(1)} Hz`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="VSB BW"
                value={`${sim.vsbBw.toFixed(2)} Hz`}
                valueColor="#0D9488"
              />
            </div>
          </AsideSection>
        </SimAsidePanel>
      </SimMainRow>
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 2 · Section 2.4"
      title="Vestigial Sideband (VSB) Modulation"
      description="Explore VSB signal generation, complementary shaping filter response H(f + fc) + H(f − fc) = 1, and frequency spectrum."
      topicInlineMeta={inlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="2.4" />}
    />
  );
}
