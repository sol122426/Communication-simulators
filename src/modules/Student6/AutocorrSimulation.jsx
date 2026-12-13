import React, { useState, useMemo, useEffect, useCallback } from 'react';
import katex from 'katex';
import {
  generateNoisySignal,
  computeAutocorrelation,
} from './autocorrMath.js';
import { computePsdWienerKhinchin } from './psdMath.js';
import SignalChart from './SignalChart.jsx';
import PsdChart from './PsdChart.jsx';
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

const AUTOCORR_PRESETS = [
  {
    id: 'high_memory',
    label: 'High Persistence (φ = 0.92)',
    shortLabel: 'High φ = 0.92',
    params: { arCoeff: 0.92, noiseLevel: 1.1, maxLagMs: 200 },
  },
  {
    id: 'moderate_ar',
    label: 'Moderate AR(1) (φ = 0.70)',
    shortLabel: 'Med φ = 0.70',
    params: { arCoeff: 0.70, noiseLevel: 1.0, maxLagMs: 150 },
  },
  {
    id: 'white_impulse',
    label: 'Near-White Impulse (φ = 0.08)',
    shortLabel: 'White φ = 0.08',
    params: { arCoeff: 0.08, noiseLevel: 1.4, maxLagMs: 150 },
  },
];

/**
 * Student 6: Signal Autocorrelation Analysis
 */
export default function AutocorrSimulation({
  presetRequest = null,
  resetSignal = 0,
  onMetaChange = null,
}) {
  const [arCoeff, setArCoeff] = useState(0.9);
  const [noiseLevel, setNoiseLevel] = useState(1.0);
  const [maxLagMs, setMaxLagMs] = useState(150);
  const [selectedPresetId, setSelectedPresetId] = useState('high_memory');
  const [moreOpen, setMoreOpen] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const playheadNorm = usePlayheadAnimation(isPlaying, speed, 6.5);

  useEffect(() => {
    if (!presetRequest) return;
    setSelectedPresetId('');
    if (typeof presetRequest.arCoeff === 'number') setArCoeff(presetRequest.arCoeff);
    if (typeof presetRequest.noiseLevel === 'number') setNoiseLevel(presetRequest.noiseLevel);
    if (typeof presetRequest.maxLagMs === 'number') setMaxLagMs(presetRequest.maxLagMs);
  }, [presetRequest]);

  const handleReset = useCallback(() => {
    setArCoeff(0.9);
    setNoiseLevel(1.0);
    setMaxLagMs(150);
    setSelectedPresetId('high_memory');
    setIsPlaying(true);
    setSpeed(1);
  }, []);

  useEffect(() => {
    if (resetSignal > 0) handleReset();
  }, [resetSignal, handleReset]);

  const handleSelectPreset = useCallback((presetId) => {
    const found = AUTOCORR_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    setArCoeff(found.params.arCoeff);
    setNoiseLevel(found.params.noiseLevel);
    setMaxLagMs(found.params.maxLagMs);
  }, []);

  const sampleRate = 1000;
  const duration = 0.4;

  const signalData = useMemo(() => {
    return generateNoisySignal({
      amplitude: 0,
      arCoeff,
      noiseLevel,
      sampleRate,
      duration,
    });
  }, [arCoeff, noiseLevel, sampleRate, duration]);

  const maxLagSamples = Math.round((maxLagMs / 1000) * sampleRate);
  const autocorrData = useMemo(() => {
    return computeAutocorrelation(signalData, maxLagSamples, sampleRate, true);
  }, [signalData, maxLagSamples, sampleRate]);

  const psdResults = useMemo(() => {
    return computePsdWienerKhinchin({
      signal: signalData.signal,
      sampleRate,
      maxLag: maxLagSamples,
      numFreqBins: 161,
    });
  }, [signalData.signal, sampleRate, maxLagSamples]);

  const timeMs = useMemo(() => signalData.time.map((t) => t * 1000), [signalData.time]);
  const lagsMs = useMemo(() => autocorrData.lags.map((l) => l * 1000), [autocorrData.lags]);

  useEffect(() => {
    if (onMetaChange) {
      onMetaChange(
        `AR(1) φ = ${arCoeff.toFixed(2)} · σ = ${noiseLevel.toFixed(1)} V · Power Rₓ(0) = ${autocorrData.avgPower.toFixed(2)} V²`
      );
    }
  }, [arCoeff, noiseLevel, autocorrData.avgPower, onMetaChange]);

  const autocorrFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        'R_X(\\tau) = \\lim_{T \\to \\infty} \\frac{1}{2T} \\int_{-T}^{T} x(t)\\,x(t - \\tau)\\,dt',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const summaryText =
    arCoeff >= 0.75
      ? `Strong positive feedback (φ = ${arCoeff.toFixed(2)}) gives X(t) long sample-to-sample memory, widening the autocorrelation envelope R_X(τ) and concentrating signal power at low frequencies in S_X(f).`
      : arCoeff <= 0.25
      ? `Low correlation (φ = ${arCoeff.toFixed(2)}) produces fast, erratic fluctuations whose autocorrelation R_X(τ) collapses toward an impulse at τ = 0, spreading power evenly across frequency like white noise.`
      : `Moderate memory (φ = ${arCoeff.toFixed(2)}) produces exponential decay R_X(k) ∝ φ^|k| in lag space, balancing smooth low-frequency drift against broad spectral energy.`;

  return (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <SignalChart
              title={`Realization X(t) (AR(1), φ = ${arCoeff.toFixed(2)})`}
              xData={timeMs}
              yData={signalData.signal}
              color={CHART_COLORS.primary}
              xUnit="ms"
              xLabel="Time t (ms)"
              yLabel="X(t) (V)"
              minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
              playheadNorm={playheadNorm}
              legend={
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
                  <span>Sample path x[t] = φx[t−1] + ε[t]</span>
                </span>
              }
            />

            <SignalChart
              title="Autocorrelation R_X(τ)"
              xData={lagsMs}
              yData={autocorrData.autocorr}
              color={CHART_COLORS.secondary}
              strokeWidth={2.8}
              xUnit="ms"
              xLabel="Lag τ (ms)"
              yLabel="R_X(τ) (norm.)"
              minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
              legend={
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
                  <span>Normalized Rₓ(τ) peaking at τ = 0</span>
                </span>
              }
            />
          </SimGraphsPair>

          <PsdChart
            title="Associated Wiener–Khinchin Spectrum S_X(f)"
            frequencies={psdResults.frequencies}
            psdData={psdResults.psd}
            isDbScale={false}
            color={CHART_COLORS.tertiary}
            showTheoretical={false}
            xLabel="Frequency f (Hz)"
            yLabel="S_X(f) (V²/Hz)"
            minHeightClass="h-[275px] sm:h-[295px] lg:h-[320px]"
            legend={
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-[2.5px] rounded-full bg-[#0284C7] inline-block" />
                <span>Fourier transform of Rₓ(τ)</span>
              </span>
            }
          />
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Autocorrelation Parameters">
          <AsideSection title="Process Regimes">
            <ParamChoiceGrid
              options={AUTOCORR_PRESETS}
              value={selectedPresetId}
              onChange={handleSelectPreset}
              cols={1}
              ariaLabel="Autocorrelation presets"
            />
          </AsideSection>

          <AsideSection divider title="AR(1) Parameters">
            <ParamSlider
              id="s6-ac-phi"
              label="Correlation"
              symbol="φ"
              min={0.0}
              max={0.96}
              step={0.02}
              value={arCoeff}
              onChange={(v) => {
                setSelectedPresetId('');
                setArCoeff(v);
              }}
              displayValue={arCoeff.toFixed(2)}
            />

            <ParamSlider
              id="s6-ac-sigma"
              label="Noise Std Dev"
              symbol="σ"
              min={0.2}
              max={2.5}
              step={0.1}
              value={noiseLevel}
              onChange={(v) => {
                setSelectedPresetId('');
                setNoiseLevel(v);
              }}
              displayValue={`${noiseLevel.toFixed(1)} V`}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection isOpen={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            <ParamSlider
              id="s6-ac-lag"
              label="Max Lag Window"
              symbol="±τ"
              min={50}
              max={300}
              step={50}
              value={maxLagMs}
              onChange={(v) => {
                setSelectedPresetId('');
                setMaxLagMs(v);
              }}
              displayValue={`±${maxLagMs} ms`}
            />

            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                label="Avg Power Rₓ(0)"
                value={`${autocorrData.avgPower.toFixed(2)} V²`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="Decay Rate"
                value={`φ = ${arCoeff.toFixed(2)}`}
                valueColor="#0D9488"
              />
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[12px] overflow-x-auto">
              <div dangerouslySetInnerHTML={{ __html: autocorrFormulaHtml }} />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={summaryText}
        formulaHtml={autocorrFormulaHtml}
        cards={[
          {
            title: 'Symmetry & Zero-Lag Peak',
            text: `For real stationary processes, R_X(τ) is an even function R_X(−τ) = R_X(τ) whose absolute maximum always occurs at τ = 0, equal to the mean-square power E[X²(t)].`,
            dotColor: '#0D9488',
          },
          {
            title: 'Correlation Time & Memory',
            text: `Higher autoregressive feedback φ creates strong continuity between nearby samples so R_X(τ) decays slowly over larger lags τ.`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Time–Frequency Duality',
            text: `By the Wiener–Khinchin theorem, wider time-domain autocorrelation lobes map to narrower, low-pass spectral peaks in S_X(f).`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );
}
