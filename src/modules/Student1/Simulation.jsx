import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import katex from 'katex';
import {
  Play,
  Pause,
  GitCompareArrows,
  Compass,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Lightbulb,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  TASK1_WAVEFORMS,
  TASK1_FUNCTION_EXAMPLES,
  DEFAULT_FOURIER_PARAMS,
  FOURIER_LIMITS,
  validateFourierParams,
  computeFourierSpectrum,
  computeTimeDomainWaveforms,
} from './fourierMath.js';
import { TimeDomainChart, FrequencySpectrumChart } from './FourierCharts.jsx';
import EpicyclePetalSection from './EpicyclePetalSection.jsx';
import { compileCustomFunction } from '../../utils/waveformParser.js';
import TopicShell from '../../components/platform/TopicShell.jsx';
import { useMoreParametersDrawer } from '../../components/platform/GraphFirstControls.jsx';
import { PlayheadProvider } from '../../components/platform/PlayheadContext.jsx';
import { useWorkspaceNav } from '../../components/platform/WorkspaceNavContext.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ApplicationsView from '../../components/platform/ApplicationsView.jsx';
import { APPLICATIONS_BY_TOPIC } from '../../data/applicationsData.js';

const PARAMETER_PRESETS = [
  {
    id: 'default_square',
    label: 'Square Wave (N=5)',
    params: { ...DEFAULT_FOURIER_PARAMS },
  },
  {
    id: 'gibbs_square',
    label: 'Gibbs Ringing Demo (Square, N=15)',
    params: { waveform: 'square', harmonicsCount: 15, amplitude: 1.5, fundamentalFreq: 2.0 },
  },
  {
    id: 'fundamental_only',
    label: 'Fundamental Sinusoid Only (N=1)',
    params: { waveform: 'square', harmonicsCount: 1, amplitude: 1.0, fundamentalFreq: 2.0 },
  },
  {
    id: 'smooth_triangle',
    label: 'Smooth Triangle (N=5, 1/n² decay)',
    params: { waveform: 'triangle', harmonicsCount: 5, amplitude: 1.5, fundamentalFreq: 2.0 },
  },
  {
    id: 'sawtooth_ramp',
    label: 'Sawtooth Ramp (N=12, all harmonics)',
    params: { waveform: 'sawtooth', harmonicsCount: 12, amplitude: 1.2, fundamentalFreq: 1.5 },
  },
  {
    id: 'half_rectifier',
    label: 'Half-Wave Rectifier (DC + Even)',
    params: { waveform: 'half_rect', harmonicsCount: 8, amplitude: 2.0, fundamentalFreq: 1.5 },
  },
  {
    id: 'pulse_duty',
    label: '25% Duty Cycle Pulse (N=12)',
    params: { waveform: 'pulse', harmonicsCount: 12, amplitude: 2.0, fundamentalFreq: 2.0 },
  },
];

const WAVEFORM_SHORT_LABELS = {
  square: 'Square',
  triangle: 'Triangle',
  sawtooth: 'Sawtooth',
  half_rect: 'Half-Wave',
  full_rect: 'Full-Wave',
  pulse: '25% Pulse',
  custom: 'Custom f(t)',
};

function getHarmonicRuleSummary(waveform) {
  switch (waveform) {
    case 'square':
      return 'Odd harmonics (1/n)';
    case 'triangle':
      return 'Odd only (1/n² decay)';
    case 'sawtooth':
      return 'All integer n (1/n)';
    case 'half_rect':
      return 'DC + f₀ + even 2kf₀';
    case 'full_rect':
      return 'DC + even 2kf₀';
    case 'pulse':
      return 'Sinc nulls at 4kf₀';
    default:
      return 'Full DFT decomposition';
  }
}

function buildDynamicFormulaTex(params, spectrumData) {
  const N = params.harmonicsCount;
  const A = params.amplitude.toFixed(1);
  const f0 = params.fundamentalFreq.toFixed(1);

  switch (params.waveform) {
    case 'square':
      return `x_{${N}}(t) = \\sum_{m=1}^{${N}} \\frac{4(${A})}{\\pi(2m-1)}\\sin\\!\\big(2\\pi(2m-1)(${f0})t\\big)`;
    case 'triangle':
      return `x_{${N}}(t) = \\sum_{m=1}^{${N}} \\frac{8(${A})}{\\pi^2(2m-1)^2}(-1)^{m-1}\\sin\\!\\big(2\\pi(2m-1)(${f0})t\\big)`;
    case 'sawtooth':
      return `x_{${N}}(t) = \\sum_{n=1}^{${N}} \\frac{-2(${A})}{\\pi n}\\sin\\!\\big(2\\pi n(${f0})t\\big)`;
    case 'half_rect':
      return `x_{${N}}(t) = \\frac{${A}}{\\pi} + \\frac{${A}}{2}\\sin(2\\pi(${f0})t) - \\sum_{k=1}^{\\lfloor ${N}/2 \\rfloor} \\frac{2(${A})}{\\pi(4k^2-1)}\\cos(4\\pi k(${f0})t)`;
    case 'full_rect':
      return `x_{${N}}(t) = \\frac{2(${A})}{\\pi} - \\sum_{k=1}^{\\lfloor ${N}/2 \\rfloor} \\frac{4(${A})}{\\pi(4k^2-1)}\\cos(4\\pi k(${f0})t)`;
    case 'pulse':
      return `x_{${N}}(t) = 0.25(${A}) + \\sum_{n=1}^{${N}} \\frac{2(${A})}{n\\pi}\\sin\\!\\left(\\frac{n\\pi}{4}\\right)\\cos\\!\\big(2\\pi n(${f0})t\\big)`;
    default:
      return `x_{${N}}(t) = ${spectrumData.a0.toFixed(2)} + \\sum_{n=1}^{${spectrumData.maxActiveOrder}} \\big(a_n\\cos(2\\pi n(${f0})t) + b_n\\sin(2\\pi n(${f0})t)\\big)`;
  }
}

function buildQuickUnderstanding(params, waveformData, spectrumData) {
  const N = params.harmonicsCount;
  const f0 = params.fundamentalFreq.toFixed(1);
  const T0 = (1 / params.fundamentalFreq).toFixed(3);
  const pct = spectrumData.powerRatioPercent.toFixed(1);
  const peak = waveformData.peakApprox.toFixed(2);

  if (N === 1) {
    return `At N = 1, only the fundamental sinusoid at f₀ = ${f0} Hz (period T₀ = ${T0} s) is present, producing a smooth pure tone peaking near ${peak} V. Because no higher harmonics have been added yet, sharp corners, flat plateaus, and steep edges cannot form until you increase N.`;
  }

  switch (params.waveform) {
    case 'square':
      return `Summing ${N} odd harmonics at f₀ = ${f0} Hz captures ${pct}% of the square wave's total power while building flat plateaus and steep transitions. Increasing N sharpens the vertical edges, while the localized ringing near each jump (Gibbs phenomenon, currently ${waveformData.overshootPercent.toFixed(1)}% overshoot) narrows in width without vanishing.`;
    case 'triangle':
      return `Because a triangle wave is continuous with no abrupt jumps, its odd harmonic amplitudes decay rapidly as 1/n². With just ${N} harmonics at f₀ = ${f0} Hz, the series already captures ${pct}% of total signal power and reaches ${peak} V with virtually zero ringing or overshoot.`;
    case 'sawtooth':
      return `Unlike a square wave, a sawtooth ramp lacks half-wave symmetry, so its spectrum includes both odd and even harmonics decaying slowly as 1/n. Combining these ${N} integer harmonics captures ${pct}% of total energy while sculpting the linear ramp and sharp flyback drop once every ${T0} s.`;
    case 'half_rect':
      return `Half-wave rectification clips the negative half-cycle to zero, breaking vertical symmetry and creating a steady DC offset of a₀ = ${spectrumData.a0.toFixed(2)} V alongside the fundamental f₀ = ${f0} Hz and even harmonics (2f₀, 4f₀, …) that flatten the zero-voltage interval.`;
    case 'full_rect':
      return `Full-wave rectification flips every negative half-cycle upward, doubling the effective ripple repetition rate to 2f₀ = ${(2 * params.fundamentalFreq).toFixed(1)} Hz and raising the average DC level to a₀ = ${spectrumData.a0.toFixed(2)} V while cancelling all odd harmonics.`;
    case 'pulse':
      return `A 25% duty-cycle pulse train produces a sinc-shaped spectral envelope across harmonics spaced by f₀ = ${f0} Hz, causing every 4th harmonic (4f₀, 8f₀, …) to vanish completely. These ${N} active harmonics currently capture ${pct}% of signal power around a DC mean of ${spectrumData.a0.toFixed(2)} V.`;
    default:
      return `Decomposing your custom periodic waveform into ${N} Fourier harmonics spaced by f₀ = ${f0} Hz captures ${pct}% of total Parseval power around a DC average of a₀ = ${spectrumData.a0.toFixed(2)} V, reaching a peak synthesized amplitude of ${peak} V across each ${T0} s period.`;
  }
}

/**
 * Section 1.1 — Fourier Series & Discrete Spectrum
 */
export default function Simulation({ isExpanded = false, onToggleExpand }) {
  const { showParameters = true } = useWorkspaceNav();
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeSubTab, setActiveSubTab] = useState('waveforms');

  const [params, setParams] = useState(DEFAULT_FOURIER_PARAMS);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showHarmonics, setShowHarmonics] = useState(false);
  const [spectrumMode, setSpectrumMode] = useState('linear');
  const [selectedPresetId, setSelectedPresetId] = useState('default_square');

  const [syncZoom, setSyncZoom] = useState(false);
  const [syncedView, setSyncedView] = useState({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
  const [timeView, setTimeView] = useState({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
  const [specView, setSpecView] = useState({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
  const [waveformAutoFit, setWaveformAutoFit] = useState(false);
  const [fullscreenCard, setFullscreenCard] = useState(null);
  const [resetSignal, setResetSignal] = useState(0);

  const epicycleResetRef = useRef(null);
  const [epicycleBannerMeta, setEpicycleBannerMeta] = useState(null);

  const [compareEnabled, setCompareEnabled] = useState(false);
  const [compareKind, setCompareKind] = useState('harmonics');
  const [compareN, setCompareN] = useState(1);
  const [compareWaveform, setCompareWaveform] = useState('triangle');

  const { isDrawerOpen, toggleDrawer } = useMoreParametersDrawer();

  useEffect(() => {
    if (!fullscreenCard) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setFullscreenCard(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenCard]);

  const customCompileResult = useMemo(
    () => compileCustomFunction(params.customExpr),
    [params.customExpr]
  );
  const lastValidCompiledRef = useRef(
    compileCustomFunction(DEFAULT_FOURIER_PARAMS.customExpr)
  );
  if (customCompileResult.ok) {
    lastValidCompiledRef.current = customCompileResult;
  }
  const activeCompiledCustom = customCompileResult.ok
    ? customCompileResult
    : lastValidCompiledRef.current;

  useEffect(() => {
    if (!isAnimating) return undefined;
    const intervalMs = Math.max(180, Math.round(450 / (speed || 1)));
    const timer = window.setInterval(() => {
      setParams((prev) => {
        const nextN =
          prev.harmonicsCount >= FOURIER_LIMITS.harmonicsCount.max
            ? 1
            : prev.harmonicsCount + 1;
        return { ...prev, harmonicsCount: nextN };
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isAnimating, speed]);

  const updateParam = useCallback((key, value) => {
    if (key === 'harmonicsCount') setIsAnimating(false);
    setSelectedPresetId('');
    setParams((prev) => validateFourierParams({ ...prev, [key]: value }));
  }, []);

  const handleApplyPreset = useCallback((presetId) => {
    const found = PARAMETER_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setIsAnimating(false);
    setSelectedPresetId(presetId);
    setParams((prev) => validateFourierParams({ ...prev, ...found.params }));
  }, []);

  const handleLoadFromApplication = useCallback((appPreset) => {
    setIsAnimating(false);
    setSelectedPresetId('');
    setParams((prev) => validateFourierParams({ ...prev, ...appPreset }));
    setActiveSubTab('waveforms');
    setActiveTab('simulation');
  }, []);

  const handleResetParameters = useCallback(() => {
    setIsAnimating(false);
    setIsPlaying(true);
    setSpeed(1);
    setSpectrumMode('linear');
    setShowHarmonics(false);
    setCompareEnabled(false);
    setSelectedPresetId('default_square');
    setParams(DEFAULT_FOURIER_PARAMS);
    setSyncedView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
    setTimeView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
    setSpecView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
    setWaveformAutoFit(false);
    setFullscreenCard(null);
    setResetSignal((n) => n + 1);
  }, []);

  const spectrumData = useMemo(
    () => computeFourierSpectrum(params, activeCompiledCustom),
    [params, activeCompiledCustom]
  );
  const waveformData = useMemo(
    () => computeTimeDomainWaveforms(params, 7, activeCompiledCustom),
    [params, activeCompiledCustom]
  );

  const compareParams = useMemo(() => {
    if (!compareEnabled) return null;
    if (compareKind === 'harmonics') {
      return validateFourierParams({ ...params, harmonicsCount: compareN });
    }
    return validateFourierParams({ ...params, waveform: compareWaveform });
  }, [compareEnabled, compareKind, compareN, compareWaveform, params]);

  const compareSpectrumData = useMemo(
    () => (compareParams ? computeFourierSpectrum(compareParams, activeCompiledCustom) : null),
    [compareParams, activeCompiledCustom]
  );
  const compareWaveformData = useMemo(
    () =>
      compareParams
        ? computeTimeDomainWaveforms(compareParams, 7, activeCompiledCustom)
        : null,
    [compareParams, activeCompiledCustom]
  );

  const compareLabel = useMemo(() => {
    if (!compareParams) return null;
    if (compareKind === 'harmonics') return `Ref (N=${compareParams.harmonicsCount})`;
    const wf = TASK1_WAVEFORMS.find((w) => w.id === compareParams.waveform);
    return `Ref (${wf ? wf.label : compareParams.waveform})`;
  }, [compareParams, compareKind]);

  const seriesFormulaHtml = useMemo(() => {
    const tex = buildDynamicFormulaTex(params, spectrumData);
    return katex.renderToString(tex, { throwOnError: false, displayMode: false });
  }, [params, spectrumData]);

  const quickExplanation = useMemo(
    () => buildQuickUnderstanding(params, waveformData, spectrumData),
    [params, waveformData, spectrumData]
  );

  const presetOptions = useMemo(
    () => [
      ...(selectedPresetId === '' ? [{ value: '', label: 'Custom' }] : []),
      ...PARAMETER_PRESETS.map((p) => ({ value: p.id, label: p.label })),
    ],
    [selectedPresetId]
  );

  const activeTimeView = syncZoom ? syncedView : timeView;
  const setActiveTimeView = syncZoom ? setSyncedView : setTimeView;
  const activeSpecView = syncZoom ? syncedView : specView;
  const setActiveSpecView = syncZoom ? setSyncedView : setSpecView;

  const zoomViewBy = (setter, factor) => {
    setter((prev) => {
      const nextZ = Math.max(1, Math.min(8, Number((prev.zoom * factor).toFixed(2))));
      return nextZ <= 1.02
        ? { zoom: 1, panNorm: 0.5, yPanFrac: 0 }
        : { ...prev, zoom: nextZ };
    });
  };

  const panViewBy = (setter, dir) => {
    setter((prev) => {
      if (prev.zoom <= 1.01) return prev;
      const halfSpan = 0.5 / prev.zoom;
      const step = halfSpan * 0.45 * dir;
      const nextPan = Math.max(halfSpan, Math.min(1 - halfSpan, prev.panNorm + step));
      return { ...prev, panNorm: nextPan };
    });
  };

  const remeasureTag = `${activeSubTab}-${fullscreenCard || 'normal'}`;

  const iconBtnCls =
    'w-7 h-7 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] active:border-[#7C3AED] active:scale-[0.96] disabled:opacity-35 disabled:pointer-events-none text-[#334155] inline-flex items-center justify-center cursor-pointer transition-all duration-150';

  const timeDomainCard = (
    <div
      className={`w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl pt-3.5 px-3.5 pb-4 sm:pt-4 sm:px-4 sm:pb-5 flex flex-col gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
        fullscreenCard === 'time' ? 'flex-1 h-full' : 'h-full'
      }`}
    >
      {/* Compact Header Row: Topic Only on Left, Chart Viewport Controls Only on Right */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <h2 className="font-title text-[16px] font-bold text-[#0F172A] leading-tight">
            Time-Domain Signal x(t)
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeTimeView.zoom > 1.01 && (
            <>
              <button
                type="button"
                onClick={() => panViewBy(setActiveTimeView, -1)}
                title="Pan left"
                aria-label="Pan time chart left"
                className={iconBtnCls}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => panViewBy(setActiveTimeView, 1)}
                title="Pan right"
                aria-label="Pan time chart right"
                className={iconBtnCls}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => zoomViewBy(setActiveTimeView, 1.35)}
            title="Zoom in time signal"
            aria-label="Zoom in time chart"
            className={iconBtnCls}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomViewBy(setActiveTimeView, 1 / 1.35)}
            disabled={activeTimeView.zoom <= 1.01}
            title="Zoom out time signal"
            aria-label="Zoom out time chart"
            className={iconBtnCls}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTimeView({ zoom: 1, panNorm: 0.5, yPanFrac: 0 });
              setWaveformAutoFit((p) => !p);
            }}
            title="Fit signal bounds / Reset zoom"
            className={`px-2 h-7 rounded-lg border font-sans text-[11.5px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.96] ${
              waveformAutoFit
                ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
            }`}
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => setFullscreenCard((p) => (p === 'time' ? null : 'time'))}
            title={fullscreenCard === 'time' ? 'Exit fullscreen' : 'Expand Time-Domain Signal'}
            aria-label={fullscreenCard === 'time' ? 'Shrink Time-Domain Signal' : 'Expand Time-Domain Signal'}
            className={iconBtnCls}
          >
            {fullscreenCard === 'time' ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inset Plot Frame */}
      <div
        className={`w-full border border-[#E5E7EB] rounded-xl bg-[#F8F9FC] p-1.5 sm:p-2 overflow-hidden flex flex-col shrink-0 ${
          fullscreenCard === 'time'
            ? 'flex-1 min-h-[320px]'
            : 'h-[320px] sm:h-[355px] lg:h-[390px]'
        }`}
      >
        <TimeDomainChart
          waveformData={waveformData}
          compareWaveformData={compareWaveformData}
          compareLabel={compareLabel}
          amplitude={params.amplitude}
          harmonicsCount={params.harmonicsCount}
          waveform={params.waveform}
          modulationMode={params.modulationMode}
          showHarmonics={showHarmonics}
          syncZoom={syncZoom}
          syncedView={syncedView}
          onSyncedViewChange={setSyncedView}
          viewState={activeTimeView}
          onViewStateChange={setActiveTimeView}
          resetSignal={resetSignal}
          barePlot
          externalAutoFit={waveformAutoFit}
          isBoxFullscreen={fullscreenCard === 'time'}
          remeasureKey={remeasureTag}
        />
      </div>

      {/* Compact Bottom Legend Row */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12px] font-medium text-[#334155] mt-auto pt-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
          <span>Synthesized xₙ(t) (N={params.harmonicsCount})</span>
        </span>
        {params.modulationMode === 'none' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#0D9488] inline-block" />
            <span>Ideal target x(t)</span>
          </span>
        )}
        {compareLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#0D9488] inline-block" />
            <span>{compareLabel}</span>
          </span>
        )}
      </div>
    </div>
  );

  const spectrumCard = (
    <div
      className={`w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl pt-3.5 px-3.5 pb-4 sm:pt-4 sm:px-4 sm:pb-5 flex flex-col gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
        fullscreenCard === 'spectrum' ? 'flex-1 h-full' : 'h-full'
      }`}
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <h2 className="font-title text-[16px] font-bold text-[#0F172A] leading-tight">
            Frequency Spectrum |cₙ|
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => zoomViewBy(setActiveSpecView, 1.35)}
            title="Zoom in spectrum"
            aria-label="Zoom in frequency spectrum"
            className={iconBtnCls}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomViewBy(setActiveSpecView, 1 / 1.35)}
            disabled={activeSpecView.zoom <= 1.01}
            title="Zoom out spectrum"
            aria-label="Zoom out frequency spectrum"
            className={iconBtnCls}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreenCard((p) => (p === 'spectrum' ? null : 'spectrum'))}
            title={fullscreenCard === 'spectrum' ? 'Exit fullscreen' : 'Expand Frequency Spectrum'}
            aria-label={fullscreenCard === 'spectrum' ? 'Shrink Frequency Spectrum' : 'Expand Frequency Spectrum'}
            className={iconBtnCls}
          >
            {fullscreenCard === 'spectrum' ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inset Plot Frame */}
      <div
        className={`w-full border border-[#E5E7EB] rounded-xl bg-[#F8F9FC] p-1.5 sm:p-2 overflow-hidden flex flex-col shrink-0 ${
          fullscreenCard === 'spectrum'
            ? 'flex-1 min-h-[320px]'
            : 'h-[320px] sm:h-[355px] lg:h-[390px]'
        }`}
      >
        <FrequencySpectrumChart
          spectrumData={spectrumData}
          compareSpectrumData={compareSpectrumData}
          compareLabel={compareLabel}
          mode={spectrumMode}
          syncZoom={syncZoom}
          syncedView={syncedView}
          onSyncedViewChange={setSyncedView}
          viewState={activeSpecView}
          onViewStateChange={setActiveSpecView}
          resetSignal={resetSignal}
          barePlot
          externalAutoFit={waveformAutoFit}
          isBoxFullscreen={fullscreenCard === 'spectrum'}
          remeasureKey={remeasureTag}
        />
      </div>

      {/* Compact 3-Column Interpretive Footer */}
      <div className="grid grid-cols-3 gap-2.5 mt-auto pt-2">
        <div className="min-w-0">
          <div className="font-sans text-[12px] font-semibold text-[#0D9488]">
            Spacing Δf = f₀
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B] leading-snug">
            Multiples of {params.fundamentalFreq.toFixed(1)} Hz
          </div>
        </div>
        <div className="min-w-0">
          <div className="font-sans text-[12px] font-semibold text-[#7C3AED]">
            Harmonic Roll-Off
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B] leading-snug">
            {getHarmonicRuleSummary(params.waveform)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="font-sans text-[12px] font-semibold text-[#0284C7]">
            Parseval Energy
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B] leading-snug">
            {spectrumData.powerRatioPercent.toFixed(1)}% in {params.harmonicsCount} term
            {params.harmonicsCount === 1 ? '' : 's'}
          </div>
        </div>
      </div>
    </div>
  );

  const waveformSimulationContent = (
    <PlayheadProvider isPlaying={isPlaying} speed={speed}>
      <div className="w-full flex flex-col gap-5">
        {fullscreenCard &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              style={{ background: '#F8F9FC' }}
              className="fixed inset-0 z-[9999] w-screen h-screen p-4 flex flex-col text-[#0F172A]"
              data-chart-fullscreen="true"
              role="dialog"
              aria-modal="true"
              aria-label="Waveform or Spectrum Fullscreen"
            >
              {fullscreenCard === 'time' ? timeDomainCard : spectrumCard}
            </div>,
            document.body
          )}

        {/* Main Row: Equal-Height Graphs Pair First on All Screen Sizes, Compact Parameters on Right on Desktop */}
        <div
          className={
            showParameters
              ? 'w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_225px] xl:grid-cols-[minmax(0,1fr)_238px] gap-3.5 items-start'
              : 'w-full grid grid-cols-1 gap-3.5 items-start'
          }
        >
          {/* 1. Graphs Pair (Always First on All Screen Sizes, Identical Box Height) */}
          <div className="min-w-0 w-full order-1 grid grid-cols-1 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] gap-3.5 items-stretch content-start sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5">
            <div className="min-w-0 flex">
              {fullscreenCard === 'time' ? (
                <div className="w-full h-full min-h-[420px] rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF]" aria-hidden="true" />
              ) : (
                timeDomainCard
              )}
            </div>

            <div className="min-w-0 flex">
              {fullscreenCard === 'spectrum' ? (
                <div className="w-full h-full min-h-[420px] rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF]" aria-hidden="true" />
              ) : (
                spectrumCard
              )}
            </div>
          </div>

          {/* 2. Parameter Controls Card (Always After Graphs on Mobile/Tablet, Right Column on Desktop) */}
          {showParameters && (
          <aside
            aria-label="Fourier Parameters"
            className="min-w-0 w-full order-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 space-y-3.5 text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.03)] sim-scroll-pane max-h-[70vh] lg:max-h-[calc(100vh-152px)] overflow-y-auto"
          >
            {/* Waveform Type 2-Column Grid */}
            <div className="space-y-2">
              <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
                Waveform Shape
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {TASK1_WAVEFORMS.map((wf) => {
                  const isActive = params.waveform === wf.id;
                  return (
                    <button
                      key={wf.id}
                      type="button"
                      onClick={() => updateParam('waveform', wf.id)}
                      className={`px-2.5 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold text-left truncate transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                        isActive
                          ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                      }`}
                    >
                      {WAVEFORM_SHORT_LABELS[wf.id] || wf.label}
                    </button>
                  );
                })}
              </div>

              {params.waveform === 'custom' && (
                <div className="space-y-2 pt-2">
                  <div className="flex justify-between items-center text-[12px]">
                    <span className="font-sans font-medium text-[#475569]">Expression x(t) =</span>
                    <span
                      className={
                        customCompileResult.ok
                          ? 'font-mono text-[#047857] font-semibold'
                          : 'font-mono text-[#DC2626] font-semibold'
                      }
                    >
                      {customCompileResult.ok ? 'Valid' : 'Syntax Error'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={params.customExpr}
                    onChange={(e) => updateParam('customExpr', e.target.value)}
                    spellCheck={false}
                    aria-label="Custom waveform mathematical expression"
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-[13px] font-mono text-[#0F172A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  />
                  <select
                    value=""
                    aria-label="Load example custom expression"
                    onChange={(e) => e.target.value && updateParam('customExpr', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[12.5px] text-[#334155] cursor-pointer"
                  >
                    <option value="">Load example expression...</option>
                    {TASK1_FUNCTION_EXAMPLES.map((ex) => (
                      <option key={ex.label} value={ex.expr}>
                        {ex.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Signal Parameters */}
            <div className="border-t border-[#F1F5F9] pt-3.5 space-y-3.5">
              <h3 className="font-title text-[15.5px] font-bold text-[#0F172A]">
                Signal Parameters
              </h3>

              {/* Harmonics N */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="fourier-n"
                    className="font-sans text-[13px] font-medium text-[#1E293B]"
                  >
                    Harmonics <span className="text-[#7C3AED] font-semibold">N</span>
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12.5px] font-bold text-[#6D28D9] tabular-nums">
                    {params.harmonicsCount}
                  </span>
                </div>
                <input
                  id="fourier-n"
                  type="range"
                  min={FOURIER_LIMITS.harmonicsCount.min}
                  max={FOURIER_LIMITS.harmonicsCount.max}
                  step={FOURIER_LIMITS.harmonicsCount.step}
                  value={params.harmonicsCount}
                  onChange={(e) => updateParam('harmonicsCount', Math.round(Number(e.target.value)))}
                  className="w-full cursor-pointer"
                />
              </div>

              {/* Fundamental f0 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="fourier-f0"
                    className="font-sans text-[13px] font-medium text-[#1E293B]"
                  >
                    Fundamental <span className="text-[#7C3AED] font-semibold">f₀</span>
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12.5px] font-bold text-[#6D28D9] tabular-nums">
                    {params.fundamentalFreq.toFixed(1)} Hz
                  </span>
                </div>
                <input
                  id="fourier-f0"
                  type="range"
                  min={FOURIER_LIMITS.fundamentalFreq.min}
                  max={FOURIER_LIMITS.fundamentalFreq.max}
                  step={FOURIER_LIMITS.fundamentalFreq.step}
                  value={params.fundamentalFreq}
                  onChange={(e) => updateParam('fundamentalFreq', Number(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>

              {/* Amplitude A */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="fourier-amp"
                    className="font-sans text-[13px] font-medium text-[#1E293B]"
                  >
                    Amplitude <span className="text-[#7C3AED] font-semibold">A</span>
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-[#F5F3FF] border border-[#DDD6FE] font-mono text-[12.5px] font-bold text-[#6D28D9] tabular-nums">
                    {params.amplitude.toFixed(1)} V
                  </span>
                </div>
                <input
                  id="fourier-amp"
                  type="range"
                  min={FOURIER_LIMITS.amplitude.min}
                  max={FOURIER_LIMITS.amplitude.max}
                  step={FOURIER_LIMITS.amplitude.step}
                  value={params.amplitude}
                  onChange={(e) => updateParam('amplitude', parseFloat(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>
            </div>

            {/* Playback & Analysis Controls (moved from graph box) */}
            <div className="border-t border-[#F1F5F9] pt-3 space-y-2">
              <h3 className="font-title text-[15px] font-bold text-[#0F172A]">
                Playback &amp; Overlays
              </h3>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                      isPlaying
                        ? 'bg-[#F5F3FF] text-[#6D28D9]'
                        : 'text-[#334155] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                    }`}
                  >
                    {isPlaying ? <Pause className="w-3 h-3 shrink-0" /> : <Play className="w-3 h-3 shrink-0" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <select
                    aria-label="Sweep speed"
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="border-l border-[#E2E8F0] px-1.5 py-1.5 font-mono text-[11.5px] font-semibold text-[#334155] bg-[#FFFFFF] hover:bg-[#F5F3FF] hover:text-[#6D28D9] cursor-pointer focus:outline-none"
                  >
                    {[0.5, 1, 1.5, 2].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}×
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAnimating((p) => !p)}
                  aria-pressed={isAnimating}
                  title="Sweep harmonic count N from 1 to 25"
                  className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                    isAnimating
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                  }`}
                >
                  <span>{isAnimating ? 'Sweeping…' : 'Sweep N'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowHarmonics((p) => !p)}
                  aria-pressed={showHarmonics}
                  className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                    showHarmonics
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                  }`}
                >
                  <span>Harmonics</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCompareEnabled((p) => !p)}
                  aria-pressed={compareEnabled}
                  className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border font-sans text-[12px] font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                    compareEnabled
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE]'
                  }`}
                >
                  <GitCompareArrows className="w-3.5 h-3.5 shrink-0" />
                  <span>Compare</span>
                </button>
              </div>

              {compareEnabled && (
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-2">
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-0.5">
                    <button
                      type="button"
                      onClick={() => setCompareKind('harmonics')}
                      className={`px-2 py-1 rounded-md font-sans text-[11.5px] font-semibold transition-all cursor-pointer ${
                        compareKind === 'harmonics'
                          ? 'bg-[#F5F3FF] text-[#6D28D9]'
                          : 'text-[#475569] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                      }`}
                    >
                      Compare N
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareKind('waveform')}
                      className={`px-2 py-1 rounded-md font-sans text-[11.5px] font-semibold transition-all cursor-pointer ${
                        compareKind === 'waveform'
                          ? 'bg-[#F5F3FF] text-[#6D28D9]'
                          : 'text-[#475569] hover:bg-[#F5F3FF] hover:text-[#6D28D9]'
                      }`}
                    >
                      Waveform
                    </button>
                  </div>

                  {compareKind === 'harmonics' ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-sans font-medium text-[#475569]">Ref N</span>
                        <span className="font-mono font-bold text-[#6D28D9] tabular-nums">
                          {compareN}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={FOURIER_LIMITS.harmonicsCount.min}
                        max={FOURIER_LIMITS.harmonicsCount.max}
                        step={1}
                        value={compareN}
                        onChange={(e) => setCompareN(parseInt(e.target.value, 10))}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  ) : (
                    <select
                      value={compareWaveform}
                      aria-label="Comparison waveform"
                      onChange={(e) => setCompareWaveform(e.target.value)}
                      className="w-full px-2 py-1 rounded-lg bg-[#FFFFFF] border border-[#CBD5E1] font-sans text-[12px] text-[#0F172A] cursor-pointer"
                    >
                      {TASK1_WAVEFORMS.filter((w) => w.id !== 'custom').map((wf) => (
                        <option key={wf.id} value={wf.id}>
                          {wf.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {compareSpectrumData && compareWaveformData && (
                    <div className="font-mono text-[11.5px] font-semibold text-[#6D28D9] tabular-nums text-right">
                      {`${spectrumData.powerRatioPercent.toFixed(1)}% vs ${compareSpectrumData.powerRatioPercent.toFixed(1)}%`}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Collapsible More Parameters */}
            <div className="pt-3 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={toggleDrawer}
                aria-expanded={isDrawerOpen}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg font-sans text-[13.5px] font-semibold text-[#334155] hover:bg-[#F5F3FF] hover:text-[#6D28D9] active:bg-[#EDE9FE] transition-all duration-150 cursor-pointer text-left"
              >
                <span>More parameters</span>
                {isDrawerOpen ? (
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#64748B]" />
                ) : (
                  <ChevronRight className="w-4 h-4 shrink-0 text-[#64748B]" />
                )}
              </button>

              {isDrawerOpen && (
                <div className="pt-3.5 space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fourier-preset-select"
                      className="font-sans text-[12.5px] font-semibold text-[#475569] block"
                    >
                      Classroom Presets
                    </label>
                    <select
                      id="fourier-preset-select"
                      value={selectedPresetId}
                      onChange={(e) => handleApplyPreset(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] font-medium text-[#0F172A] cursor-pointer"
                    >
                      {presetOptions.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="spectrum-scale-select"
                      className="font-sans text-[12.5px] font-semibold text-[#475569] block"
                    >
                      Spectrum Scale
                    </label>
                    <select
                      id="spectrum-scale-select"
                      value={spectrumMode}
                      onChange={(e) => setSpectrumMode(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                    >
                      <option value="linear">Linear Magnitude (V)</option>
                      <option value="relative">Normalized Ratio (c_n / c₁)</option>
                      <option value="db">Logarithmic (dB)</option>
                      <option value="power">Power Spectrum (W)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 font-sans text-[13px] font-medium text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncZoom}
                        onChange={(e) => setSyncZoom(e.target.checked)}
                        className="accent-[#7C3AED] w-3.5 h-3.5 rounded cursor-pointer"
                      />
                      <span>Sync Zoom</span>
                    </label>

                    <label className="inline-flex items-center gap-2 font-sans text-[13px] font-medium text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={waveformAutoFit}
                        onChange={(e) => setWaveformAutoFit(e.target.checked)}
                        className="accent-[#7C3AED] w-3.5 h-3.5 rounded cursor-pointer"
                      />
                      <span>Auto-Fit Y</span>
                    </label>
                  </div>

                  <div className="pt-2 border-t border-[#F1F5F9] space-y-1.5">
                    <div className="font-sans text-[12px] font-semibold text-[#64748B]">
                      Fourier Expansion
                    </div>
                    <div
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] overflow-x-auto text-[12.5px] text-[#0F172A]"
                      dangerouslySetInnerHTML={{ __html: seriesFormulaHtml }}
                    />
                  </div>
                </div>
              )}
            </div>
          </aside>
          )}
        </div>

        {/* Compact Boxed Explanation Section */}
        <section
          aria-label="What is happening?"
          className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3.5 border-b border-[#F1F5F9]">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="font-title text-[17px] font-bold text-[#0F172A]">
                  What is happening?
                </h3>
                <p className="font-sans text-[13.5px] sm:text-[14px] font-normal text-[#1E293B] leading-[1.55] max-w-4xl">
                  {quickExplanation}
                </p>
              </div>
            </div>

            <div
              className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2 text-[13.5px] font-medium overflow-x-auto text-[#0F172A] shrink-0 max-w-full"
              dangerouslySetInnerHTML={{ __html: seriesFormulaHtml }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1">
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#7C3AED]" />
                <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                  1. Time-Domain Synthesis
                </h4>
              </div>
              <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
                Summing {params.harmonicsCount} harmonic{params.harmonicsCount === 1 ? '' : 's'} at f₀ = {params.fundamentalFreq.toFixed(1)} Hz builds a {(1 / params.fundamentalFreq).toFixed(3)} s cycle peaking near {waveformData.peakApprox.toFixed(2)} V
                {waveformData.overshootPercent > 0.5
                  ? ` with ${waveformData.overshootPercent.toFixed(1)}% Gibbs overshoot at jumps.`
                  : ' with smooth convergence.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1">
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                  2. Discrete Harmonic Spectrum
                </h4>
              </div>
              <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
                Energy sits at multiples n·f₀ plus DC a₀ = {spectrumData.a0.toFixed(2)} V ({getHarmonicRuleSummary(params.waveform).toLowerCase()}). Jumps decay as 1/n; continuous corners decay as 1/n².
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-1">
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
                <h4 className="font-title text-[13.5px] font-bold text-[#0F172A]">
                  3. Parseval Energy
                </h4>
              </div>
              <p className="font-sans text-[13px] text-[#334155] leading-[1.5]">
                These {params.harmonicsCount} active term{params.harmonicsCount === 1 ? '' : 's'} capture {spectrumData.powerRatioPercent.toFixed(1)}% of total signal power; higher terms sharpen edges and reduce RMS error.
              </p>
            </div>
          </div>
        </section>
      </div>
    </PlayheadProvider>
  );

  const registerEpicycleReset = useCallback((fn) => {
    epicycleResetRef.current = fn;
  }, []);

  const simulationContent = (
    <>
      <div className={activeSubTab === 'waveforms' ? 'w-full' : 'hidden'}>
        {waveformSimulationContent}
      </div>
      <div className={activeSubTab === 'epicycles' ? 'w-full' : 'hidden'}>
        <EpicyclePetalSection
          topicTitle="Epicycles"
          onBannerMetaChange={setEpicycleBannerMeta}
          onRegisterReset={registerEpicycleReset}
        />
      </div>
    </>
  );

  const sectionTitle = 'Fourier Series';

  const sectionDescription =
    'Explore periodic Fourier waveforms, discrete harmonic spectra, and rotating epicycle geometry.';

  const handleTabChange = useCallback((nextTab) => {
    if (nextTab === 'simulation') {
      setActiveSubTab('waveforms');
    }
    setActiveTab(nextTab);
  }, []);

  const extraSimTab = useMemo(
    () => ({
      id: 'epicycles',
      label: 'Epicycles',
      Icon: Compass,
      isActive: activeSubTab === 'epicycles',
      onSelect: () => {
        setActiveSubTab('epicycles');
        setActiveTab('simulation');
      },
    }),
    [activeSubTab]
  );

  const activeWaveformLabel =
    TASK1_WAVEFORMS.find((w) => w.id === params.waveform)?.label || 'Signal';

  const waveformBannerMeta = useMemo(
    () => ({
      inlineMeta: `${activeWaveformLabel} (N = ${params.harmonicsCount}) · f₀ = ${params.fundamentalFreq.toFixed(1)} Hz`,
      metrics: [
        {
          label: 'Period T₀',
          value: `${(1 / params.fundamentalFreq).toFixed(3)} s`,
          sub: `f₀ = ${params.fundamentalFreq.toFixed(1)} Hz`,
          valueColor: '#0F172A',
        },
        {
          label: 'DC Offset a₀',
          value: `${spectrumData.a0.toFixed(2)} V`,
          sub: `A = ${params.amplitude.toFixed(1)} V`,
          valueColor: '#0F172A',
        },
        {
          label: 'Parseval Power',
          value: `${spectrumData.powerRatioPercent.toFixed(1)}%`,
          sub: `${params.harmonicsCount} harmonic${params.harmonicsCount === 1 ? '' : 's'}`,
          valueColor: '#7C3AED',
        },
        {
          label: waveformData.overshootPercent > 0.5 ? 'Peak / Gibbs' : 'Peak Signal',
          value: `${waveformData.peakApprox.toFixed(2)} V`,
          sub:
            waveformData.overshootPercent > 0.5
              ? `+${waveformData.overshootPercent.toFixed(1)}% overshoot`
              : 'Smooth envelope',
          valueColor: '#0D9488',
        },
      ],
    }),
    [activeWaveformLabel, params, spectrumData, waveformData]
  );

  const activeBannerMeta =
    activeSubTab === 'epicycles' && epicycleBannerMeta ? epicycleBannerMeta : waveformBannerMeta;

  const handleAcademicReset = useCallback(() => {
    if (activeSubTab === 'epicycles' && epicycleResetRef.current) {
      epicycleResetRef.current();
    } else {
      handleResetParameters();
    }
  }, [activeSubTab, handleResetParameters]);

  const fourierLiveInsight =
    activeSubTab === 'epicycles'
      ? 'Rotating Fourier vectors sum tip-to-tail to trace closed orbital and petal geometries.'
      : quickExplanation ||
        `Summing N = ${params.harmonicsCount} harmonics at f₀ = ${params.fundamentalFreq.toFixed(1)} Hz.`;

  return (
    <TopicShell
      moduleLabel="Module 1 · Section 1.1"
      title={sectionTitle}
      description={sectionDescription}
      liveInsight={fourierLiveInsight}
      layoutStyle="academic"
      topicInlineMeta={activeBannerMeta.inlineMeta}
      bannerMetrics={activeBannerMeta.metrics}
      onAcademicReset={handleAcademicReset}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      extraSimTab={extraSimTab}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="1.1" />}
      applicationsContent={
        <ApplicationsView
          {...APPLICATIONS_BY_TOPIC['1.1']}
          onLoadPreset={handleLoadFromApplication}
        />
      }
    />
  );
}
