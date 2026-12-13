import React, { useState, useMemo, useEffect, useCallback } from 'react';
import katex from 'katex';
import { Radio, Waves } from 'lucide-react';
import {
  DEFAULT_SSB_PARAMS,
  SSB_LIMITS,
  validateSsbParams,
  computeSsbSimulation,
} from './ssbMath.js';
import { SsbWaveformChart, SsbSpectrumChart } from './SsbCharts.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import {
  CHART_COLORS,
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
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ApplicationsView from '../../components/platform/ApplicationsView.jsx';

const SUB_TABS = [
  { id: 'gen', label: 'SSB Generation', Icon: Radio },
  { id: 'demod', label: 'SSB Coherent Demodulation', shortLabel: 'SSB Demod', Icon: Waves },
];

const SIDEBAND_OPTIONS = [
  { id: 'USB', label: 'USB (fc + fm)' },
  { id: 'LSB', label: 'LSB (fc − fm)' },
];

const SSB_PRESETS = [
  {
    id: 'usb_standard',
    label: 'USB Standard (15 Hz / 3 Hz)',
    params: { sideband: 'USB', fm: 3.0, Am: 1.2, fc: 15 },
  },
  {
    id: 'lsb_voice',
    label: 'LSB Channel (15 Hz / 3.5 Hz)',
    params: { sideband: 'LSB', fm: 3.5, Am: 1.4, fc: 15 },
  },
  {
    id: 'high_carrier_usb',
    label: 'Ultrasonic USB (20 Hz / 2.5 Hz)',
    params: { sideband: 'USB', fm: 2.5, Am: 1.5, fc: 20 },
  },
];

export default function SsbSimulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [stage, setStage] = useState('gen'); // 'gen' | 'demod'
  const [selectedPresetId, setSelectedPresetId] = useState('usb_standard');
  const [moreOpen, setMoreOpen] = useState(false);

  const [isRunning, setIsRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [params, setParams] = useState(DEFAULT_SSB_PARAMS);
  const [timeOffset, setTimeOffset] = useState(0);

  const playheadNorm = usePlayheadAnimation(isRunning, speed, 6.5);

  useEffect(() => {
    if (!isRunning) return undefined;

    const timer = window.setInterval(() => {
      setTimeOffset((prev) => prev + 0.015 * (speed || 1));
    }, 50);

    return () => window.clearInterval(timer);
  }, [isRunning, speed]);

  const handleTogglePlay = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const handleReset = useCallback(() => {
    setIsRunning(true);
    setSpeed(1);
    setParams(DEFAULT_SSB_PARAMS);
    setTimeOffset(0);
    setSelectedPresetId('usb_standard');
  }, []);

  const updateParam = useCallback((key, value) => {
    setSelectedPresetId('');
    setParams((prev) => validateSsbParams({ ...prev, [key]: value }));
  }, []);

  const handleSelectPreset = useCallback((presetId) => {
    const found = SSB_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    setParams((prev) => validateSsbParams({ ...prev, ...found.params }));
  }, []);

  const handleApplyAppPreset = useCallback((preset) => {
    if (!preset) return;
    setSelectedPresetId('');
    if (preset.stage === 'gen' || preset.stage === 'demod') {
      setStage(preset.stage);
    }
    setParams((prev) =>
      validateSsbParams({
        ...prev,
        ...(preset.sideband ? { sideband: preset.sideband } : {}),
        ...(typeof preset.fm === 'number' ? { fm: preset.fm } : {}),
        ...(typeof preset.fc === 'number' ? { fc: preset.fc } : {}),
        ...(typeof preset.Am === 'number' ? { Am: preset.Am } : {}),
      })
    );
    setActiveTab('simulation');
  }, []);

  const sim = useMemo(
    () => computeSsbSimulation(params, timeOffset),
    [params, timeOffset]
  );

  const syncedYBound = useMemo(() => {
    const peak = Math.max(1.0, params.Am, params.Ac, params.Am * params.Ac, sim.sidebandAmp);
    const raw = peak * 1.15;
    const step = raw <= 2 ? 0.5 : 1;
    return Math.ceil(raw / step) * step;
  }, [params.Am, params.Ac, sim.sidebandAmp]);

  const isGen = stage === 'gen';

  const genFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        `s_{\\text{DSB}}(t) = \\tfrac{1}{2}A_m A_c\\big[\\cos(2\\pi(f_c-f_m)t)+\\cos(2\\pi(f_c+f_m)t)\\big]`,
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const demodFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        `p(t) = s_{\\text{SSB}}(t)\\,A_c\\cos(2\\pi f_c t) \\;\\xrightarrow{\\text{LPF}}\\; y(t) \\propto A_m\\cos(2\\pi f_m t)`,
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const presetOptions = [
    ...(selectedPresetId === '' ? [{ value: '', label: 'Custom' }] : []),
    ...SSB_PRESETS.map((p) => ({ value: p.id, label: p.label })),
  ];

  const gridCardHeight = 'h-[285px] sm:h-[310px] lg:h-[335px]';
  const activeToneFreq = params.sideband === 'USB' ? sim.fUsb : sim.fLsb;

  const ssbExplanationSummary = isGen
    ? `Filtering DSB-SC selects only the ${params.sideband} tone at ${activeToneFreq.toFixed(1)} Hz and rejects the ${params.sideband === 'USB' ? 'LSB' : 'USB'} mirror at ${params.sideband === 'USB' ? sim.fLsb.toFixed(1) : sim.fUsb.toFixed(1)} Hz, cutting channel bandwidth in half to ${params.fm.toFixed(1)} Hz.`
    : `Multiplying the incoming ${params.sideband} signal at ${activeToneFreq.toFixed(1)} Hz by local carrier fc = ${params.fc} Hz shifts the sideband back down to fm = ${params.fm.toFixed(1)} Hz while placing sum frequencies above 2fc − fm for low-pass removal.`;

  const inlineMeta = `${params.sideband} (${activeToneFreq.toFixed(1)} Hz) · BW = ${params.fm.toFixed(1)} Hz · fc = ${params.fc} Hz`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow>
        <SimGraphsColumn>
          {isGen ? (
            <>
              <SimGraphsPair>
                <SsbWaveformChart
                  title="Message m(t)"
                  points={sim.points}
                  valueKey="message"
                  strokeColor={CHART_COLORS.primary}
                  primaryLabel={`${params.fm.toFixed(1)} Hz`}
                  yBound={syncedYBound}
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
                <SsbWaveformChart
                  title="Carrier c(t)"
                  points={sim.points}
                  valueKey="carrier"
                  strokeColor={CHART_COLORS.tertiary}
                  primaryLabel={`${params.fc} Hz`}
                  yBound={syncedYBound}
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
              </SimGraphsPair>

              <SimGraphsPair>
                <SsbWaveformChart
                  title="DSB Signal (USB + LSB)"
                  points={sim.points}
                  valueKey="amSignal"
                  strokeColor={CHART_COLORS.secondary}
                  primaryLabel="DSB-SC"
                  yBound={syncedYBound}
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
                <SsbSpectrumChart
                  title="AM Spectrum & Sideband Filter"
                  peaks={sim.amSpectrum}
                  fc={params.fc}
                  fMax={sim.fMax}
                  filterWindow={{
                    low: sim.filterLow,
                    high: sim.filterHigh,
                    label: `${params.sideband} Bandpass`,
                  }}
                  accentColor={CHART_COLORS.secondary}
                  minHeightClass={gridCardHeight}
                />
              </SimGraphsPair>
            </>
          ) : (
            <>
              <SimGraphsPair>
                <SsbWaveformChart
                  title={`Received SSB (${params.sideband})`}
                  points={sim.points}
                  valueKey="ssbSignal"
                  strokeColor={CHART_COLORS.primary}
                  primaryLabel={params.sideband}
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
                <SsbWaveformChart
                  title="Local Carrier"
                  points={sim.points}
                  valueKey="localCarrier"
                  strokeColor={CHART_COLORS.tertiary}
                  primaryLabel={`${params.fc} Hz`}
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
              </SimGraphsPair>

              <SimGraphsPair>
                <SsbWaveformChart
                  title="Product (SSB × Carrier)"
                  points={sim.points}
                  valueKey="productSignal"
                  strokeColor={CHART_COLORS.accentOrange}
                  primaryLabel="Mixer Output"
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
                <SsbWaveformChart
                  title="Recovered Output y(t) (LPF)"
                  points={sim.points}
                  valueKey="recoveredMessage"
                  strokeColor={CHART_COLORS.secondary}
                  primaryLabel="Recovered"
                  compareKey="message"
                  compareColor={CHART_COLORS.primary}
                  compareLabel="Original m(t)"
                  minHeightClass={gridCardHeight}
                  playheadNorm={playheadNorm}
                />
              </SimGraphsPair>
            </>
          )}
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="SSB Modulation Parameters">
          <AsideSection title="Filter Sideband">
            <ParamChoiceGrid
              options={SIDEBAND_OPTIONS}
              value={params.sideband}
              onChange={(val) => updateParam('sideband', val)}
              cols={2}
              ariaLabel="Sideband selection"
            />
          </AsideSection>

          <AsideSection divider title="Signal & Carrier">
            <ParamSlider
              id="s7-ssb-fm"
              label="Message"
              symbol="fm"
              min={SSB_LIMITS.fm.min}
              max={SSB_LIMITS.fm.max}
              step={SSB_LIMITS.fm.step}
              value={params.fm}
              onChange={(v) => updateParam('fm', v)}
              displayValue={`${params.fm.toFixed(1)} Hz`}
            />

            <ParamSlider
              id="s7-ssb-fc"
              label="Carrier"
              symbol="fc"
              min={SSB_LIMITS.fc.min}
              max={SSB_LIMITS.fc.max}
              step={SSB_LIMITS.fc.step}
              value={params.fc}
              onChange={(v) => updateParam('fc', v)}
              displayValue={`${params.fc} Hz`}
            />

            <PlaybackControlRow
              isPlaying={isRunning}
              onTogglePlay={handleTogglePlay}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection isOpen={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            <div className="space-y-1.5">
              <label htmlFor="s7-ssb-preset" className="font-sans text-[12.5px] font-semibold text-[#475569] block">
                Presets
              </label>
              <select
                id="s7-ssb-preset"
                value={selectedPresetId}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[12.5px] font-medium text-[#0F172A] cursor-pointer"
              >
                {presetOptions.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <ParamSlider
              id="s7-ssb-am"
              label="Message Amp"
              symbol="Am"
              min={SSB_LIMITS.Am.min}
              max={SSB_LIMITS.Am.max}
              step={SSB_LIMITS.Am.step}
              value={params.Am}
              onChange={(v) => updateParam('Am', v)}
              displayValue={`${params.Am.toFixed(1)} V`}
            />

            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                label="LSB Tone"
                value={`${sim.fLsb.toFixed(1)} Hz`}
                valueColor="#0F172A"
              />
              <MetricTile
                label="USB Tone"
                value={`${sim.fUsb.toFixed(1)} Hz`}
                valueColor="#0F172A"
              />
            </div>

            <MetricTile
              label="SSB Bandwidth"
              value={`${params.fm.toFixed(1)} Hz (50% DSB)`}
              valueColor="#7C3AED"
            />

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[12px] overflow-x-auto">
              <div dangerouslySetInnerHTML={{ __html: isGen ? genFormulaHtml : demodFormulaHtml }} />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={ssbExplanationSummary}
        formulaHtml={isGen ? genFormulaHtml : demodFormulaHtml}
        cards={[
          {
            title: '2× Bandwidth Efficiency',
            text: `Because USB and LSB carry redundant mirror information around fc, transmitting one sideband reduces spectral occupancy from 2fm down to fm.`,
            dotColor: '#0D9488',
          },
          {
            title: 'Bandpass Sideband Selection',
            text: `Steep frequency discrimination passes fc ${params.sideband === 'USB' ? '+' : '−'} fm = ${activeToneFreq.toFixed(1)} Hz while attenuating the opposite mirror sideband.`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Coherent Product Recovery',
            text: `In reception, mixing with a local fc carrier creates the baseband message at fm alongside sum terms near 2fc that the low-pass filter removes.`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 2 · Section 2.3"
      title={isGen ? 'SSB — Single-Sideband Generation' : 'SSB — Coherent Demodulation'}
      description={
        isGen
          ? 'Single-Sideband (SSB) generation via frequency discrimination passes either the upper (USB) or lower (LSB) sideband while rejecting the carrier and mirror image.'
          : 'Coherent SSB demodulation mixes the received sideband signal with a synchronized local carrier and applies a low-pass filter to recover the baseband message m(t).'
      }
      topicInlineMeta={inlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      subTabs={SUB_TABS}
      activeSubTab={stage}
      onSubTabChange={setStage}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="2.3" />}
      applicationsContent={
        <ApplicationsView topicId="2.3" onApplyPreset={handleApplyAppPreset} />
      }
    />
  );
}
