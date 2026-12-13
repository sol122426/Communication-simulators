import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  DEFAULT_RANDOM_PARAMS,
  RANDOM_LIMITS,
  MAX_BUFFER_SAMPLES,
  validateRandomParams,
  createSampleDraws,
  evaluateSimulationFromDraws,
} from './randomNoiseMath.js';
import {
  TimeSeriesChart,
  PmfChart,
  PdfChart,
  CdfChart,
} from './RandomNoiseCharts.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import {
  CHART_COLORS,
  FormulaMath,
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

const INITIAL_BATCH_SIZE = 56;
const STREAM_STEP_SIZE = 4;
const STREAM_INTERVAL_MS = 200;

const RANDOM_PRESETS = [
  {
    id: 'clean_levels',
    label: 'Clean Two-Level Margin (σ=0.4)',
    shortLabel: 'Clean Margin (σ=0.4)',
    params: { amplitude: 1.5, noiseStd: 0.4 },
  },
  {
    id: 'bpsk_noisy',
    label: 'Noisy BPSK Channel (σ=0.7)',
    shortLabel: 'Noisy BPSK (σ=0.7)',
    params: { amplitude: 1.2, noiseStd: 0.7 },
  },
  {
    id: 'high_noise',
    label: 'High Noise Overlap (σ=0.9)',
    shortLabel: 'High Overlap (σ=0.9)',
    params: { amplitude: 1.0, noiseStd: 0.9 },
  },
  {
    id: 'wide_margin',
    label: 'Wide ADC Margin (A=2.2, σ=0.35)',
    shortLabel: 'Wide ADC (A=2.2)',
    params: { amplitude: 2.2, noiseStd: 0.35 },
  },
];

function formatVal(val, unit) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const rounded = Math.abs(val) < 0.0005 ? 0 : val;
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${Math.abs(rounded).toFixed(2)}${unit}`;
}

export default function RandomNoiseSimulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [selectedPresetId, setSelectedPresetId] = useState('clean_levels');
  const [moreOpen, setMoreOpen] = useState(false);

  const [isRunning, setIsRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [params, setParams] = useState(DEFAULT_RANDOM_PARAMS);
  const [draws, setDraws] = useState(() => createSampleDraws(INITIAL_BATCH_SIZE, 0));
  const nextIndexRef = useRef(INITIAL_BATCH_SIZE);

  const playheadNorm = usePlayheadAnimation(isRunning, speed, 6.5);

  useEffect(() => {
    if (!isRunning) return undefined;

    const intervalMs = Math.max(60, Math.round(STREAM_INTERVAL_MS / (speed || 1)));
    const timer = window.setInterval(() => {
      const startIdx = nextIndexRef.current;
      nextIndexRef.current += STREAM_STEP_SIZE;
      const incoming = createSampleDraws(STREAM_STEP_SIZE, startIdx);

      setDraws((prev) => {
        const combined = [...prev, ...incoming];
        if (combined.length > MAX_BUFFER_SAMPLES) {
          return combined.slice(combined.length - MAX_BUFFER_SAMPLES);
        }
        return combined;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isRunning, speed]);

  const handleTogglePlay = useCallback(() => {
    if (!isRunning) {
      setDraws((curr) => {
        if (curr.length > 0) return curr;
        const batch = createSampleDraws(INITIAL_BATCH_SIZE, nextIndexRef.current);
        nextIndexRef.current += INITIAL_BATCH_SIZE;
        return batch;
      });
    }
    setIsRunning((prev) => !prev);
  }, [isRunning]);

  const handleReset = useCallback(() => {
    setIsRunning(true);
    setSpeed(1);
    setParams(DEFAULT_RANDOM_PARAMS);
    setDraws(createSampleDraws(INITIAL_BATCH_SIZE, 0));
    nextIndexRef.current = INITIAL_BATCH_SIZE;
    setSelectedPresetId('clean_levels');
  }, []);

  const updateParam = useCallback((key, value) => {
    setSelectedPresetId('');
    setParams((prev) => validateRandomParams({ ...prev, [key]: value }));
  }, []);

  const handleSelectPreset = useCallback((presetId) => {
    const found = RANDOM_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    setParams((prev) => validateRandomParams({ ...prev, ...found.params }));
    setDraws((curr) => (curr.length > 0 ? curr : createSampleDraws(INITIAL_BATCH_SIZE, 0)));
  }, []);

  const handleApplyAppPreset = useCallback((preset) => {
    if (!preset) return;
    setSelectedPresetId('');
    setParams((prev) => validateRandomParams({ ...prev, ...preset }));
    setDraws((curr) => (curr.length > 0 ? curr : createSampleDraws(INITIAL_BATCH_SIZE, 0)));
    setActiveTab('simulation');
  }, []);

  const sim = useMemo(
    () => evaluateSimulationFromDraws(draws, params),
    [draws, params]
  );

  const sharedYBound = useMemo(() => {
    let peak = Math.max(1.5, params.amplitude, 2.5 * params.noiseStd);
    for (let i = 0; i < sim.waveformPoints.length; i++) {
      const p = sim.waveformPoints[i];
      peak = Math.max(peak, Math.abs(p.signal), Math.abs(p.noise), Math.abs(p.combined));
    }
    const raw = peak * 1.15;
    const step = raw <= 2 ? 0.5 : raw <= 5 ? 1 : 2;
    return Math.ceil(raw / step) * step;
  }, [sim.waveformPoints, params]);

  const hasSamples = sim.sampleCount > 0;
  const gridCardHeight = 'h-[265px] sm:h-[285px] lg:h-[310px]';
  const separationRatio = params.amplitude / Math.max(0.05, params.noiseStd);

  const summaryText =
    separationRatio >= 2.5
      ? `At amplitude A = ±${params.amplitude.toFixed(1)} V and noise σ_w = ${params.noiseStd.toFixed(1)} V (SNR margin A/σ_w = ${separationRatio.toFixed(1)}), the Gaussian-mixture PDF separates into two distinct lobes around −A and +A with minimal overlap across 0 V.`
      : `When noise σ_w = ${params.noiseStd.toFixed(1)} V is comparable to symbol amplitude A = ±${params.amplitude.toFixed(1)} V, the two Gaussian modes merge across zero in the PDF f_X(x), raising threshold decision errors.`;

  const inlineMeta = `S[n] = ±${params.amplitude.toFixed(1)} V · σ_w = ${params.noiseStd.toFixed(1)} V · ${sim.sampleCount} samples`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <TimeSeriesChart
              title="Original S[n]"
              waveformPoints={sim.waveformPoints}
              valueKey="signal"
              strokeColor={CHART_COLORS.primary}
              primaryLabel="S[n]"
              yBound={sharedYBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
            <TimeSeriesChart
              title="Random Noise W[n]"
              waveformPoints={sim.waveformPoints}
              valueKey="noise"
              strokeColor={CHART_COLORS.danger}
              primaryLabel="W[n]"
              yBound={sharedYBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
          </SimGraphsPair>

          <SimGraphsPair>
            <TimeSeriesChart
              title="Received X[n]"
              waveformPoints={sim.waveformPoints}
              valueKey="combined"
              strokeColor={CHART_COLORS.secondary}
              primaryLabel="X[n]"
              referenceKey="signal"
              referenceColor={CHART_COLORS.primary}
              referenceLabel="S[n]"
              yBound={sharedYBound}
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
            />
            <PmfChart
              pmfData={sim.pmfData}
              hasSamples={hasSamples}
              minHeightClass={gridCardHeight}
            />
          </SimGraphsPair>

          <SimGraphsPair>
            <PdfChart
              xMin={sim.xMin}
              xMax={sim.xMax}
              binWidth={sim.binWidth}
              pdfBins={sim.pdfBins}
              pdfCurve={sim.pdfCurve}
              hasSamples={hasSamples}
              minHeightClass={gridCardHeight}
            />
            <CdfChart
              xMin={sim.xMin}
              xMax={sim.xMax}
              cdfPoints={sim.cdfPoints}
              hasSamples={hasSamples}
              minHeightClass={gridCardHeight}
            />
          </SimGraphsPair>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Channel Noise Parameters">
          <AsideSection title="Channel Regimes">
            <ParamChoiceGrid
              options={RANDOM_PRESETS}
              value={selectedPresetId}
              onChange={handleSelectPreset}
              cols={1}
              ariaLabel="Random noise presets"
            />
          </AsideSection>

          <AsideSection divider title="Signal & Noise">
            <ParamSlider
              id="s7-rnd-amp"
              label="Signal"
              symbol="A"
              min={RANDOM_LIMITS.amplitude.min}
              max={RANDOM_LIMITS.amplitude.max}
              step={RANDOM_LIMITS.amplitude.step}
              value={params.amplitude}
              onChange={(v) => updateParam('amplitude', v)}
              displayValue={`±${params.amplitude.toFixed(1)} V`}
            />

            <ParamSlider
              id="s7-rnd-std"
              label="Noise"
              symbol="σ_w"
              min={RANDOM_LIMITS.noiseStd.min}
              max={RANDOM_LIMITS.noiseStd.max}
              step={RANDOM_LIMITS.noiseStd.step}
              value={params.noiseStd}
              onChange={(v) => updateParam('noiseStd', v)}
              displayValue={`${params.noiseStd.toFixed(1)} V`}
            />

            <PlaybackControlRow
              isPlaying={isRunning}
              onTogglePlay={handleTogglePlay}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection isOpen={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                label="Sample Mean μ_X"
                value={formatVal(sim.moments.combined.mean, ' V')}
                valueColor="#0F172A"
              />
              <MetricTile
                label="Variance σ_X²"
                value={formatVal(sim.moments.combined.variance, ' V²')}
                valueColor="#7C3AED"
              />
            </div>

            <MetricTile
              label="Buffer Count N"
              value={`${sim.sampleCount} samples`}
              valueColor="#0D9488"
            />

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-1.5 text-[12px] overflow-x-auto">
              <div>
                <FormulaMath math="X[n] = S[n] + W[n]" />
              </div>
              <div>
                <FormulaMath math="f_X(x) = \sum_k P_S(s_k)\,\mathcal{N}(x;\, s_k, \sigma_w^2)" />
              </div>
              <div>
                <FormulaMath math="F_X(x) = \int_{-\infty}^{x} f_X(u)\,du" />
              </div>
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={summaryText}
        formulaTex="f_X(x) = \sum_{k} P_S(s_k)\,\mathcal{N}(x;\, s_k, \sigma_w^2)"
        cards={[
          {
            title: 'Discrete PMF of S[n]',
            text: `Before noise is added, the bipolar signal takes discrete levels ±${params.amplitude.toFixed(1)} V, concentrating all probability mass at two spikes.`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Gaussian-Mixture PDF',
            text: `Adding independent Gaussian noise W[n] ~ N(0, σ_w²) convolves each discrete spike into a smooth bell curve of width σ_w = ${params.noiseStd.toFixed(1)} V.`,
            dotColor: '#0D9488',
          },
          {
            title: 'Empirical vs. Theoretical CDF',
            text: `As live samples accumulate (N = ${sim.sampleCount}), the cumulative distribution F_X(x) converges toward the theoretical integral of f_X(x).`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 1 · Section 1.7"
      title="Random Signal & Additive Gaussian Noise"
      description="Model an additive Gaussian noise channel X[n] = S[n] + W[n] and observe its live discrete PMF, continuous Gaussian-mixture PDF, and cumulative distribution CDF."
      topicInlineMeta={inlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="1.7" />}
      applicationsContent={
        <ApplicationsView topicId="1.7" onApplyPreset={handleApplyAppPreset} />
      }
    />
  );
}
