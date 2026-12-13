import React, { useState, useMemo, useEffect, useCallback } from 'react';
import katex from 'katex';
import {
  generateSignalForPsd,
  computePsdWienerKhinchin,
  calculatePsdMetrics,
} from './psdMath.js';
import { computeAutocorrelation } from './autocorrMath.js';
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

const SIGNAL_TYPE_OPTIONS = [
  { id: 'sine_noise', label: 'Sinusoid + Noise' },
  { id: 'white_noise', label: 'White Noise' },
  { id: 'low_freq_noise', label: 'Low-Freq Noise' },
];

const SCALE_OPTIONS = [
  { id: 'linear', label: 'Linear V²/Hz' },
  { id: 'db', label: 'Log dB/Hz' },
];

const PSD_PRESETS = [
  {
    id: 'sine_tone',
    label: 'Sinusoid + Noise (50 Hz)',
    params: { signalType: 'sine_noise', frequency: 50, amplitude: 1.6, noiseLevel: 0.75 },
  },
  {
    id: 'white_flat',
    label: 'Flat White Noise',
    params: { signalType: 'white_noise', noiseLevel: 1.1 },
  },
  {
    id: 'lowpass_colored',
    label: 'Low-Frequency Colored Noise',
    params: { signalType: 'low_freq_noise', frequency: 85, noiseLevel: 1.2 },
  },
];

/**
 * Student 6: Power Spectral Density (PSD) Simulator
 */
export default function PsdSimulation({
  presetRequest = null,
  resetSignal = 0,
  onMetaChange = null,
}) {
  const [signalType, setSignalType] = useState('sine_noise');
  const [frequency, setFrequency] = useState(50.0);
  const [amplitude, setAmplitude] = useState(1.6);
  const [noiseLevel, setNoiseLevel] = useState(0.75);
  const [isDbScale, setIsDbScale] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState('sine_tone');
  const [moreOpen, setMoreOpen] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const playheadNorm = usePlayheadAnimation(isPlaying, speed, 6.5);

  useEffect(() => {
    if (!presetRequest) return;
    setSelectedPresetId('');
    if (presetRequest.signalType) setSignalType(presetRequest.signalType);
    if (typeof presetRequest.frequency === 'number') setFrequency(presetRequest.frequency);
    if (typeof presetRequest.amplitude === 'number') setAmplitude(presetRequest.amplitude);
    if (typeof presetRequest.noiseLevel === 'number') setNoiseLevel(presetRequest.noiseLevel);
  }, [presetRequest]);

  const handleReset = useCallback(() => {
    setSignalType('sine_noise');
    setFrequency(50.0);
    setAmplitude(1.6);
    setNoiseLevel(0.75);
    setIsDbScale(false);
    setSelectedPresetId('sine_tone');
    setIsPlaying(true);
    setSpeed(1);
  }, []);

  useEffect(() => {
    if (resetSignal > 0) handleReset();
  }, [resetSignal, handleReset]);

  const handleSelectPreset = useCallback((presetId) => {
    const found = PSD_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    const { params } = found;
    if (params.signalType) setSignalType(params.signalType);
    if (typeof params.frequency === 'number') setFrequency(params.frequency);
    if (typeof params.amplitude === 'number') setAmplitude(params.amplitude);
    if (typeof params.noiseLevel === 'number') setNoiseLevel(params.noiseLevel);
  }, []);

  const sampleRate = 800;
  const duration = 1.5;

  const activeFrequency = signalType === 'low_freq_noise' ? Math.min(frequency, 200) : frequency;

  const signalData = useMemo(() => {
    return generateSignalForPsd({
      signalType,
      frequency: activeFrequency,
      amplitude,
      noiseLevel,
      sampleRate,
      duration,
      phase: 0,
    });
  }, [signalType, activeFrequency, amplitude, noiseLevel, sampleRate, duration]);

  const { displayTimeMs, displaySignal } = useMemo(() => {
    const displayCount = Math.min(signalData.time.length, Math.round(0.4 * sampleRate) + 1);
    return {
      displayTimeMs: signalData.time.slice(0, displayCount).map((t) => t * 1000),
      displaySignal: signalData.signal.slice(0, displayCount),
    };
  }, [signalData, sampleRate]);

  const autocorrData = useMemo(() => {
    return computeAutocorrelation(signalData.signal, 140, sampleRate, true);
  }, [signalData.signal, sampleRate]);

  const lagsMs = useMemo(() => autocorrData.lags.map((l) => l * 1000), [autocorrData.lags]);

  const psdResults = useMemo(() => {
    return computePsdWienerKhinchin({
      signal: signalData.signal,
      sampleRate,
      maxLag: 160,
      numFreqBins: 161,
    });
  }, [signalData.signal, sampleRate]);

  const metrics = useMemo(() => {
    return calculatePsdMetrics({
      signalType,
      frequency: activeFrequency,
      amplitude,
      noiseLevel,
      frequencies: psdResults.frequencies,
      psd: psdResults.psd,
      totalPower: psdResults.totalPower,
    });
  }, [signalType, activeFrequency, amplitude, noiseLevel, psdResults]);

  useEffect(() => {
    if (onMetaChange) {
      const label = SIGNAL_TYPE_OPTIONS.find((o) => o.id === signalType)?.label || signalType;
      onMetaChange(
        `${label} · Total Power = ${metrics.totalPower.toFixed(2)} V² · Peak = ${metrics.peakFreq} Hz`
      );
    }
  }, [signalType, metrics.totalPower, metrics.peakFreq, onMetaChange]);

  const wkFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        'S_X(f) = \\int_{-\\infty}^{\\infty} R_X(\\tau)\\,e^{-j2\\pi f\\tau}\\,d\\tau,\\quad R_X(0) = \\int_{-\\infty}^{\\infty} S_X(f)\\,df',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const presetOptions = [
    ...(selectedPresetId === '' ? [{ value: '', label: 'Custom' }] : []),
    ...PSD_PRESETS.map((p) => ({ value: p.id, label: p.label })),
  ];

  const summaryText =
    signalType === 'sine_noise'
      ? `A ${activeFrequency.toFixed(0)} Hz sinusoid buried in additive noise creates periodic oscillations in autocorrelation R_X(τ), which transform into a sharp spectral spike at f₀ = ${activeFrequency.toFixed(0)} Hz sitting atop a flat noise floor.`
      : signalType === 'white_noise'
      ? `Uncorrelated white noise samples have an impulse-like autocorrelation R_X(τ) ≈ σ²δ(τ), yielding a flat Power Spectral Density S_X(f) spread uniformly across all frequencies.`
      : `Low-pass filtering white noise below cutoff fc = ${activeFrequency.toFixed(0)} Hz slows time fluctuations, widens the autocorrelation peak R_X(τ), and restricts spectral power S_X(f) inside the passband.`;

  return (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <SignalChart
              title="Random Signal x(t)"
              xData={displayTimeMs}
              yData={displaySignal}
              color={CHART_COLORS.primary}
              xUnit="ms"
              xLabel="Time t (ms)"
              yLabel="x(t) (V)"
              minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
              playheadNorm={playheadNorm}
              legend={
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
                  <span>Observed time waveform x(t)</span>
                </span>
              }
            />

            <SignalChart
              title="Autocorrelation R_X(τ)"
              xData={lagsMs}
              yData={autocorrData.autocorr}
              color={CHART_COLORS.tertiary}
              strokeWidth={2.8}
              xUnit="ms"
              xLabel="Lag τ (ms)"
              yLabel="R_X(τ) (norm.)"
              minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
              legend={
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-[2.5px] rounded-full bg-[#0284C7] inline-block" />
                  <span>Lag correlation Rₓ(τ)</span>
                </span>
              }
            />
          </SimGraphsPair>

          <PsdChart
            title="Power Spectral Density S_X(f)"
            frequencies={psdResults.frequencies}
            psdData={isDbScale ? psdResults.psdDb : psdResults.psd}
            isDbScale={isDbScale}
            color={CHART_COLORS.secondary}
            showTheoretical={false}
            xLabel="Frequency f (Hz)"
            yLabel={isDbScale ? 'S_X(f) (dB/Hz)' : 'S_X(f) (V²/Hz)'}
            minHeightClass="h-[275px] sm:h-[295px] lg:h-[320px]"
            legend={
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
                <span>Wiener–Khinchin spectrum Sₓ(f) ({isDbScale ? 'dB/Hz' : 'Linear'})</span>
              </span>
            }
          />
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="PSD Parameters">
          <AsideSection title="Signal Process">
            <ParamChoiceGrid
              options={SIGNAL_TYPE_OPTIONS}
              value={signalType}
              onChange={(val) => {
                setSelectedPresetId('');
                setSignalType(val);
              }}
              cols={1}
              ariaLabel="Signal process type"
            />
          </AsideSection>

          <AsideSection divider title="Spectrum Scale & Inputs">
            <ParamChoiceGrid
              options={SCALE_OPTIONS}
              value={isDbScale ? 'db' : 'linear'}
              onChange={(v) => setIsDbScale(v === 'db')}
              cols={2}
              ariaLabel="PSD vertical scale"
            />

            {signalType !== 'white_noise' && (
              <ParamSlider
                id="s6-psd-freq"
                label={signalType === 'low_freq_noise' ? 'Cutoff' : 'Tone'}
                symbol={signalType === 'low_freq_noise' ? 'fc' : 'f₀'}
                min={10}
                max={signalType === 'low_freq_noise' ? 200 : 350}
                step={5}
                value={activeFrequency}
                onChange={(v) => {
                  setSelectedPresetId('');
                  setFrequency(v);
                }}
                displayValue={`${activeFrequency.toFixed(0)} Hz`}
              />
            )}

            <ParamSlider
              id="s6-psd-noise"
              label="Noise Std Dev"
              symbol="σ"
              min={0.05}
              max={2.0}
              step={0.05}
              value={noiseLevel}
              onChange={(v) => {
                setSelectedPresetId('');
                setNoiseLevel(v);
              }}
              displayValue={`${noiseLevel.toFixed(2)} V`}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection isOpen={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            <div className="space-y-1.5">
              <label htmlFor="s6-psd-preset" className="font-sans text-[12.5px] font-semibold text-[#475569] block">
                Presets
              </label>
              <select
                id="s6-psd-preset"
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

            {signalType === 'sine_noise' && (
              <ParamSlider
                id="s6-psd-amp"
                label="Tone Amplitude"
                symbol="A"
                min={0.2}
                max={3.0}
                step={0.1}
                value={amplitude}
                onChange={(v) => {
                  setSelectedPresetId('');
                  setAmplitude(v);
                }}
                displayValue={`${amplitude.toFixed(2)} V`}
              />
            )}

            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                label="Total Power Rₓ(0)"
                value={`${metrics.totalPower.toFixed(2)} V²`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="Peak Freq"
                value={`${metrics.peakFreq} Hz`}
                valueColor="#0D9488"
              />
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[12px] overflow-x-auto">
              <div dangerouslySetInnerHTML={{ __html: wkFormulaHtml }} />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={summaryText}
        formulaHtml={wkFormulaHtml}
        cards={[
          {
            title: 'Wiener–Khinchin Pair',
            text: `Power Spectral Density S_X(f) and autocorrelation R_X(τ) form an exact Fourier transform pair for wide-sense stationary random processes.`,
            dotColor: '#0D9488',
          },
          {
            title: 'Detecting Buried Tones',
            text: `Even when additive noise hides a periodic signal in the time domain, R_X(τ) exposes its repetition and S_X(f) isolates its narrowband spectral peak.`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Area Equals Total Power',
            text: `Integrating S_X(f) across frequency recovers R_X(0) = ${metrics.totalPower.toFixed(2)} V², quantifying total average signal plus noise power.`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );
}
