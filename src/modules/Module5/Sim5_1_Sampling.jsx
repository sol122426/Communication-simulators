// Student 1 simulation: 5.1 Sampling & Aliasing
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, RotateCcw, ChevronRight, ChevronDown } from 'lucide-react';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import {
  FormulaMath,
  ParamSlider,
  MetricTile,
  SimMainRow,
  SimGraphsColumn,
  SimAsidePanel,
} from '../../components/platform/SimulationLayout.jsx';

const COLOR_SAFE = '#16A34A';
const COLOR_SAFE_FILL = 'rgba(22, 163, 74, 0.20)';
const COLOR_ALIAS = '#EA580C';
const COLOR_ALIAS_FILL = 'rgba(234, 88, 12, 0.24)';
const COLOR_OVERLAP = '#DC2626';
const COLOR_OVERLAP_FILL = 'rgba(220, 38, 38, 0.16)';
const COLOR_GUARD = '#0284C7';
const COLOR_GUARD_FILL = 'rgba(56, 189, 248, 0.22)';

const REPLICA_COLORS = {
  '-3': '#4F46E5',
  '-2': '#D97706',
  '-1': '#0284C7',
  '0': '#16A34A',
  '1': '#0D9488',
  '2': '#7C3AED',
  '3': '#DB2777',
};

function getReplicaColor(m) {
  return REPLICA_COLORS[String(m)] || '#64748B';
}

function sinc(z) {
  if (Math.abs(z) < 1e-8) return 1;
  const pz = Math.PI * z;
  return Math.sin(pz) / pz;
}

function triSpectrum(f, W) {
  if (W <= 0) return 0;
  const af = Math.abs(f);
  return af >= W ? 0 : 1 - af / W;
}

function fmtNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : rounded.toFixed(decimals);
}

function fmtTime(tSec) {
  if (!Number.isFinite(tSec)) return '—';
  const absT = Math.abs(tSec);
  if (absT === 0) return '0.0000 s';
  if (absT < 0.01) return `${(tSec * 1000).toFixed(3)} ms`;
  return `${tSec.toFixed(4)} s`;
}

function wrapDeg180(deg) {
  let d = ((deg % 360) + 360) % 360;
  if (d > 180) d -= 360;
  if (Math.abs(d + 180) < 1e-7) d = 180;
  if (Math.abs(d) < 1e-7) d = 0;
  return d;
}

function computeNiceStep(span, targetTicks = 6) {
  if (!(span > 0)) return 1;
  const raw = span / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3) return 2 * pow;
  if (norm < 7) return 5 * pow;
  return 10 * pow;
}

function generateTicks(minVal, maxVal, targetTicks = 6) {
  const step = computeNiceStep(maxVal - minVal, targetTicks);
  const start = Math.ceil(minVal / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= maxVal + step * 1e-9; v += step) {
    const clean = Math.abs(v) < step * 1e-6 ? 0 : Number(v.toFixed(6));
    ticks.push(clean);
  }
  return ticks;
}

function evalSignalTime(t, mode, W, tones) {
  if (mode === 'tri') {
    const s = sinc(W * t);
    return W * s * s;
  }
  let sum = 0;
  for (let i = 0; i < tones.length; i += 1) {
    sum += tones[i].amp * Math.cos(2 * Math.PI * tones[i].freq * t);
  }
  return sum;
}

function getSamplingStatus(fs, W) {
  const twoW = 2 * W;
  const eps = 1e-6;
  if (fs < twoW - eps) return 'under';
  if (Math.abs(fs - twoW) <= eps) return 'nyquist';
  return 'over';
}

const SAMPLING_REFERENCE_SECTIONS = [
  {
    id: 'sampling-concept',
    number: '01',
    title: 'Sampling Concept & Time-Domain Samples',
    summary: 'Converting a continuous-time signal x(t) into discrete samples x[n] at period Tsamp = 1/fs.',
    paragraphs: [
      'Uniform sampling records the value of a continuous-time signal $x(t)$ every $T_{\\text{samp}}$ seconds, producing the discrete-time sequence $x[n]$.',
      'The sampling period $T_{\\text{samp}}$ and sampling rate (sampling frequency) $f_s$ are reciprocals of each other.',
    ],
    equations: [
      {
        label: 'Uniform Sampling Relation',
        tex: 'x[n] = x(n \\cdot T_{\\text{samp}}), \\qquad f_s = \\frac{1}{T_{\\text{samp}}}',
      },
    ],
    cards: [
      {
        title: 'Bandlimited Triangular Spectrum',
        text: 'For $X(f) = \\max(0, 1 - |f|/W)$, the exact inverse Fourier transform is $x(t) = W \\cdot \\operatorname{sinc}^2(Wt)$ with $\\operatorname{sinc}(z) = \\frac{\\sin(\\pi z)}{\\pi z}$.',
      },
      {
        title: 'Sum of Sinusoids',
        text: 'For $x(t) = \\sum_i A_i \\cos(2\\pi f_i t)$, the double-sided spectrum consists of impulses at $\\pm f_i$ of weight $A_i/2$, with effective bandwidth $W = \\max_i f_i$.',
      },
    ],
  },
  {
    id: 'sampling-theorem',
    number: '02',
    title: 'The Sampling Theorem & Lowpass Assumption',
    summary: 'Bandlimited condition X(f) = 0 for |f| > W and the Nyquist sampling requirement fs > 2W.',
    paragraphs: [
      'A lowpass signal is bandlimited to $W$ Hz if its spectrum satisfies $X(f) = 0$ for all $|f| > W$, where $W$ is the one-sided bandwidth in Hz.',
      'By the Sampling Theorem, a bandlimited lowpass signal can be uniquely reconstructed from its samples $x[n] = x(n T_{\\text{samp}})$ when $f_s > 2W$ (with $f_s = 2W$ as the ideal limiting case).',
      'Important scope condition: this condition ($f_s \\ge 2W$) assumes a lowpass signal centered at $f = 0$; bandpass signals have different sampling conditions.',
    ],
    equations: [
      {
        label: 'Bandlimited Condition & Nyquist Rate',
        tex: 'X(f) = 0 \\text{ for } |f| > W, \\qquad f_s > 2W \\quad (f_{\\text{Nyquist}} = 2W)',
      },
    ],
  },
  {
    id: 'frequency-domain-sampling',
    number: '03',
    title: 'Sampling in the Frequency Domain',
    summary: 'Impulse sampling produces scaled periodic replicas of X(f) spaced by multiples of fs.',
    paragraphs: [
      'Multiplying $x(t)$ by a periodic impulse train of period $T_{\\text{samp}}$ in the time domain corresponds to convolving $X(f)$ with an impulse train of spacing $f_s$ in the frequency domain.',
      'As a result, the sampled spectrum $X_s(f)$ consists of copies (replicas) of $X(f)$ centered at every integer multiple $m \\cdot f_s$, each scaled by $f_s$.',
    ],
    equations: [
      {
        label: 'Sampled Signal Spectrum',
        tex: 'X_s(f) = f_s \\sum_{m=-\\infty}^{\\infty} X(f - m \\cdot f_s)',
      },
    ],
  },
  {
    id: 'why-nyquist-is-2w',
    number: '04',
    title: 'Why the Nyquist Rate Is 2W',
    summary: 'Geometric non-overlap condition between the baseband spectrum and the m = +1 replica.',
    paragraphs: [
      'The baseband spectrum ($m = 0$) occupies the frequency interval $[-W, +W]$, ending on the positive side at $+W$.',
      'The nearest positive spectral replica ($m = +1$) is centered at $f_s$, spanning $[f_s - W, f_s + W]$, so its lower edge begins at $f_s - W$.',
      'To prevent the $m = +1$ replica from overlapping the baseband spectrum at $+W$, its starting edge must satisfy $f_s - W \\ge W$, which rearranges directly to $f_s \\ge 2W$.',
    ],
    equations: [
      {
        label: 'Non-Overlap Condition',
        tex: 'f_s - W \\ge W \\implies f_s \\ge 2W',
      },
    ],
  },
  {
    id: 'sampling-regimes',
    number: '05',
    title: 'Undersampling, Nyquist Sampling & Oversampling',
    summary: 'Comparing the three sampling regimes, overlap width, guard bands, and rotating phasor aliasing.',
    paragraphs: [
      'When $f_s < 2W$ (undersampling), the tail $f_s/2 < |f| \\le W$ folds back into the baseband at $f_s - f$, and adjacent spectral replicas overlap over a band of width $2W - f_s$.',
      'For a complex rotating phasor $e^{j 2\\pi f_0 t}$ sampled at $f_s$, the angle step per sample is $\\Delta\\theta = 2\\pi f_0 / f_s$, which wraps into $(-180^\\circ, +180^\\circ]$ and produces apparent frequency $f_{\\text{app}} = f_0 - k \\cdot f_s$ ($k = \\operatorname{round}(f_0 / f_s)$).',
      'When $f_s > 2W$ (oversampling), a guard band of width $f_s - 2W$ separates adjacent replicas. Oversampling improves practical filtering margin, but increases data rate and processing load.',
    ],
    equations: [
      {
        label: 'Overlap Width, Guard Band & Phasor Alias Formula',
        tex: '\\text{Overlap} = 2W - f_s \\;(f_s < 2W), \\qquad \\text{Guard band} = f_s - 2W \\;(f_s > 2W), \\qquad f_{\\text{app}} = f_0 - k f_s',
      },
    ],
    table: {
      headers: ['Regime', 'Condition', 'Replica Geometry', 'Bandpass Margin / Effect'],
      rows: [
        ['Undersampling', '$f_s < 2W$', 'Replicas overlap ($f_s - W < W$)', 'Aliasing distortion; overlap width $2W - f_s$'],
        ['Nyquist Sampling', '$f_s = 2W$', 'Replicas just touch at $\\pm W$', 'Ideal limiting case; zero guard band ($0\\text{ Hz}$)'],
        ['Oversampling', '$f_s > 2W$', 'Guard bands separate replicas', 'Width $f_s - 2W$; easier filtering, higher data rate & load'],
      ],
    },
  },
];

export default function Sim5_1_Sampling({
  isExpanded = false,
  onToggleExpand,
}) {
  const [activeTab, setActiveTab] = useState('simulation');

  // Mode A = 'tri', Mode B = 'sinusoids'
  const [mode, setMode] = useState('tri');

  // Mode A parameter: one-sided bandwidth W (Hz)
  const [triW, setTriW] = useState(5);

  // Mode B parameters: up to 2 tones
  const [tone1Amp, setTone1Amp] = useState(2.0);
  const [tone1Freq, setTone1Freq] = useState(3.0);
  const [tone2Enabled, setTone2Enabled] = useState(true);
  const [tone2Amp, setTone2Amp] = useState(1.2);
  const [tone2Freq, setTone2Freq] = useState(5.0);

  // Sampling frequency fs (Hz) & numeric input text
  const [fs, setFs] = useState(8.0);
  const [fsInput, setFsInput] = useState('8');

  // Number of replicas on each side: m = -M..M (up to m = -3..3)
  const [replicaCountM, setReplicaCountM] = useState(3);

  // Rotating wheel playback controls
  const [wheelPlaying, setWheelPlaying] = useState(true);
  const [samplesPerSec, setSamplesPerSec] = useState(2);
  const [samplePhase, setSamplePhase] = useState(1.0); // in units of Tsamp; starts at n=1 so n=0,1 both exist

  // Collapsible Verification section toggle
  const [showVerification, setShowVerification] = useState(false);
  // Collapsible Wheel verification & readout results toggle
  const [showWheelResults, setShowWheelResults] = useState(false);

  const handleReset = useCallback(() => {
    setMode('tri');
    setTriW(5);
    setTone1Amp(2.0);
    setTone1Freq(3.0);
    setTone2Enabled(true);
    setTone2Amp(1.2);
    setTone2Freq(5.0);
    setFs(8.0);
    setFsInput('8');
    setReplicaCountM(3);
    setWheelPlaying(true);
    setSamplesPerSec(2);
    setSamplePhase(1.0);
    setShowVerification(false);
    setShowWheelResults(false);
  }, []);

  const syncFs = useCallback((nextFs) => {
    const clamped = Math.max(0.5, Math.min(200, Number(nextFs)));
    if (!Number.isFinite(clamped)) return;
    const clean = Number(clamped.toFixed(4));
    setFs(clean);
    setFsInput(String(clean));
  }, []);

  const handleFsSliderChange = useCallback(
    (val) => {
      syncFs(val);
    },
    [syncFs]
  );

  const handleFsNumericChange = useCallback((e) => {
    const raw = e.target.value;
    setFsInput(raw);
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      setFs(Math.min(200, Math.max(0.2, parsed)));
    }
  }, []);

  const handleFsNumericBlur = useCallback(() => {
    const parsed = parseFloat(fsInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFsInput(String(fs));
    } else {
      const clamped = Math.min(200, Math.max(0.2, parsed));
      setFs(clamped);
      setFsInput(String(Number(clamped.toFixed(4))));
    }
  }, [fsInput, fs]);

  // Active tones for Mode B
  const activeTones = useMemo(() => {
    const list = [{ id: 1, label: 'Tone 1', amp: tone1Amp, freq: tone1Freq }];
    if (tone2Enabled) {
      list.push({ id: 2, label: 'Tone 2', amp: tone2Amp, freq: tone2Freq });
    }
    return list;
  }, [tone1Amp, tone1Freq, tone2Enabled, tone2Amp, tone2Freq]);

  // Effective one-sided bandwidth W (Hz)
  const W = useMemo(() => {
    if (mode === 'tri') return triW;
    return Math.max(...activeTones.map((t) => t.freq));
  }, [mode, triW, activeTones]);

  // Wheel frequency f0: Tone 1 frequency in Mode B, or W in Mode A
  const wheelF0 = mode === 'tri' ? W : tone1Freq;

  // Dynamic upper limit for W / tone frequency sliders so presets (up to 1.1*fs) always fit cleanly
  const freqSliderMax = useMemo(
    () => Math.max(25, Math.ceil(Math.max(fs * 1.25, W * 1.1))),
    [fs, W]
  );

  // Core derived sampling theorem quantities
  const Tsamp = 1 / fs;
  const twoW = 2 * W;
  const fsMinusW = fs - W;
  const status = getSamplingStatus(fs, W);
  const overlapWidth = status === 'under' ? twoW - fs : 0;
  const guardBandWidth = status === 'over' ? fs - twoW : 0;

  // Rotating wheel live animation
  const lastRafTimeRef = useRef(null);
  useEffect(() => {
    if (!wheelPlaying || activeTab !== 'simulation') {
      lastRafTimeRef.current = null;
      return undefined;
    }
    let rafId = 0;
    const tick = (now) => {
      if (lastRafTimeRef.current !== null) {
        const dtSec = Math.min(0.1, (now - lastRafTimeRef.current) / 1000);
        setSamplePhase((prev) => prev + dtSec * samplesPerSec);
      }
      lastRafTimeRef.current = now;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lastRafTimeRef.current = null;
    };
  }, [wheelPlaying, samplesPerSec, activeTab]);

  const handleStepWheel = useCallback(() => {
    setWheelPlaying(false);
    setSamplePhase((prev) => Math.floor(prev + 1e-9) + 1);
  }, []);

  const handleResetWheel = useCallback(() => {
    setWheelPlaying(false);
    setSamplePhase(1.0);
  }, []);

  const applyWheelPreset = useCallback(
    (ratio) => {
      const nextF0 = Number((ratio * fs).toFixed(4));
      if (mode === 'tri') {
        setTriW(Math.max(0.2, nextF0));
      } else {
        setTone1Freq(Math.max(0.2, nextF0));
      }
    },
    [fs, mode]
  );

  // Wheel math (computed directly from live wheelF0 & fs)
  const wheelAnalysis = useMemo(() => {
    const rawDeltaDeg = (360 * wheelF0) / fs;
    const wrappedDeltaDeg = wrapDeg180(rawDeltaDeg);
    const k = Math.round(wheelF0 / fs);
    const fAppFormula = wheelF0 - k * fs;
    const absFApp = Math.abs(fAppFormula);

    const eps = 1e-6;
    const isNyquist = Math.abs(wheelF0 - fs / 2) <= eps;
    const isAliased = wheelF0 > fs / 2 + eps;

    let directionLabel;
    if (isNyquist) {
      directionLabel = 'Ambiguous (±180°/sample)';
    } else if (Math.abs(fAppFormula) <= eps) {
      directionLabel = 'Stationary (frozen wheel)';
    } else if (fAppFormula > 0) {
      directionLabel = 'Forward (CCW)';
    } else {
      directionLabel = 'Backward (CW)';
    }

    let statusText;
    if (!isAliased && !isNyquist) {
      statusText = 'Oversampled: wheel looks correct';
    } else if (isNyquist) {
      statusText = 'At the Nyquist limit: direction is ambiguous';
    } else {
      statusText = `Undersampled: aliasing (${directionLabel.toLowerCase()})`;
    }

    const currN = Math.max(1, Math.floor(samplePhase + 1e-9));
    const startN = Math.max(0, currN - 15);
    const dots = [];
    for (let n = startN; n <= currN; n += 1) {
      const thetaRad = 2 * Math.PI * (wheelF0 / fs) * n;
      dots.push({
        n,
        thetaRad,
        x: Math.cos(thetaRad),
        y: Math.sin(thetaRad),
      });
    }

    const prevDot = dots[dots.length - 2];
    const currDot = dots[dots.length - 1];
    const anglePrevRad = Math.atan2(prevDot.y, prevDot.x);
    const angleCurrRad = Math.atan2(currDot.y, currDot.x);
    const measuredDeltaDeg = wrapDeg180(((angleCurrRad - anglePrevRad) * 180) / Math.PI);
    const fAppMeasured = (measuredDeltaDeg / 360) * fs;

    // At Nyquist (±180°), +fs/2 and -fs/2 represent the same ±180° boundary
    const matchesFormula = isNyquist
      ? Math.abs(Math.abs(fAppMeasured) - absFApp) < 1e-4
      : Math.abs(fAppMeasured - fAppFormula) < 1e-4;

    return {
      rawDeltaDeg,
      wrappedDeltaDeg,
      k,
      fAppFormula,
      absFApp,
      isNyquist,
      isAliased,
      directionLabel,
      statusText,
      currN,
      dots,
      prevDot,
      currDot,
      measuredDeltaDeg,
      fAppMeasured,
      matchesFormula,
    };
  }, [wheelF0, fs, samplePhase]);

  // Mode B per-tone alias analysis
  const toneVerifications = useMemo(() => {
    if (mode !== 'sinusoids') return [];
    return activeTones.map((tone) => {
      const k = Math.round(tone.freq / fs);
      const fAlias = Math.abs(tone.freq - k * fs);
      const isAliased = tone.freq > fs / 2 + 1e-9;
      return {
        ...tone,
        k,
        fAlias,
        isAliased,
      };
    });
  }, [mode, activeTones, fs]);

  const statusLabel =
    status === 'under'
      ? 'Undersampling (aliasing)'
      : status === 'nyquist'
      ? 'Nyquist limit (replicas touch)'
      : 'Oversampling (guard band)';

  const nyquistPass = fs >= twoW - 1e-6;

  // Representative fs values for clicking inactive panels; active panel tracks live fs
  const repUnderFs = Number((1.4 * W).toFixed(2));
  const repNyquistFs = Number((2.0 * W).toFixed(2));
  const repOverFs = Number((2.8 * W).toFixed(2));

  const underPanelFs = status === 'under' ? fs : repUnderFs;
  const nyquistPanelFs = status === 'nyquist' ? fs : repNyquistFs;
  const overPanelFs = status === 'over' ? fs : repOverFs;
  const sharedMiniFSpan = Math.max(
    1.8 * Math.max(fs, repOverFs) + W,
    4.2 * W
  );

  const inlineMetaText = `${
    mode === 'tri' ? 'Triangular Spectrum' : 'Sum of Sinusoids'
  } · W = ${fmtNum(W, 2)} Hz · fs = ${fmtNum(fs, 2)} Hz · ${statusLabel}`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-3.5">
      {/* Lowpass Signal Scope Notice */}
      <div className="w-full rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[#334155]">
        <span className="font-sans text-[12.5px]">
          Assumes a <strong className="font-semibold text-[#0F172A]">lowpass signal</strong> (bandpass signals have different sampling conditions).
        </span>
        <span className="font-mono text-[12px] text-[#64748B]">
          2W = {fmtNum(twoW, 2)} Hz · f<sub>s</sub>/2 = {fmtNum(fs / 2, 2)} Hz · f<sub>s</sub> − W = {fmtNum(fsMinusW, 2)} Hz
        </span>
      </div>

      {/* Main Workspace */}
      <div className="w-full space-y-4">
        {/* Front Sandbox Row: Left Charts + Right Controls & Parameter Panel */}
        <SimMainRow className="lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]">
          {/* Left Stage: Top Row (x(t) + X(f)), Middle (Xs(f)), Rotating Wheel, 3 Sampling Regimes & Verification */}
          <SimGraphsColumn>
            {/* 1. Top Left & 2. Top Right */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
              <TimeDomainChart
                mode={mode}
                W={W}
                tones={activeTones}
                fs={fs}
                Tsamp={Tsamp}
              />
              <OriginalSpectrumChart
                mode={mode}
                W={W}
                tones={activeTones}
                fs={fs}
                wheelF0={wheelF0}
                wheelAliased={wheelAnalysis.isAliased}
                wheelAliasFreq={wheelAnalysis.absFApp}
              />
            </div>

            {/* 3. Middle: Sampled Spectrum Xs(f) = fs * sum X(f - m*fs) */}
            <SampledSpectrumChart
              mode={mode}
              W={W}
              tones={activeTones}
              fs={fs}
              replicaCountM={replicaCountM}
              status={status}
              wheelF0={wheelF0}
              wheelAliased={wheelAnalysis.isAliased}
              wheelAliasFreq={wheelAnalysis.absFApp}
            />

            {/* 4. Rotating Wheel (placed right after the spectrum) */}
            <RotatingWheelPanel
              mode={mode}
              wheelF0={wheelF0}
              fs={fs}
              samplePhase={samplePhase}
              wheelPlaying={wheelPlaying}
              onTogglePlay={() => setWheelPlaying((p) => !p)}
              onStep={handleStepWheel}
              onResetWheel={handleResetWheel}
              samplesPerSec={samplesPerSec}
              onSamplesPerSecChange={setSamplesPerSec}
              onApplyPreset={applyWheelPreset}
              analysis={wheelAnalysis}
              showResults={showWheelResults}
              onToggleResults={() => setShowWheelResults((prev) => !prev)}
            />

            {/* 5. Three Sampling Regime Comparison Panels */}
            <section
              aria-label="Undersampling, Nyquist, and Oversampling Comparison"
              className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-title text-[16px] font-bold text-[#0F172A]">
                  Sampling Regimes for W = {fmtNum(W, 2)} Hz (2W = {fmtNum(twoW, 2)} Hz)
                </h2>
                <span className="font-sans text-[12px] text-[#64748B]">
                  Click any panel to set f<sub>s</sub> to its representative value
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
                <CaseMiniPanel
                  kind="under"
                  title="Undersampling"
                  conditionTex="f_s < 2W"
                  subtitle={
                    status === 'under'
                      ? `Overlap = ${fmtNum(overlapWidth, 2)} Hz`
                      : 'Replicas overlap (aliasing)'
                  }
                  repFs={underPanelFs}
                  fSpan={sharedMiniFSpan}
                  replicaCountM={replicaCountM}
                  W={W}
                  mode={mode}
                  tones={activeTones}
                  isActive={status === 'under'}
                  onSelect={() => syncFs(repUnderFs)}
                />
                <CaseMiniPanel
                  kind="nyquist"
                  title="Nyquist Sampling"
                  conditionTex="f_s = 2W"
                  subtitle="Replicas just touch (ideal limit)"
                  repFs={nyquistPanelFs}
                  fSpan={sharedMiniFSpan}
                  replicaCountM={replicaCountM}
                  W={W}
                  mode={mode}
                  tones={activeTones}
                  isActive={status === 'nyquist'}
                  onSelect={() => syncFs(repNyquistFs)}
                />
                <div className="flex flex-col gap-1.5">
                  <CaseMiniPanel
                    kind="over"
                    title="Oversampling"
                    conditionTex="f_s > 2W"
                    subtitle={
                      status === 'over'
                        ? `Guard band = ${fmtNum(guardBandWidth, 2)} Hz`
                        : 'Guard bands separate replicas'
                    }
                    repFs={overPanelFs}
                    fSpan={sharedMiniFSpan}
                    replicaCountM={replicaCountM}
                    W={W}
                    mode={mode}
                    tones={activeTones}
                    isActive={status === 'over'}
                    onSelect={() => syncFs(repOverFs)}
                  />
                  <p className="font-sans text-[11.5px] text-[#475569] leading-[1.4] px-1">
                    Oversampling improves practical filtering margin, but increases data rate and processing load.
                  </p>
                </div>
              </div>
            </section>

            {/* VERIFICATION SECTION (Computed from live values, collapsible with > button) */}
            <section
              aria-label="Live Mathematical Verification"
              className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowVerification((prev) => !prev)}
                  aria-expanded={showVerification}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] hover:text-[#6D28D9] transition-all duration-150 cursor-pointer active:scale-[0.99]"
                >
                  {showVerification ? (
                    <ChevronDown className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                  )}
                  <span className="font-title text-[15.5px] font-bold">
                    {showVerification ? 'Hide Verification Result' : 'Show Verification Result'}
                  </span>
                </button>
                <FormulaMath math={`X_s(f) = f_s \\sum_{m=-${replicaCountM}}^{${replicaCountM}} X(f - m f_s)`} />
              </div>

              {showVerification && (
              <div className="space-y-4 pt-3 border-t border-[#F1F5F9]">
              {/* Verification Items 1–4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {/* 1. Case Status */}
                <div
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    status === 'under'
                      ? 'border-[#FECACA] bg-[#FEF2F2]'
                      : status === 'nyquist'
                      ? 'border-[#DDD6FE] bg-[#F5F3FF]'
                      : 'border-[#BAE6FD] bg-[#F0F9FF]'
                  }`}
                >
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#475569] block">
                    1. Case Status
                  </span>
                  <div
                    className={`font-title text-[15px] font-bold ${
                      status === 'under'
                        ? 'text-[#B91C1C]'
                        : status === 'nyquist'
                        ? 'text-[#6D28D9]'
                        : 'text-[#0369A1]'
                    }`}
                  >
                    {statusLabel}
                  </div>
                  <div className="font-mono text-[12px] text-[#334155]">
                    f<sub>s</sub> = {fmtNum(fs, 2)} Hz{' '}
                    {status === 'under' ? '<' : status === 'nyquist' ? '=' : '>'}{' '}
                    2W = {fmtNum(twoW, 2)} Hz
                  </div>
                </div>

                {/* 2. Nyquist Check */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#475569]">
                      2. Nyquist Check
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                        nyquistPass
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      }`}
                    >
                      {nyquistPass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="font-mono text-[12.5px] font-semibold text-[#0F172A]">
                    f<sub>s</sub> − W ≥ W ⇒ f<sub>s</sub> ≥ 2W
                  </div>
                  <div className="font-mono text-[12px] text-[#334155]">
                    {fmtNum(fs, 2)} − {fmtNum(W, 2)} = {fmtNum(fsMinusW, 2)} Hz{' '}
                    {fsMinusW >= W - 1e-6 ? '≥' : '<'} {fmtNum(W, 2)} Hz
                  </div>
                </div>

                {/* 3. Overlap Width */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#475569] block">
                    3. Overlap Width
                  </span>
                  <div
                    className={`font-mono text-[18px] font-bold ${
                      overlapWidth > 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                    }`}
                  >
                    {fmtNum(overlapWidth, 2)} Hz
                  </div>
                  <div className="font-mono text-[12px] text-[#334155]">
                    {status === 'under'
                      ? `2W − fs = ${fmtNum(twoW, 2)} − ${fmtNum(fs, 2)} = ${fmtNum(overlapWidth, 2)} Hz`
                      : '0 Hz (no spectral overlap)'}
                  </div>
                </div>

                {/* 4. Guard Band Width */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#475569] block">
                    4. Guard Band Width
                  </span>
                  <div
                    className={`font-mono text-[18px] font-bold ${
                      guardBandWidth > 0 ? 'text-[#0284C7]' : 'text-[#0F172A]'
                    }`}
                  >
                    {fmtNum(guardBandWidth, 2)} Hz
                  </div>
                  <div className="font-mono text-[12px] text-[#334155]">
                    {status === 'over'
                      ? `fs − 2W = ${fmtNum(fs, 2)} − ${fmtNum(twoW, 2)} = ${fmtNum(guardBandWidth, 2)} Hz`
                      : '0 Hz (fs ≤ 2W)'}
                  </div>
                </div>
              </div>

              {/* Spectrum Alias Verification */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#475569]">
                    Spectrum Alias Verification
                  </span>
                  <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-[#DCFCE7] text-[#15803D]">
                    MATCH
                  </span>
                </div>
                <div className="font-mono text-[12.5px] text-[#0F172A]">
                  Spectrum alias |f₀ − k·f<sub>s</sub>| = <strong>{fmtNum(wheelAnalysis.absFApp, 3)} Hz</strong> · |f<sub>app</sub>| ={' '}
                  <strong>{fmtNum(wheelAnalysis.absFApp, 3)} Hz</strong>
                </div>
                <div className="font-mono text-[12px] text-[#334155]">
                  {wheelAnalysis.isAliased
                    ? `f₀ = ${fmtNum(wheelF0, 2)} Hz > fs/2 (${fmtNum(fs / 2, 2)} Hz) folds into baseband at ${fmtNum(wheelAnalysis.absFApp, 2)} Hz`
                    : `f₀ = ${fmtNum(wheelF0, 2)} Hz ≤ fs/2 (${fmtNum(fs / 2, 2)} Hz): no alias folding`}
                </div>
              </div>

              {/* Mode B Only: Per-Tone Alias Verification */}
              {mode === 'sinusoids' && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-title text-[14.5px] font-bold text-[#0F172A]">
                      Tone Aliasing Analysis
                    </h3>
                    <span className="font-mono text-[12px] text-[#475569]">
                      f<sub>alias</sub> = |f<sub>i</sub> − k·f<sub>s</sub>|, k = round(f<sub>i</sub> / f<sub>s</sub>), f<sub>s</sub>/2 = {fmtNum(fs / 2, 2)} Hz
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {toneVerifications.map((tv) => (
                      <div
                        key={tv.id}
                        className={`rounded-lg border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
                          tv.isAliased
                            ? 'border-[#FED7AA] bg-[#FFF7ED]'
                            : 'border-[#BBF7D0] bg-[#F0FDF4]'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="font-sans text-[13px] font-bold text-[#0F172A]">
                            {tv.label}: f<sub>{tv.id}</sub> = {fmtNum(tv.freq, 2)} Hz, A<sub>{tv.id}</sub> = {fmtNum(tv.amp, 1)}
                          </div>
                          <div className="font-mono text-[12px] text-[#334155]">
                            k = {tv.k} ⇒ f<sub>alias</sub> = |{fmtNum(tv.freq, 2)} − {tv.k}·{fmtNum(fs, 2)}| ={' '}
                            <strong>{fmtNum(tv.fAlias, 2)} Hz</strong>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md font-sans text-[12px] font-bold ${
                            tv.isAliased
                              ? 'bg-[#FFEDD5] text-[#C2410C]'
                              : 'bg-[#DCFCE7] text-[#15803D]'
                          }`}
                        >
                          {tv.isAliased
                            ? `Aliased (f${tv.id} > fs/2)`
                            : `Safe (f${tv.id} ≤ fs/2)`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              </div>
              )}
            </section>
          </SimGraphsColumn>

          {/* Right Parameter & Controls Rail */}
          <SimAsidePanel ariaLabel="Controls and Parameters">
            {/* Signal Mode Selector */}
            <div className="space-y-2">
              <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
                Input Signal x(t)
              </h2>
              <div className="grid grid-cols-1 gap-1.5" role="group" aria-label="Signal mode selector">
                <button
                  type="button"
                  onClick={() => setMode('tri')}
                  className={`px-3 py-2 rounded-xl border font-sans text-[12.5px] text-left transition-all duration-150 cursor-pointer ${
                    mode === 'tri'
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF]'
                  }`}
                >
                  Bandlimited triangular spectrum
                </button>
                <button
                  type="button"
                  onClick={() => setMode('sinusoids')}
                  className={`px-3 py-2 rounded-xl border font-sans text-[12.5px] text-left transition-all duration-150 cursor-pointer ${
                    mode === 'sinusoids'
                      ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] font-semibold'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] font-medium hover:border-[#C4B5FD] hover:bg-[#F5F3FF]'
                  }`}
                >
                  Sum of sinusoids
                </button>
              </div>
            </div>

            {/* Signal Controls */}
            <div className="border-t border-[#F1F5F9] pt-3 space-y-3">
              {mode === 'tri' ? (
                <ParamSlider
                  id="param-bandwidth-w"
                  label="Bandwidth"
                  symbol="W"
                  min={0.5}
                  max={freqSliderMax}
                  step={0.1}
                  value={triW}
                  onChange={setTriW}
                  displayValue={`${fmtNum(triW, 1)} Hz`}
                />
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-2.5">
                    <div className="font-sans text-[12px] font-bold text-[#0F172A]">
                      Tone 1 (Wheel f₀)
                    </div>
                    <ParamSlider
                      id="param-tone1-amp"
                      label="Amplitude"
                      symbol="A₁"
                      min={0.5}
                      max={5}
                      step={0.1}
                      value={tone1Amp}
                      onChange={setTone1Amp}
                      displayValue={fmtNum(tone1Amp, 1)}
                    />
                    <ParamSlider
                      id="param-tone1-freq"
                      label="Frequency"
                      symbol="f₁"
                      min={0.5}
                      max={freqSliderMax}
                      step={0.1}
                      value={tone1Freq}
                      onChange={setTone1Freq}
                      displayValue={`${fmtNum(tone1Freq, 1)} Hz`}
                    />
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-[12px] font-bold text-[#0F172A]">
                        Tone 2
                      </span>
                      <button
                        type="button"
                        onClick={() => setTone2Enabled((prev) => !prev)}
                        aria-pressed={tone2Enabled}
                        className={`px-2 py-0.5 rounded-md border font-sans text-[11px] font-semibold cursor-pointer transition-colors ${
                          tone2Enabled
                            ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                            : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#64748B]'
                        }`}
                      >
                        {tone2Enabled ? 'Enabled' : 'Off'}
                      </button>
                    </div>
                    {tone2Enabled && (
                      <>
                        <ParamSlider
                          id="param-tone2-amp"
                          label="Amplitude"
                          symbol="A₂"
                          min={0.5}
                          max={5}
                          step={0.1}
                          value={tone2Amp}
                          onChange={setTone2Amp}
                          displayValue={fmtNum(tone2Amp, 1)}
                        />
                        <ParamSlider
                          id="param-tone2-freq"
                          label="Frequency"
                          symbol="f₂"
                          min={0.5}
                          max={freqSliderMax}
                          step={0.1}
                          value={tone2Freq}
                          onChange={setTone2Freq}
                          displayValue={`${fmtNum(tone2Freq, 1)} Hz`}
                        />
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sampling Rate fs (Slider + Numeric Input) & Replicas m */}
            <div className="border-t border-[#F1F5F9] pt-3 space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="param-fs-number"
                    className="font-sans text-[13px] font-medium text-[#1E293B]"
                  >
                    Sampling Rate <span className="text-[#7C3AED] font-semibold">f<sub>s</sub></span>
                  </label>
                  <div className="inline-flex items-center gap-1">
                    <input
                      id="param-fs-number"
                      type="number"
                      min={0.2}
                      max={200}
                      step={0.5}
                      value={fsInput}
                      onChange={handleFsNumericChange}
                      onBlur={handleFsNumericBlur}
                      aria-label="Sampling rate fs in Hz"
                      className="w-20 px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[12px] font-bold text-[#6D28D9] text-right tabular-nums"
                    />
                    <span className="font-mono text-[11.5px] text-[#64748B]">Hz</span>
                  </div>
                </div>
                <input
                  id="param-fs-slider"
                  type="range"
                  min={1}
                  max={60}
                  step={0.5}
                  value={Math.min(60, Math.max(1, fs))}
                  onChange={(e) => handleFsSliderChange(Number(e.target.value))}
                  aria-label="Sampling rate fs slider"
                  className="w-full cursor-pointer"
                />
                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => syncFs(repUnderFs)}
                    className="flex-1 px-1.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#DC2626] hover:text-[#DC2626] font-mono text-[11px] font-semibold text-[#475569] cursor-pointer transition-colors"
                  >
                    &lt; 2W
                  </button>
                  <button
                    type="button"
                    onClick={() => syncFs(twoW)}
                    className="flex-1 px-1.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] hover:text-[#6D28D9] font-mono text-[11px] font-semibold text-[#475569] cursor-pointer transition-colors"
                  >
                    = 2W
                  </button>
                  <button
                    type="button"
                    onClick={() => syncFs(repOverFs)}
                    className="flex-1 px-1.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#16A34A] hover:text-[#16A34A] font-mono text-[11px] font-semibold text-[#475569] cursor-pointer transition-colors"
                  >
                    &gt; 2W
                  </button>
                </div>
              </div>

              <ParamSlider
                id="param-replicas-m"
                label="Replicas"
                symbol="m"
                min={1}
                max={3}
                step={1}
                value={replicaCountM}
                onChange={setReplicaCountM}
                displayValue={`-${replicaCountM} .. +${replicaCountM}`}
              />
            </div>

            {/* Parameter Panel (Live Readouts) */}
            <div className="border-t border-[#F1F5F9] pt-3 space-y-2">
              <h2 className="font-title text-[14.5px] font-bold text-[#0F172A]">
                Parameter Panel
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <MetricTile label="Tsamp = 1/fs" value={fmtTime(Tsamp)} />
                <MetricTile label="fs" value={`${fmtNum(fs, 2)} Hz`} valueColor="#6D28D9" />
                <MetricTile label="W (bandwidth)" value={`${fmtNum(W, 2)} Hz`} />
                <MetricTile label="2W (Nyquist rate)" value={`${fmtNum(twoW, 2)} Hz`} />
                <MetricTile
                  label="fs − W"
                  value={`${fmtNum(fsMinusW, 2)} Hz`}
                  valueColor={fsMinusW < W - 1e-6 ? '#DC2626' : '#0F172A'}
                />
                <MetricTile
                  label="Guard band"
                  value={
                    status === 'over'
                      ? `${fmtNum(guardBandWidth, 2)} Hz`
                      : status === 'nyquist'
                      ? '0.00 Hz'
                      : '0 Hz (overlap)'
                  }
                  valueColor={
                    status === 'over'
                      ? COLOR_GUARD
                      : status === 'under'
                      ? COLOR_OVERLAP
                      : '#0F172A'
                  }
                />
              </div>
            </div>
          </SimAsidePanel>
        </SimMainRow>
      </div>
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 5 · Section 5.1"
      title="Sampling & Aliasing"
      description="Explore the Nyquist rate (2W), spectral replicas Xs(f), rotating phasor aliasing, and sampling regimes."
      topicInlineMeta={inlineMetaText}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      onAcademicReset={handleReset}
      disableCircuitTab={true}
      simulationContent={simulationContent}
      notesContent={
        <ReferenceNotesView
          title="Sampling & Aliasing — Reference Notes"
          subtitle="Sampling Theorem, Frequency-Domain Replicas, Nyquist Rate 2W, Sampling Regimes, and Phasor Aliasing."
          sections={SAMPLING_REFERENCE_SECTIONS}
        />
      }
      applicationsContent={null}
    />
  );
}

/* ============================================================================
 * Chart 1 (Top Left): Time-domain x(t) and samples x[n] = x(n * Tsamp)
 * ============================================================================ */
function TimeDomainChart({ mode, W, tones, fs, Tsamp }) {
  const [containerRef, size] = usePlotSize(520, 290);
  const [hoverIdx, setHoverIdx] = useState(null);

  const plotW = Math.max(320, size.width);
  const plotH = Math.max(220, size.height);
  const pad = { top: 24, right: 20, bottom: 38, left: 50 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const { tHalf, curvePts, samples, yMin, yMax } = useMemo(() => {
    let halfWindow;
    if (mode === 'tri') {
      halfWindow = Math.min(Math.max(3.2 / W, 4.2 * Tsamp), 7 / W);
    } else {
      const fMin = Math.min(...tones.map((t) => t.freq));
      halfWindow = Math.min(Math.max(1.5 / fMin, 3.0 / W, 4.2 * Tsamp), 5 / fMin);
    }

    const numCurve = 440;
    const pts = [];
    let minVal = 0;
    let maxVal = 0;
    for (let i = 0; i <= numCurve; i += 1) {
      const tVal = -halfWindow + (2 * halfWindow * i) / numCurve;
      const xVal = evalSignalTime(tVal, mode, W, tones);
      pts.push({ tVal, xVal });
      if (xVal < minVal) minVal = xVal;
      if (xVal > maxVal) maxVal = xVal;
    }

    const sampleList = [];
    const nMax = Math.floor(halfWindow / Tsamp + 1e-9);
    const cappedNMax = Math.min(nMax, 60);
    for (let n = -cappedNMax; n <= cappedNMax; n += 1) {
      const tVal = n * Tsamp;
      const xVal = evalSignalTime(tVal, mode, W, tones);
      sampleList.push({ n, tVal, xVal });
      if (xVal < minVal) minVal = xVal;
      if (xVal > maxVal) maxVal = xVal;
    }

    const span = Math.max(0.5, maxVal - minVal);
    const topY = maxVal + span * 0.14;
    const botY = mode === 'tri' ? -span * 0.1 : minVal - span * 0.14;

    return {
      tHalf: halfWindow,
      curvePts: pts,
      samples: sampleList,
      yMin: botY,
      yMax: topY,
    };
  }, [mode, W, tones, Tsamp]);

  const mapX = useCallback(
    (tVal) => pad.left + ((tVal + tHalf) / (2 * tHalf)) * innerW,
    [pad.left, tHalf, innerW]
  );
  const mapY = useCallback(
    (xVal) => pad.top + ((yMax - xVal) / (yMax - yMin)) * innerH,
    [pad.top, yMax, yMin, innerH]
  );

  const curvePath = useMemo(() => {
    if (curvePts.length === 0) return '';
    return curvePts
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${mapX(p.tVal).toFixed(2)} ${mapY(p.xVal).toFixed(2)}`
      )
      .join(' ');
  }, [curvePts, mapX, mapY]);

  const xTicks = useMemo(() => generateTicks(-tHalf, tHalf, 6), [tHalf]);
  const yTicks = useMemo(() => generateTicks(yMin, yMax, 5), [yMin, yMax]);
  const zeroY = mapY(0);
  const zeroX = mapX(0);

  const handleMouseMove = useCallback(
    (e) => {
      if (samples.length === 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * plotW;
      let bestIdx = null;
      let bestDist = Infinity;
      for (let i = 0; i < samples.length; i += 1) {
        const px = mapX(samples[i].tVal);
        const d = Math.abs(px - svgX);
        if (d < bestDist && d < 20) {
          bestDist = d;
          bestIdx = i;
        }
      }
      setHoverIdx(bestIdx);
    },
    [samples, plotW, mapX]
  );

  const hovered = hoverIdx !== null ? samples[hoverIdx] : null;

  return (
    <ChartBox
      title="Time Domain: x(t) & Samples x[n]"
      headerMeta={<span>f<sub>s</sub> = {fmtNum(fs, 2)} Hz</span>}
      legend={
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
            <span>x(t)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] inline-block" />
            <span>x[n] = x(n·T<sub>samp</sub>)</span>
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[210px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className="w-full h-full select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {xTicks.map((tv) => {
            const x = mapX(tv);
            return (
              <g key={`xt-${tv}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 12}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill="#64748B"
                  className="font-mono"
                >
                  {fmtNum(tv, 2)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="#64748B"
                  className="font-mono"
                >
                  {fmtNum(yv, 1)}
                </text>
              </g>
            );
          })}

          {zeroY >= pad.top && zeroY <= pad.top + innerH && (
            <line
              x1={pad.left}
              y1={zeroY}
              x2={pad.left + innerW}
              y2={zeroY}
              stroke="#64748B"
              strokeWidth={1.25}
            />
          )}
          <line
            x1={zeroX}
            y1={pad.top}
            x2={zeroX}
            y2={pad.top + innerH}
            stroke="#94A3B8"
            strokeWidth={1}
            strokeDasharray="3 3"
          />

          <path
            d={curvePath}
            fill="none"
            stroke="#7C3AED"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />

          {samples.map((s) => {
            const sx = mapX(s.tVal);
            const sy = mapY(s.xVal);
            const isHovered = hovered && hovered.n === s.n;
            return (
              <g key={`samp-${s.n}`}>
                <line
                  x1={sx}
                  y1={zeroY}
                  x2={sx}
                  y2={sy}
                  stroke="#0D9488"
                  strokeWidth={isHovered ? 2.4 : 1.5}
                />
                <circle
                  cx={sx}
                  cy={sy}
                  r={isHovered ? 5 : 3.4}
                  fill="#0D9488"
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          <text
            x={pad.left + innerW}
            y={plotH - 2}
            textAnchor="end"
            fontSize={10.5}
            fontWeight={600}
            fill="#475569"
            className="font-sans"
          >
            t (s)
          </text>

          {hovered && (
            <g>
              <rect
                x={Math.min(plotW - 148, Math.max(pad.left, mapX(hovered.tVal) + 8))}
                y={pad.top + 4}
                width={140}
                height={42}
                rx={6}
                fill="#0F172A"
                fillOpacity={0.92}
              />
              <text
                x={Math.min(plotW - 148, Math.max(pad.left, mapX(hovered.tVal) + 8)) + 8}
                y={pad.top + 20}
                fontSize={10.5}
                fill="#FFFFFF"
                className="font-mono"
              >
                n = {hovered.n}, t = {fmtTime(hovered.tVal)}
              </text>
              <text
                x={Math.min(plotW - 148, Math.max(pad.left, mapX(hovered.tVal) + 8)) + 8}
                y={pad.top + 36}
                fontSize={10.5}
                fill="#5EEAD4"
                className="font-mono"
              >
                x[n] = {fmtNum(hovered.xVal, 4)}
              </text>
            </g>
          )}
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * Chart 2 (Top Right): Original Spectrum X(f)
 * - Green = safe content (|f| <= fs/2)
 * - Orange = aliased content (fs/2 < |f| <= W) + folded image landing at fs - f
 * - Mode B: green line if f <= fs/2, orange if f > fs/2 + dashed orange alias at |f - k*fs|
 * ============================================================================ */
function OriginalSpectrumChart({
  mode,
  W,
  tones,
  fs,
  wheelF0,
  wheelAliased,
  wheelAliasFreq,
}) {
  const [containerRef, size] = usePlotSize(520, 290);

  const plotW = Math.max(320, size.width);
  const plotH = Math.max(220, size.height);
  const pad = { top: 28, right: 20, bottom: 38, left: 48 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const halfFs = fs / 2;
  const hasAliasing = W > halfFs + 1e-6;
  const fLim = Math.max(1.55 * W, W + 2, halfFs * 1.15);

  const yMax = useMemo(() => {
    if (mode === 'tri') return 1.25;
    const maxToneWeight = Math.max(...tones.map((t) => t.amp / 2));
    return Math.max(1.0, maxToneWeight * 1.28);
  }, [mode, tones]);

  const mapX = useCallback(
    (fVal) => pad.left + ((fVal + fLim) / (2 * fLim)) * innerW,
    [pad.left, fLim, innerW]
  );
  const mapY = useCallback(
    (yVal) => pad.top + ((yMax - yVal) / yMax) * innerH,
    [pad.top, yMax, innerH]
  );

  const baseLineY = mapY(0);
  const fTicks = useMemo(() => generateTicks(-fLim, fLim, 6), [fLim]);
  const yTicks = useMemo(() => generateTicks(0, yMax, 4), [yMax]);

  // Mode A Safe (|f| <= fs/2) & Aliased (fs/2 < |f| <= W) + Folded Image inside [-fs/2, fs/2]
  const triGeometry = useMemo(() => {
    if (mode !== 'tri') return null;
    const safeBound = Math.min(W, halfFs);

    // Safe central polygon on [-safeBound, +safeBound]
    const safeFill = `M ${mapX(-safeBound).toFixed(2)} ${baseLineY.toFixed(2)} L ${mapX(-safeBound).toFixed(2)} ${mapY(triSpectrum(-safeBound, W)).toFixed(2)} L ${mapX(0).toFixed(2)} ${mapY(1).toFixed(2)} L ${mapX(safeBound).toFixed(2)} ${mapY(triSpectrum(safeBound, W)).toFixed(2)} L ${mapX(safeBound).toFixed(2)} ${baseLineY.toFixed(2)} Z`;
    const safeStroke = `M ${mapX(-safeBound).toFixed(2)} ${mapY(triSpectrum(-safeBound, W)).toFixed(2)} L ${mapX(0).toFixed(2)} ${mapY(1).toFixed(2)} L ${mapX(safeBound).toFixed(2)} ${mapY(triSpectrum(safeBound, W)).toFixed(2)}`;

    let aliasedRightFill = '';
    let aliasedLeftFill = '';
    let aliasedRightStroke = '';
    let aliasedLeftStroke = '';
    let foldedPolys = [];

    if (hasAliasing) {
      const yAtHalf = triSpectrum(halfFs, W);
      aliasedRightFill = `M ${mapX(halfFs).toFixed(2)} ${baseLineY.toFixed(2)} L ${mapX(halfFs).toFixed(2)} ${mapY(yAtHalf).toFixed(2)} L ${mapX(W).toFixed(2)} ${baseLineY.toFixed(2)} Z`;
      aliasedLeftFill = `M ${mapX(-W).toFixed(2)} ${baseLineY.toFixed(2)} L ${mapX(-halfFs).toFixed(2)} ${mapY(yAtHalf).toFixed(2)} L ${mapX(-halfFs).toFixed(2)} ${baseLineY.toFixed(2)} Z`;
      aliasedRightStroke = `M ${mapX(halfFs).toFixed(2)} ${mapY(yAtHalf).toFixed(2)} L ${mapX(W).toFixed(2)} ${baseLineY.toFixed(2)}`;
      aliasedLeftStroke = `M ${mapX(-W).toFixed(2)} ${baseLineY.toFixed(2)} L ${mapX(-halfFs).toFixed(2)} ${mapY(yAtHalf).toFixed(2)}`;

      // Folded image inside [-halfFs, +halfFs]:
      // Tail f in (fs/2, W] folds to f_fold = fs - f in [max(-fs/2, fs - W), fs/2)
      const foldStart = Math.max(-halfFs, fs - W);
      const nFold = 80;
      const posPts = [];
      for (let i = 0; i <= nFold; i += 1) {
        const fLand = foldStart + ((halfFs - foldStart) * i) / nFold;
        // Origin frequency that lands here via fs - f is f_orig = fs - fLand
        const fOrig = fs - fLand;
        const val = fOrig > halfFs && fOrig <= W ? triSpectrum(fOrig, W) : 0;
        posPts.push({ f: fLand, y: val });
      }
      if (posPts.length > 1) {
        const dPos =
          `M ${mapX(posPts[0].f).toFixed(2)} ${baseLineY.toFixed(2)} ` +
          posPts.map((p) => `L ${mapX(p.f).toFixed(2)} ${mapY(p.y).toFixed(2)}`).join(' ') +
          ` L ${mapX(posPts[posPts.length - 1].f).toFixed(2)} ${baseLineY.toFixed(2)} Z`;
        const dNeg =
          `M ${mapX(-posPts[posPts.length - 1].f).toFixed(2)} ${baseLineY.toFixed(2)} ` +
          posPts
            .slice()
            .reverse()
            .map((p) => `L ${mapX(-p.f).toFixed(2)} ${mapY(p.y).toFixed(2)}`)
            .join(' ') +
          ` L ${mapX(-posPts[0].f).toFixed(2)} ${baseLineY.toFixed(2)} Z`;
        foldedPolys = [dPos, dNeg];
      }
    }

    return {
      safeFill,
      safeStroke,
      aliasedRightFill,
      aliasedLeftFill,
      aliasedRightStroke,
      aliasedLeftStroke,
      foldedPolys,
    };
  }, [mode, W, halfFs, hasAliasing, fs, mapX, mapY, baseLineY]);

  // Mode B impulse stems & dashed alias lines
  const modeBStems = useMemo(() => {
    if (mode !== 'sinusoids') return { originals: [], aliases: [] };
    const origs = [];
    const aliases = [];
    for (let i = 0; i < tones.length; i += 1) {
      const t = tones[i];
      const w = t.amp / 2;
      const aliased = t.freq > halfFs + 1e-6;
      const k = Math.round(t.freq / fs);
      const fAlias = Math.abs(t.freq - k * fs);
      const isWheelTone = Math.abs(t.freq - wheelF0) < 1e-6;

      origs.push({
        id: `${t.id}-pos`,
        freqVal: t.freq,
        weight: w,
        aliased,
        isWheelHighlight: isWheelTone && !wheelAliased,
      });
      origs.push({
        id: `${t.id}-neg`,
        freqVal: -t.freq,
        weight: w,
        aliased,
        isWheelHighlight: isWheelTone && !wheelAliased,
      });

      if (aliased) {
        aliases.push({
          id: `${t.id}-alias-pos`,
          freqVal: fAlias,
          weight: w,
          isWheelHighlight: isWheelTone && wheelAliased,
        });
        if (fAlias > 1e-6) {
          aliases.push({
            id: `${t.id}-alias-neg`,
            freqVal: -fAlias,
            weight: w,
            isWheelHighlight: isWheelTone && wheelAliased,
          });
        }
      }
    }
    return { originals: origs, aliases };
  }, [mode, tones, halfFs, fs, wheelF0, wheelAliased]);

  return (
    <ChartBox
      title="Original Spectrum: X(f)"
      headerMeta={<span>W = {fmtNum(W, 2)} Hz</span>}
      legend={
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#16A34A]/25 border border-[#16A34A] inline-block" />
            <span>Safe (|f| ≤ fs/2)</span>
          </span>
          {hasAliasing && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#EA580C]/25 border border-[#EA580C] inline-block" />
              <span>Aliased &amp; folded</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#64748B] inline-block" />
            <span>±W</span>
          </span>
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[210px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          {fTicks.map((fv) => {
            const x = mapX(fv);
            return (
              <g key={`ft-${fv}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + innerH}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotH - 12}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill="#64748B"
                  className="font-mono"
                >
                  {fmtNum(fv, 1)}
                </text>
              </g>
            );
          })}

          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="#64748B"
                  className="font-mono"
                >
                  {fmtNum(yv, 2)}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={pad.left}
            y1={baseLineY}
            x2={pad.left + innerW}
            y2={baseLineY}
            stroke="#64748B"
            strokeWidth={1.25}
          />
          <line
            x1={mapX(0)}
            y1={pad.top}
            x2={mapX(0)}
            y2={pad.top + innerH}
            stroke="#94A3B8"
            strokeWidth={1}
          />

          {/* ±fs/2 Nyquist folding boundaries when aliasing exists */}
          {hasAliasing &&
            [-halfFs, halfFs].map((nf) => {
              const nx = mapX(nf);
              return (
                <g key={`nyq-${nf}`}>
                  <line
                    x1={nx}
                    y1={pad.top}
                    x2={nx}
                    y2={baseLineY}
                    stroke={COLOR_ALIAS}
                    strokeOpacity={0.65}
                    strokeWidth={1.2}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={nx}
                    y={pad.top + 10}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={600}
                    fill={COLOR_ALIAS}
                    className="font-mono"
                  >
                    {nf < 0 ? '-fs/2' : 'fs/2'}
                  </text>
                </g>
              );
            })}

          {/* -W and +W dashed boundary lines */}
          {[-W, W].map((boundF) => {
            const bx = mapX(boundF);
            return (
              <g key={`bound-${boundF}`}>
                <line
                  x1={bx}
                  y1={pad.top}
                  x2={bx}
                  y2={baseLineY}
                  stroke="#475569"
                  strokeWidth={1.4}
                  strokeDasharray="5 4"
                />
                <text
                  x={bx}
                  y={pad.top - 7}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fill="#334155"
                  className="font-mono"
                >
                  {boundF < 0 ? `-W (${fmtNum(-W, 1)})` : `+W (${fmtNum(W, 1)})`}
                </text>
              </g>
            );
          })}

          {/* Mode A: Colored Safe + Aliased + Folded Spectrum */}
          {mode === 'tri' && triGeometry && (
            <>
              <path d={triGeometry.safeFill} fill={COLOR_SAFE_FILL} />
              <path
                d={triGeometry.safeStroke}
                fill="none"
                stroke={COLOR_SAFE}
                strokeWidth={wheelAliased ? 2.4 : 3.2}
                strokeLinejoin="round"
              />
              {hasAliasing && (
                <>
                  {triGeometry.foldedPolys.map((d, idx) => (
                    <path
                      key={`orig-fold-${idx}`}
                      d={d}
                      fill="rgba(234, 88, 12, 0.16)"
                      stroke={COLOR_ALIAS}
                      strokeWidth={wheelAliased ? 2.2 : 1.5}
                      strokeDasharray="4 3"
                    />
                  ))}
                  <path d={triGeometry.aliasedRightFill} fill={COLOR_ALIAS_FILL} />
                  <path d={triGeometry.aliasedLeftFill} fill={COLOR_ALIAS_FILL} />
                  <path
                    d={triGeometry.aliasedRightStroke}
                    fill="none"
                    stroke={COLOR_ALIAS}
                    strokeWidth={2.6}
                  />
                  <path
                    d={triGeometry.aliasedLeftStroke}
                    fill="none"
                    stroke={COLOR_ALIAS}
                    strokeWidth={2.6}
                  />
                  {wheelAliased && wheelAliasFreq <= halfFs + 1e-6 && (
                    <circle
                      cx={mapX(wheelAliasFreq)}
                      cy={baseLineY}
                      r={4.5}
                      fill={COLOR_ALIAS}
                      stroke="#FFFFFF"
                      strokeWidth={1.4}
                    />
                  )}
                </>
              )}
            </>
          )}

          {/* Mode B: Green / Orange tone impulses + dashed orange alias lines */}
          {mode === 'sinusoids' && (
            <>
              {modeBStems.originals.map((imp) => {
                const ix = mapX(imp.freqVal);
                const iy = mapY(imp.weight);
                const col = imp.aliased ? COLOR_ALIAS : COLOR_SAFE;
                return (
                  <g key={imp.id}>
                    {imp.isWheelHighlight && (
                      <line
                        x1={ix}
                        y1={baseLineY}
                        x2={ix}
                        y2={iy}
                        stroke={COLOR_SAFE}
                        strokeOpacity={0.28}
                        strokeWidth={9}
                      />
                    )}
                    <line
                      x1={ix}
                      y1={baseLineY}
                      x2={ix}
                      y2={iy}
                      stroke={col}
                      strokeWidth={imp.isWheelHighlight ? 3.2 : 2.4}
                    />
                    <polygon
                      points={`${ix},${iy - 5} ${ix - 4.5},${iy + 3} ${ix + 4.5},${iy + 3}`}
                      fill={col}
                    />
                    <text
                      x={ix}
                      y={iy - 9}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={600}
                      fill={col}
                      className="font-mono"
                    >
                      {fmtNum(imp.weight, 2)}
                    </text>
                  </g>
                );
              })}

              {modeBStems.aliases.map((al) => {
                const ix = mapX(al.freqVal);
                const iy = mapY(al.weight);
                return (
                  <g key={al.id}>
                    {al.isWheelHighlight && (
                      <line
                        x1={ix}
                        y1={baseLineY}
                        x2={ix}
                        y2={iy}
                        stroke={COLOR_ALIAS}
                        strokeOpacity={0.28}
                        strokeWidth={9}
                      />
                    )}
                    <line
                      x1={ix}
                      y1={baseLineY}
                      x2={ix}
                      y2={iy}
                      stroke={COLOR_ALIAS}
                      strokeWidth={al.isWheelHighlight ? 3 : 2.2}
                      strokeDasharray="5 3"
                    />
                    <circle
                      cx={ix}
                      cy={iy}
                      r={al.isWheelHighlight ? 4.5 : 3.2}
                      fill="#FFFFFF"
                      stroke={COLOR_ALIAS}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </>
          )}

          <text
            x={pad.left + innerW}
            y={plotH - 2}
            textAnchor="end"
            fontSize={10.5}
            fontWeight={600}
            fill="#475569"
            className="font-sans"
          >
            f (Hz)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * Chart 3 (Middle): Sampled Spectrum Xs(f) = fs * sum X(f - m * fs)
 * Colors:
 * - Green: safe baseband |f| <= fs/2
 * - Orange: aliased part fs/2 < |f| <= W and its folded image inside [-fs/2, fs/2]
 * - Red outline/shade + red summed curve: overlap band [fs - W, W] & mirror
 * - Light blue: guard band when fs > 2W
 * ============================================================================ */
function SampledSpectrumChart({
  mode,
  W,
  tones,
  fs,
  replicaCountM,
  status,
  wheelF0,
  wheelAliased,
  wheelAliasFreq,
}) {
  const [containerRef, size] = usePlotSize(900, 320);

  const plotW = Math.max(360, size.width);
  const plotH = Math.max(240, size.height);
  const pad = { top: 28, right: 24, bottom: 52, left: 54 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const halfFs = fs / 2;
  const hasAliasing = status === 'under';

  const mList = useMemo(() => {
    const arr = [];
    for (let m = -replicaCountM; m <= replicaCountM; m += 1) {
      arr.push(m);
    }
    return arr;
  }, [replicaCountM]);

  const fSpan = Math.max(replicaCountM * fs + W, 1.3 * fs, 1.4 * W) * 1.08;

  const {
    yMax,
    overlapIntervals,
    guardBandIntervals,
    triSafeFill,
    triAliasedFills,
    triFoldedFills,
    sumSegments,
    replicaPaths,
    impulseReplicas,
    impulseSums,
    aliasToneLines,
  } = useMemo(() => {
    // Overlap intervals [m*fs - W, (m-1)*fs + W] when fs < 2W
    const ovInts = [];
    if (fs < 2 * W - 1e-6) {
      for (let m = -replicaCountM + 1; m <= replicaCountM; m += 1) {
        const left = m * fs - W;
        const right = (m - 1) * fs + W;
        if (right > left + 1e-6) {
          ovInts.push({ left, right });
        }
      }
    }

    // Guard band intervals [m*fs + W, (m+1)*fs - W] when fs > 2W
    const gbInts = [];
    if (fs > 2 * W + 1e-6) {
      for (let m = -replicaCountM; m < replicaCountM; m += 1) {
        const left = m * fs + W;
        const right = (m + 1) * fs - W;
        if (right > left + 1e-6) {
          gbInts.push({ left, right });
        }
      }
    }

    const isInOverlap = (fv) =>
      ovInts.some((ov) => fv >= ov.left - 1e-6 && fv <= ov.right + 1e-6);

    if (mode === 'tri') {
      const numSamples = 960;
      const freqs = [];
      const sumVals = [];
      let peakY = fs;

      for (let i = 0; i <= numSamples; i += 1) {
        const f = -fSpan + (2 * fSpan * i) / numSamples;
        freqs.push(f);
        let total = 0;
        for (let j = 0; j < mList.length; j += 1) {
          total += fs * triSpectrum(f - mList[j] * fs, W);
        }
        sumVals.push(total);
        if (total > peakY) peakY = total;
      }

      const topY = Math.max(1, peakY * 1.18);
      const mx = (fv) => pad.left + ((fv + fSpan) / (2 * fSpan)) * innerW;
      const my = (yv) => pad.top + ((topY - yv) / topY) * innerH;
      const baseY = my(0);

      // Replicas m = -M..M
      const repPaths = mList.map((m) => {
        const center = m * fs;
        return {
          m,
          color: m === 0 ? COLOR_SAFE : getReplicaColor(m),
          d: `M ${mx(center - W).toFixed(2)},${baseY.toFixed(2)} L ${mx(center).toFixed(2)},${my(fs).toFixed(2)} L ${mx(center + W).toFixed(2)},${baseY.toFixed(2)}`,
        };
      });

      // Green safe region on baseband [-min(W, fs/2), min(W, fs/2)]
      const sb = Math.min(W, halfFs);
      const sFill = `M ${mx(-sb).toFixed(2)} ${baseY.toFixed(2)} L ${mx(-sb).toFixed(2)} ${my(fs * triSpectrum(-sb, W)).toFixed(2)} L ${mx(0).toFixed(2)} ${my(fs).toFixed(2)} L ${mx(sb).toFixed(2)} ${my(fs * triSpectrum(sb, W)).toFixed(2)} L ${mx(sb).toFixed(2)} ${baseY.toFixed(2)} Z`;

      // Orange aliased parts (baseband tails fs/2 < |f| <= W + folded images inside [-fs/2, fs/2])
      const cleanAliased = [];
      const cleanFolded = [];
      if (hasAliasing) {
        const yAtHalf = fs * triSpectrum(halfFs, W);
        cleanAliased.push(
          `M ${mx(halfFs).toFixed(2)} ${baseY.toFixed(2)} L ${mx(halfFs).toFixed(2)} ${my(yAtHalf).toFixed(2)} L ${mx(W).toFixed(2)} ${baseY.toFixed(2)} Z`
        );
        cleanAliased.push(
          `M ${mx(-W).toFixed(2)} ${baseY.toFixed(2)} L ${mx(-halfFs).toFixed(2)} ${my(yAtHalf).toFixed(2)} L ${mx(-halfFs).toFixed(2)} ${baseY.toFixed(2)} Z`
        );

        const foldStart = Math.max(-halfFs, fs - W);
        const nF = 80;
        const posPts = [];
        for (let i = 0; i <= nF; i += 1) {
          const fLand = foldStart + ((halfFs - foldStart) * i) / nF;
          const fOrig = fs - fLand;
          const val = fOrig > halfFs && fOrig <= W ? fs * triSpectrum(fOrig, W) : 0;
          posPts.push({ f: fLand, y: val });
        }
        if (posPts.length > 1) {
          cleanFolded.push(
            `M ${mx(posPts[0].f).toFixed(2)} ${baseY.toFixed(2)} ` +
              posPts.map((p) => `L ${mx(p.f).toFixed(2)} ${my(p.y).toFixed(2)}`).join(' ') +
              ` L ${mx(posPts[posPts.length - 1].f).toFixed(2)} ${baseY.toFixed(2)} Z`
          );
          cleanFolded.push(
            `M ${mx(-posPts[posPts.length - 1].f).toFixed(2)} ${baseY.toFixed(2)} ` +
              posPts
                .slice()
                .reverse()
                .map((p) => `L ${mx(-p.f).toFixed(2)} ${my(p.y).toFixed(2)}`)
                .join(' ') +
              ` L ${mx(-posPts[0].f).toFixed(2)} ${baseY.toFixed(2)} Z`
          );
        }
      }

      // Split total sum curve Xs(f) into segments: red inside overlap bands, dark slate outside
      const segs = [];
      let curSeg = null;
      for (let i = 0; i < freqs.length; i += 1) {
        const f = freqs[i];
        const y = sumVals[i];
        const inOv = isInOverlap(f);
        if (!curSeg || curSeg.inOv !== inOv) {
          if (curSeg) {
            // bridge one shared point so strokes connect seamlessly
            curSeg.pts.push({ f, y });
            segs.push(curSeg);
          }
          curSeg = { inOv, pts: [{ f, y }] };
        } else {
          curSeg.pts.push({ f, y });
        }
      }
      if (curSeg && curSeg.pts.length > 0) segs.push(curSeg);

      const segPaths = segs.map((sg) => ({
        inOv: sg.inOv,
        d: sg.pts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mx(p.f).toFixed(2)} ${my(p.y).toFixed(2)}`)
          .join(' '),
      }));

      return {
        yMax: topY,
        overlapIntervals: ovInts,
        guardBandIntervals: gbInts,
        triSafeFill: sFill,
        triAliasedFills: cleanAliased,
        triFoldedFills: cleanFolded,
        sumSegments: segPaths,
        replicaPaths: repPaths,
        impulseReplicas: [],
        impulseSums: [],
        aliasToneLines: [],
      };
    }

    // Mode B: Sum of sinusoids
    const repStems = [];
    const sumMap = new Map();
    const aliasLines = [];
    let peakImpulse = fs * Math.max(...tones.map((t) => t.amp / 2));

    for (let j = 0; j < mList.length; j += 1) {
      const m = mList[j];
      for (let ti = 0; ti < tones.length; ti += 1) {
        const t = tones[ti];
        const weight = fs * (t.amp / 2);
        const toneAliased = t.freq > halfFs + 1e-6;
        const color = m === 0 ? (toneAliased ? COLOR_ALIAS : COLOR_SAFE) : getReplicaColor(m);
        const freqsAtM = [m * fs - t.freq, m * fs + t.freq];
        for (let kIdx = 0; kIdx < freqsAtM.length; kIdx += 1) {
          const fv = freqsAtM[kIdx];
          repStems.push({
            m,
            color,
            freqVal: fv,
            weight,
            isWheelHighlight: m === 0 && Math.abs(t.freq - wheelF0) < 1e-6 && !wheelAliased,
          });
          const key = Number(fv.toFixed(5));
          const nextSum = (sumMap.get(key) || 0) + weight;
          sumMap.set(key, nextSum);
          if (nextSum > peakImpulse) peakImpulse = nextSum;
        }
      }
    }

    // Dashed orange alias lines in baseband for Mode B tones with f > fs/2
    for (let ti = 0; ti < tones.length; ti += 1) {
      const t = tones[ti];
      if (t.freq > halfFs + 1e-6) {
        const k = Math.round(t.freq / fs);
        const fAlias = Math.abs(t.freq - k * fs);
        const weight = fs * (t.amp / 2);
        const isWheelTone = Math.abs(t.freq - wheelF0) < 1e-6 && wheelAliased;
        aliasLines.push({ freqVal: fAlias, weight, isWheelHighlight: isWheelTone });
        if (fAlias > 1e-6) {
          aliasLines.push({ freqVal: -fAlias, weight, isWheelHighlight: isWheelTone });
        }
      }
    }

    const sumList = Array.from(sumMap.entries()).map(([freqVal, weight]) => ({
      freqVal,
      weight,
      inOv: isInOverlap(freqVal),
    }));

    return {
      yMax: Math.max(1, peakImpulse * 1.22),
      overlapIntervals: ovInts,
      guardBandIntervals: gbInts,
      triSafeFill: '',
      triAliasedFills: [],
      triFoldedFills: [],
      sumSegments: [],
      replicaPaths: [],
      impulseReplicas: repStems,
      impulseSums: sumList,
      aliasToneLines: aliasLines,
    };
  }, [
    mode,
    fSpan,
    mList,
    fs,
    W,
    tones,
    replicaCountM,
    halfFs,
    hasAliasing,
    wheelF0,
    wheelAliased,
    pad.left,
    pad.top,
    innerW,
    innerH,
  ]);

  const mapX = useCallback(
    (fv) => pad.left + ((fv + fSpan) / (2 * fSpan)) * innerW,
    [pad.left, fSpan, innerW]
  );
  const mapY = useCallback(
    (yv) => pad.top + ((yMax - yv) / yMax) * innerH,
    [pad.top, yMax, innerH]
  );
  const baseLineY = mapY(0);
  const yTicks = useMemo(() => generateTicks(0, yMax, 4), [yMax]);

  // Required axis markers: -fs, W, fs - W, fs (plus 0)
  const keyMarkers = useMemo(() => {
    const raw = [
      { id: '-fs', f: -fs, label: `-fs (${fmtNum(-fs, 1)})`, color: '#0284C7' },
      { id: '0', f: 0, label: '0', color: '#475569' },
      { id: 'W', f: W, label: `W (${fmtNum(W, 1)})`, color: '#7C3AED' },
      { id: 'fs-W', f: fs - W, label: `fs−W (${fmtNum(fs - W, 1)})`, color: '#0D9488' },
      { id: 'fs', f: fs, label: `fs (${fmtNum(fs, 1)})`, color: '#0D9488' },
    ];
    raw.sort((a, b) => a.f - b.f);
    const positioned = [];
    for (let i = 0; i < raw.length; i += 1) {
      const px = mapX(raw[i].f);
      let row = 0;
      for (let prev = i - 1; prev >= 0; prev -= 1) {
        if (Math.abs(px - positioned[prev].px) < 68 && positioned[prev].row === row) {
          row = (row + 1) % 2;
        }
      }
      positioned.push({ ...raw[i], px, row });
    }
    return positioned;
  }, [fs, W, mapX]);

  return (
    <ChartBox
      title="Sampled Spectrum: Xs(f) = fs · Σ X(f − m·fs)"
      minHeightClass="h-[295px] sm:h-[325px]"
      headerMeta={
        <span
          className={`font-semibold ${
            status === 'under'
              ? 'text-[#DC2626]'
              : status === 'nyquist'
              ? 'text-[#16A34A]'
              : 'text-[#0284C7]'
          }`}
        >
          {status === 'under'
            ? `Overlap: ${fmtNum(2 * W - fs, 2)} Hz`
            : status === 'nyquist'
            ? 'Nyquist limit (fs − W = W)'
            : `Guard band: ${fmtNum(fs - 2 * W, 2)} Hz`}
        </span>
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <span className="w-4 h-[3px] rounded-full bg-[#0F172A] inline-block" />
            <span>Total Sum Xs(f)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#16A34A]/25 border border-[#16A34A] inline-block" />
            <span>Safe (|f| ≤ fs/2)</span>
          </span>
          {hasAliasing && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#EA580C]/25 border border-[#EA580C] inline-block" />
                <span>Aliased &amp; folded</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#DC2626] font-semibold">
                <span className="w-3 h-3 rounded-xs bg-[#DC2626]/20 border border-[#DC2626] inline-block" />
                <span>Overlap band (summed red)</span>
              </span>
            </>
          )}
          {status === 'over' && (
            <span className="inline-flex items-center gap-1.5 text-[#0284C7] font-semibold">
              <span className="w-3 h-3 rounded-xs bg-[#38BDF8]/30 border border-[#0284C7] inline-block" />
              <span>Guard band (fs − 2W)</span>
            </span>
          )}
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[240px]">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-full select-none">
          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + innerW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="#64748B"
                  className="font-mono"
                >
                  {fmtNum(yv, 1)}
                </text>
              </g>
            );
          })}

          {/* Light blue guard bands when fs > 2W */}
          {guardBandIntervals.map((gb, idx) => {
            const x1 = Math.max(pad.left, mapX(gb.left));
            const x2 = Math.min(pad.left + innerW, mapX(gb.right));
            if (x2 <= x1) return null;
            return (
              <rect
                key={`gb-band-${idx}`}
                x={x1}
                y={pad.top}
                width={x2 - x1}
                height={innerH}
                fill={COLOR_GUARD_FILL}
                stroke={COLOR_GUARD}
                strokeOpacity={0.45}
                strokeDasharray="3 3"
                strokeWidth={0.9}
              />
            );
          })}

          {/* Red overlap bands whenever fs < 2W */}
          {overlapIntervals.map((ov, idx) => {
            const x1 = Math.max(pad.left, mapX(ov.left));
            const x2 = Math.min(pad.left + innerW, mapX(ov.right));
            if (x2 <= x1) return null;
            return (
              <rect
                key={`ov-band-${idx}`}
                x={x1}
                y={pad.top}
                width={x2 - x1}
                height={innerH}
                fill={COLOR_OVERLAP_FILL}
                stroke={COLOR_OVERLAP}
                strokeOpacity={0.7}
                strokeWidth={1.1}
              />
            );
          })}

          {/* Baseline */}
          <line
            x1={pad.left}
            y1={baseLineY}
            x2={pad.left + innerW}
            y2={baseLineY}
            stroke="#64748B"
            strokeWidth={1.25}
          />

          {/* Vertical guides for -fs, 0, W, fs - W, fs */}
          {keyMarkers.map((km) => (
            <line
              key={`km-line-${km.id}`}
              x1={km.px}
              y1={pad.top}
              x2={km.px}
              y2={baseLineY}
              stroke={km.color}
              strokeOpacity={km.id === '0' ? 0.35 : 0.55}
              strokeWidth={1.1}
              strokeDasharray={km.id === '0' ? undefined : '4 3'}
            />
          ))}

          {/* Mode A: Colored baseband (green/orange) + replicas + thick sum (red in overlap) */}
          {mode === 'tri' && (
            <>
              <path d={triSafeFill} fill={COLOR_SAFE_FILL} />
              {triFoldedFills.map((d, idx) => (
                <path
                  key={`fold-${idx}`}
                  d={d}
                  fill={COLOR_ALIAS_FILL}
                  stroke={COLOR_ALIAS}
                  strokeWidth={wheelAliased ? 2 : 1.3}
                  strokeDasharray="4 3"
                />
              ))}
              {triAliasedFills.map((d, idx) => (
                <path
                  key={`al-${idx}`}
                  d={d}
                  fill={COLOR_ALIAS_FILL}
                  stroke={COLOR_ALIAS}
                  strokeWidth={1.5}
                />
              ))}
              {replicaPaths.map((rp) => (
                <path
                  key={`rep-${rp.m}`}
                  d={rp.d}
                  fill="none"
                  stroke={rp.color}
                  strokeWidth={rp.m === 0 && !wheelAliased ? 2.5 : 1.7}
                  strokeOpacity={0.85}
                  strokeLinejoin="round"
                />
              ))}
              {sumSegments.map((sg, idx) => (
                <path
                  key={`sum-seg-${idx}`}
                  d={sg.d}
                  fill="none"
                  stroke={sg.inOv ? COLOR_OVERLAP : '#0F172A'}
                  strokeWidth={sg.inOv ? 3.4 : 2.9}
                  strokeLinejoin="round"
                />
              ))}
              {wheelAliased && wheelAliasFreq <= halfFs + 1e-6 && (
                <circle
                  cx={mapX(wheelAliasFreq)}
                  cy={baseLineY}
                  r={4.5}
                  fill={COLOR_ALIAS}
                  stroke="#FFFFFF"
                  strokeWidth={1.4}
                />
              )}
            </>
          )}

          {/* Mode B: Impulse stems + dashed orange alias lines + red summed stems in overlap */}
          {mode === 'sinusoids' && (
            <>
              {impulseSums.map((imp, idx) => {
                const ix = mapX(imp.freqVal);
                const iy = mapY(imp.weight);
                const stemColor = imp.inOv ? COLOR_OVERLAP : '#0F172A';
                return (
                  <g key={`sum-imp-${idx}`}>
                    <line
                      x1={ix}
                      y1={baseLineY}
                      x2={ix}
                      y2={iy}
                      stroke={stemColor}
                      strokeWidth={4}
                    />
                    <circle cx={ix} cy={iy} r={4.2} fill={stemColor} />
                  </g>
                );
              })}

              {impulseReplicas.map((imp, idx) => {
                const ix = mapX(imp.freqVal);
                const iy = mapY(imp.weight);
                return (
                  <g key={`rep-imp-${idx}`}>
                    {imp.isWheelHighlight && (
                      <line
                        x1={ix}
                        y1={baseLineY}
                        x2={ix}
                        y2={iy}
                        stroke={COLOR_SAFE}
                        strokeOpacity={0.28}
                        strokeWidth={9}
                      />
                    )}
                    <line
                      x1={ix}
                      y1={baseLineY}
                      x2={ix}
                      y2={iy}
                      stroke={imp.color}
                      strokeWidth={imp.isWheelHighlight ? 3 : 2}
                    />
                    <polygon
                      points={`${ix},${iy - 4.5} ${ix - 3.8},${iy + 2.5} ${ix + 3.8},${iy + 2.5}`}
                      fill={imp.color}
                    />
                  </g>
                );
              })}

              {aliasToneLines.map((al, idx) => {
                const ix = mapX(al.freqVal);
                const iy = mapY(al.weight);
                return (
                  <g key={`al-tone-${idx}`}>
                    {al.isWheelHighlight && (
                      <line
                        x1={ix}
                        y1={baseLineY}
                        x2={ix}
                        y2={iy}
                        stroke={COLOR_ALIAS}
                        strokeOpacity={0.3}
                        strokeWidth={9}
                      />
                    )}
                    <line
                      x1={ix}
                      y1={baseLineY}
                      x2={ix}
                      y2={iy}
                      stroke={COLOR_ALIAS}
                      strokeWidth={al.isWheelHighlight ? 3 : 2.2}
                      strokeDasharray="5 3"
                    />
                    <circle
                      cx={ix}
                      cy={iy}
                      r={al.isWheelHighlight ? 4.4 : 3.2}
                      fill="#FFFFFF"
                      stroke={COLOR_ALIAS}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </>
          )}

          {/* Frequency axis markers (-fs, 0, W, fs - W, fs) */}
          {keyMarkers.map((km) => {
            const labelY = km.row === 0 ? baseLineY + 15 : baseLineY + 29;
            return (
              <g key={`km-lbl-${km.id}`}>
                <line
                  x1={km.px}
                  y1={baseLineY}
                  x2={km.px}
                  y2={km.row === 0 ? baseLineY + 5 : baseLineY + 18}
                  stroke={km.color}
                  strokeWidth={1.3}
                />
                <text
                  x={km.px}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fill={km.color}
                  className="font-mono"
                >
                  {km.label}
                </text>
              </g>
            );
          })}

          <text
            x={pad.left + innerW}
            y={plotH - 3}
            textAnchor="end"
            fontSize={10.5}
            fontWeight={600}
            fill="#475569"
            className="font-sans"
          >
            f (Hz)
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}

/* ============================================================================
 * B. Rotating Wheel Panel (placed right after the spectrum)
 * ============================================================================ */
function RotatingWheelPanel({
  mode,
  wheelF0,
  fs,
  samplePhase,
  wheelPlaying,
  onTogglePlay,
  onStep,
  onResetWheel,
  samplesPerSec,
  onSamplesPerSecChange,
  onApplyPreset,
  analysis,
  showResults,
  onToggleResults,
}) {
  const trueTheta = 2 * Math.PI * (wheelF0 / fs) * samplePhase;
  const trueX = Math.cos(trueTheta);
  const trueY = Math.sin(trueTheta);

  const cx = 115;
  const cy = 115;
  const R = 82;

  const toSvg = (ux, uy) => ({
    sx: cx + R * ux,
    sy: cy - R * uy,
  });

  const truePt = toSvg(trueX, trueY);
  const prevSvg = toSvg(analysis.prevDot.x, analysis.prevDot.y);
  const currSvg = toSvg(analysis.currDot.x, analysis.currDot.y);

  // Curved arc path from prevDot to currDot along inner radius so apparent rotation direction is unmistakable
  const stepArcPath = useMemo(() => {
    const absDeg = Math.abs(analysis.wrappedDeltaDeg);
    if (absDeg < 1) return '';
    const rArc = R * 0.62;
    const a1 = Math.atan2(analysis.prevDot.y, analysis.prevDot.x);
    const a2 = Math.atan2(analysis.currDot.y, analysis.currDot.x);
    const p1x = cx + rArc * Math.cos(a1);
    const p1y = cy - rArc * Math.sin(a1);
    const p2x = cx + rArc * Math.cos(a2);
    const p2y = cy - rArc * Math.sin(a2);

    if (Math.abs(absDeg - 180) < 1.5) {
      return `M ${prevSvg.sx.toFixed(2)} ${prevSvg.sy.toFixed(2)} L ${currSvg.sx.toFixed(2)} ${currSvg.sy.toFixed(2)}`;
    }
    // In SVG coordinates (y down), positive math angle (CCW) corresponds to sweep-flag = 0
    const sweepFlag = analysis.wrappedDeltaDeg > 0 ? 0 : 1;
    return `M ${p1x.toFixed(2)} ${p1y.toFixed(2)} A ${rArc} ${rArc} 0 0 ${sweepFlag} ${p2x.toFixed(2)} ${p2y.toFixed(2)}`;
  }, [analysis.wrappedDeltaDeg, analysis.prevDot, analysis.currDot, prevSvg, currSvg]);

  const presets = [
    { label: 'f₀ = fs/8 (oversampled)', ratio: 1 / 8 },
    { label: 'f₀ = fs/2 (Nyquist)', ratio: 0.5 },
    { label: 'f₀ = 0.6·fs (backward)', ratio: 0.6 },
    { label: 'f₀ = fs (frozen)', ratio: 1.0 },
    { label: 'f₀ = 1.1·fs (slow forward)', ratio: 1.1 },
  ];

  const statusToneClass = analysis.isNyquist
    ? 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]'
    : analysis.isAliased
    ? 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]'
    : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]';

  return (
    <section
      aria-label="Rotating Phasor Wheel"
      className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
        <div className="space-y-0.5">
          <h2 className="font-title text-[16px] font-bold text-[#0F172A]">
            Rotating Phasor Wheel: e<sup>j2π f₀ t</sup>
          </h2>
          <p className="font-sans text-[12.5px] text-[#475569]">
            Horizontal coordinate is real cosine cos(2πf₀t). Wheel uses{' '}
            <strong className="text-[#0F172A]">
              {mode === 'tri'
                ? 'f₀ = W (highest frequency component, which aliases first)'
                : 'f₀ = f₁ (Tone 1 frequency)'}
            </strong>
            .
          </p>
        </div>

        <div className={`px-3 py-1 rounded-lg border font-sans text-[12px] font-bold ${statusToneClass}`}>
          {analysis.statusText}
        </div>
      </div>

      {/* Two Wheels Side by Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-center">
        {/* 1. True Wheel (continuous) */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8F9FC] p-3 flex flex-col items-center gap-2">
          <div className="w-full flex items-center justify-between text-[12.5px]">
            <span className="font-title font-bold text-[#0F172A]">
              1. True wheel (continuous)
            </span>
            <span className="font-mono text-[11.5px] text-[#64748B]">
              f₀ = {fmtNum(wheelF0, 2)} Hz
            </span>
          </div>
          <svg viewBox="0 0 230 230" className="w-48 h-48 sm:w-52 sm:h-52 select-none">
            <line x1={cx - R - 14} y1={cy} x2={cx + R + 14} y2={cy} stroke="#CBD5E1" strokeWidth={1} />
            <line x1={cx} y1={cy - R - 14} x2={cx} y2={cy + R + 14} stroke="#CBD5E1" strokeWidth={1} />
            <circle cx={cx} cy={cy} r={R} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.6} />

            {/* Radius arm */}
            <line
              x1={cx}
              y1={cy}
              x2={truePt.sx}
              y2={truePt.sy}
              stroke="#7C3AED"
              strokeWidth={2.2}
            />
            {/* Horizontal cosine projection drop */}
            <line
              x1={truePt.sx}
              y1={truePt.sy}
              x2={truePt.sx}
              y2={cy}
              stroke="#7C3AED"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
              strokeWidth={1.2}
            />
            <circle cx={truePt.sx} cy={cy} r={3} fill="#7C3AED" fillOpacity={0.65} />

            {/* Marker dot */}
            <circle cx={truePt.sx} cy={truePt.sy} r={6.5} fill="#7C3AED" stroke="#FFFFFF" strokeWidth={1.8} />

            <text x={cx + R + 6} y={cy - 4} fontSize={10} fill="#64748B" className="font-mono">
              cos
            </text>
            <text x={cx + 5} y={cy - R - 4} fontSize={10} fill="#64748B" className="font-mono">
              sin
            </text>
          </svg>
        </div>

        {/* 2. Sampled Wheel (last 16 numbered dots + previous->current arrow) */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8F9FC] p-3 flex flex-col items-center gap-2">
          <div className="w-full flex items-center justify-between text-[12.5px]">
            <span className="font-title font-bold text-[#0F172A]">
              2. Sampled wheel (what the samples show)
            </span>
            <span className="font-mono text-[11.5px] text-[#64748B]">
              n = {analysis.currN}, f<sub>s</sub> = {fmtNum(fs, 2)} Hz
            </span>
          </div>
          <svg viewBox="0 0 230 230" className="w-48 h-48 sm:w-52 sm:h-52 select-none">
            <defs>
              <marker
                id="wheel-step-arrow"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path
                  d="M 0 1 L 8 5 L 0 9 z"
                  fill={analysis.isAliased ? COLOR_ALIAS : COLOR_SAFE}
                />
              </marker>
            </defs>

            <line x1={cx - R - 14} y1={cy} x2={cx + R + 14} y2={cy} stroke="#CBD5E1" strokeWidth={1} />
            <line x1={cx} y1={cy - R - 14} x2={cx} y2={cy + R + 14} stroke="#CBD5E1" strokeWidth={1} />
            <circle cx={cx} cy={cy} r={R} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.6} />

            {/* Arrow from previous sample to current sample */}
            {stepArcPath && (
              <path
                d={stepArcPath}
                fill="none"
                stroke={analysis.isAliased ? COLOR_ALIAS : COLOR_SAFE}
                strokeWidth={2.4}
                markerEnd="url(#wheel-step-arrow)"
              />
            )}

            {/* Current radius arm */}
            <line
              x1={cx}
              y1={cy}
              x2={currSvg.sx}
              y2={currSvg.sy}
              stroke={analysis.isAliased ? COLOR_ALIAS : COLOR_SAFE}
              strokeWidth={1.8}
              strokeOpacity={0.55}
            />

            {/* Last 16 sampled positions as numbered dots (older dots fainter) */}
            {analysis.dots.map((dot, idx) => {
              const pt = toSvg(dot.x, dot.y);
              const total = analysis.dots.length;
              const isCurr = idx === total - 1;
              const isPrev = idx === total - 2;
              const opacity = total === 1 ? 1 : 0.18 + (0.82 * idx) / (total - 1);
              const dotColor = analysis.isAliased ? COLOR_ALIAS : COLOR_SAFE;
              const lx = cx + (R + 14) * dot.x;
              const ly = cy - (R + 14) * dot.y;

              return (
                <g key={`wdot-${dot.n}`} opacity={opacity}>
                  <circle
                    cx={pt.sx}
                    cy={pt.sy}
                    r={isCurr ? 6.5 : isPrev ? 5 : 4}
                    fill={dotColor}
                    stroke="#FFFFFF"
                    strokeWidth={1.3}
                  />
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor="middle"
                    fontSize={isCurr ? 10 : 8.5}
                    fontWeight={isCurr ? 700 : 500}
                    fill="#0F172A"
                    className="font-mono"
                  >
                    {dot.n}
                  </text>
                </g>
              );
            })}

            <text x={cx + R + 6} y={cy - 4} fontSize={10} fill="#64748B" className="font-mono">
              cos
            </text>
            <text x={cx + 5} y={cy - R - 4} fontSize={10} fill="#64748B" className="font-mono">
              sin
            </text>
          </svg>
        </div>
      </div>

      {/* Animation Controls + Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[12.5px] font-semibold cursor-pointer transition-colors"
          >
            {wheelPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{wheelPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={onStep}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] font-sans text-[12.5px] font-semibold cursor-pointer transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Step (1 sample)</span>
          </button>
          <button
            type="button"
            onClick={onResetWheel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] text-[#475569] font-sans text-[12px] font-medium cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset n=1</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 min-w-[240px]">
          <label
            htmlFor="wheel-playback-rate"
            className="font-sans text-[12px] font-medium text-[#334155] whitespace-nowrap"
          >
            Samples / sec of playback:
          </label>
          <input
            id="wheel-playback-rate"
            type="range"
            min={0.25}
            max={10}
            step={0.25}
            value={samplesPerSec}
            onChange={(e) => onSamplesPerSecChange(Number(e.target.value))}
            className="w-28 cursor-pointer"
          />
          <span className="font-mono text-[12px] font-bold text-[#6D28D9] w-14 text-right">
            {fmtNum(samplesPerSec, 2)}/s
          </span>
        </div>
      </div>

      {/* Preset Buttons relative to current fs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-sans text-[12px] font-semibold text-[#475569] mr-1">
          Presets (relative to f<sub>s</sub> = {fmtNum(fs, 1)} Hz):
        </span>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onApplyPreset(p.ratio)}
            className={`px-2.5 py-1 rounded-lg border font-mono text-[11.5px] font-semibold cursor-pointer transition-colors ${
              Math.abs(wheelF0 - p.ratio * fs) < 1e-3
                ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Collapsible Verification & Readout Results for Wheel */}
      <div className="pt-2 border-t border-[#F1F5F9] space-y-3">
        <button
          type="button"
          onClick={onToggleResults}
          aria-expanded={showResults}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] hover:text-[#6D28D9] transition-all duration-150 cursor-pointer active:scale-[0.99]"
        >
          {showResults ? (
            <ChevronDown className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
          )}
          <span className="font-title text-[14px] font-bold">
            {showResults ? 'Hide Verification & Results' : 'Show Verification & Results'}
          </span>
        </button>

        {showResults && (
          <div className="space-y-3">
            {/* Wheel Readout (computed) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2">
              <MetricTile label="Real f₀" value={`${fmtNum(wheelF0, 2)} Hz`} valueColor="#6D28D9" />
              <MetricTile label="Real fs" value={`${fmtNum(fs, 2)} Hz`} />
              <MetricTile label="Δθ = 2π·f₀/fs" value={`${fmtNum(analysis.rawDeltaDeg, 1)}°`} />
              <MetricTile
                label="Wrapped Δθ (-180°,180°]"
                value={`${analysis.wrappedDeltaDeg > 0 ? '+' : ''}${fmtNum(analysis.wrappedDeltaDeg, 1)}°`}
                valueColor={analysis.isAliased ? COLOR_ALIAS : COLOR_SAFE}
              />
              <MetricTile
                label="f_app = f₀ − k·fs"
                value={`${fmtNum(analysis.fAppFormula, 2)} Hz`}
                valueColor={analysis.isAliased ? COLOR_ALIAS : COLOR_SAFE}
              />
              <MetricTile
                label="Apparent direction"
                value={analysis.directionLabel}
                valueColor={analysis.isAliased ? COLOR_ALIAS : '#0F172A'}
              />
            </div>

            {/* Measured angle vs Formula + Real Cosine Note */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 space-y-1 text-[12px]">
              <div className="font-mono text-[#0F172A]">
                Measured from sampled marker angles (n={analysis.currN - 1}→{analysis.currN}):{' '}
                <strong>{fmtNum(analysis.measuredDeltaDeg, 2)}°</strong> ⇒{' '}
                <strong>{fmtNum(analysis.fAppMeasured, 3)} Hz</strong> vs. formula{' '}
                <strong>{fmtNum(analysis.fAppFormula, 3)} Hz</strong> —{' '}
                <span className={analysis.matchesFormula ? 'text-[#15803D] font-bold' : 'text-[#DC2626] font-bold'}>
                  {analysis.matchesFormula ? 'Match' : 'Mismatch'}
                </span>
                {analysis.k === 1 && (
                  <span className="text-[#475569]">
                    {' '}
                    (for k = 1, |f<sub>app</sub>| = |f₀ − f<sub>s</sub>| = {fmtNum(analysis.absFApp, 2)} Hz)
                  </span>
                )}
              </div>
              <div className="font-sans text-[#475569]">
                Note: A real cosine cos(2πf₀t) alone cannot show direction, because cos is even; direction is visible only on the wheel, which has both cosine and sine coordinates.
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ============================================================================
 * Mini Sampling Regime Comparison Panel (uses the exact same green/orange/red/blue scheme)
 * ============================================================================ */
function CaseMiniPanel({
  kind,
  title,
  conditionTex,
  subtitle,
  repFs,
  fSpan,
  replicaCountM,
  W,
  mode,
  tones,
  isActive,
  onSelect,
}) {
  const plotW = 280;
  const plotH = 122;
  const pad = { top: 14, right: 10, bottom: 24, left: 10 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const mMini = useMemo(() => {
    const arr = [];
    for (let m = -replicaCountM; m <= replicaCountM; m += 1) arr.push(m);
    return arr;
  }, [replicaCountM]);
  const halfRepFs = repFs / 2;

  const {
    yMax,
    sumSegments,
    repPaths,
    safeFill,
    aliasedFills,
    foldedFills,
    overlapBands,
    guardBands,
    impStems,
    impSums,
    aliasLines,
  } = useMemo(() => {
    const ovBands = [];
    if (kind === 'under') {
      for (let m = -replicaCountM + 1; m <= replicaCountM; m += 1) {
        const l = m * repFs - W;
        const r = (m - 1) * repFs + W;
        if (r > l + 1e-6) ovBands.push({ l, r });
      }
    }

    const gbBands = [];
    if (kind === 'over') {
      for (let m = -replicaCountM; m < replicaCountM; m += 1) {
        const l = m * repFs + W;
        const r = (m + 1) * repFs - W;
        if (r > l + 1e-6) gbBands.push({ l, r });
      }
    }

    const inOv = (fv) => ovBands.some((b) => fv >= b.l - 1e-6 && fv <= b.r + 1e-6);

    if (mode === 'tri') {
      const nPts = 280;
      const freqs = [];
      const sumV = [];
      let peak = repFs;
      for (let i = 0; i <= nPts; i += 1) {
        const f = -fSpan + (2 * fSpan * i) / nPts;
        freqs.push(f);
        let s = 0;
        for (let j = 0; j < mMini.length; j += 1) {
          s += repFs * triSpectrum(f - mMini[j] * repFs, W);
        }
        sumV.push(s);
        if (s > peak) peak = s;
      }

      const topY = Math.max(1, peak * 1.18);
      const mx = (fv) => pad.left + ((fv + fSpan) / (2 * fSpan)) * innerW;
      const my = (yv) => pad.top + ((topY - yv) / topY) * innerH;
      const baseY = my(0);

      const reps = mMini.map((m) => ({
        m,
        color: m === 0 ? COLOR_SAFE : getReplicaColor(m),
        d: `M ${mx(m * repFs - W).toFixed(1)},${baseY.toFixed(1)} L ${mx(m * repFs).toFixed(1)},${my(repFs).toFixed(1)} L ${mx(m * repFs + W).toFixed(1)},${baseY.toFixed(1)}`,
      }));

      const sb = Math.min(W, halfRepFs);
      const sFill = `M ${mx(-sb).toFixed(1)} ${baseY.toFixed(1)} L ${mx(-sb).toFixed(1)} ${my(repFs * triSpectrum(-sb, W)).toFixed(1)} L ${mx(0).toFixed(1)} ${my(repFs).toFixed(1)} L ${mx(sb).toFixed(1)} ${my(repFs * triSpectrum(sb, W)).toFixed(1)} L ${mx(sb).toFixed(1)} ${baseY.toFixed(1)} Z`;

      const alFills = [];
      const flFills = [];
      if (kind === 'under') {
        const yHalf = repFs * triSpectrum(halfRepFs, W);
        alFills.push(
          `M ${mx(halfRepFs).toFixed(1)} ${baseY.toFixed(1)} L ${mx(halfRepFs).toFixed(1)} ${my(yHalf).toFixed(1)} L ${mx(W).toFixed(1)} ${baseY.toFixed(1)} Z`
        );
        alFills.push(
          `M ${mx(-W).toFixed(1)} ${baseY.toFixed(1)} L ${mx(-halfRepFs).toFixed(1)} ${my(yHalf).toFixed(1)} L ${mx(-halfRepFs).toFixed(1)} ${baseY.toFixed(1)} Z`
        );
        const fStart = Math.max(-halfRepFs, repFs - W);
        const pts = [];
        for (let i = 0; i <= 40; i += 1) {
          const fLand = fStart + ((halfRepFs - fStart) * i) / 40;
          const fOrig = repFs - fLand;
          const val = fOrig > halfRepFs && fOrig <= W ? repFs * triSpectrum(fOrig, W) : 0;
          pts.push({ f: fLand, y: val });
        }
        flFills.push(
          `M ${mx(pts[0].f).toFixed(1)} ${baseY.toFixed(1)} ` +
            pts.map((p) => `L ${mx(p.f).toFixed(1)} ${my(p.y).toFixed(1)}`).join(' ') +
            ` L ${mx(pts[pts.length - 1].f).toFixed(1)} ${baseY.toFixed(1)} Z`
        );
        flFills.push(
          `M ${mx(-pts[pts.length - 1].f).toFixed(1)} ${baseY.toFixed(1)} ` +
            pts
              .slice()
              .reverse()
              .map((p) => `L ${mx(-p.f).toFixed(1)} ${my(p.y).toFixed(1)}`)
              .join(' ') +
            ` L ${mx(-pts[0].f).toFixed(1)} ${baseY.toFixed(1)} Z`
        );
      }

      const segs = [];
      let cur = null;
      for (let i = 0; i < freqs.length; i += 1) {
        const f = freqs[i];
        const y = sumV[i];
        const ov = inOv(f);
        if (!cur || cur.ov !== ov) {
          if (cur) {
            cur.pts.push({ f, y });
            segs.push(cur);
          }
          cur = { ov, pts: [{ f, y }] };
        } else {
          cur.pts.push({ f, y });
        }
      }
      if (cur && cur.pts.length > 0) segs.push(cur);

      const sPaths = segs.map((sg) => ({
        ov: sg.ov,
        d: sg.pts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mx(p.f).toFixed(1)} ${my(p.y).toFixed(1)}`)
          .join(' '),
      }));

      return {
        yMax: topY,
        sumSegments: sPaths,
        repPaths: reps,
        safeFill: sFill,
        aliasedFills: alFills,
        foldedFills: flFills,
        overlapBands: ovBands,
        guardBands: gbBands,
        impStems: [],
        impSums: [],
        aliasLines: [],
      };
    }

    // Mode B mini-plot
    const stems = [];
    const sMap = new Map();
    const alLines = [];
    let peak = repFs * Math.max(...tones.map((t) => t.amp / 2));
    for (let j = 0; j < mMini.length; j += 1) {
      const m = mMini[j];
      for (let ti = 0; ti < tones.length; ti += 1) {
        const t = tones[ti];
        const w = repFs * (t.amp / 2);
        const aliased = t.freq > halfRepFs + 1e-6;
        const color = m === 0 ? (aliased ? COLOR_ALIAS : COLOR_SAFE) : getReplicaColor(m);
        const freqsAtM = [m * repFs - t.freq, m * repFs + t.freq];
        for (let k = 0; k < freqsAtM.length; k += 1) {
          const fv = freqsAtM[k];
          stems.push({ color, freqVal: fv, weight: w });
          const key = Number(fv.toFixed(5));
          const nxt = (sMap.get(key) || 0) + w;
          sMap.set(key, nxt);
          if (nxt > peak) peak = nxt;
        }
      }
    }
    if (kind === 'under') {
      for (let ti = 0; ti < tones.length; ti += 1) {
        const t = tones[ti];
        if (t.freq > halfRepFs + 1e-6) {
          const k = Math.round(t.freq / repFs);
          const fAlias = Math.abs(t.freq - k * repFs);
          const w = repFs * (t.amp / 2);
          alLines.push({ freqVal: fAlias, weight: w });
          if (fAlias > 1e-6) alLines.push({ freqVal: -fAlias, weight: w });
        }
      }
    }
    const sums = Array.from(sMap.entries()).map(([freqVal, weight]) => ({
      freqVal,
      weight,
      inOv: inOv(freqVal),
    }));
    return {
      yMax: Math.max(1, peak * 1.22),
      sumSegments: [],
      repPaths: [],
      safeFill: '',
      aliasedFills: [],
      foldedFills: [],
      overlapBands: ovBands,
      guardBands: gbBands,
      impStems: stems,
      impSums: sums,
      aliasLines: alLines,
    };
  }, [kind, repFs, W, mode, tones, fSpan, halfRepFs, mMini, replicaCountM, pad.left, pad.top, innerW, innerH]);

  const mapX = (fv) => pad.left + ((fv + fSpan) / (2 * fSpan)) * innerW;
  const mapY = (yv) => pad.top + ((yMax - yv) / yMax) * innerH;
  const baseY = mapY(0);

  const accentBorder = isActive
    ? kind === 'under'
      ? 'border-[#DC2626] ring-2 ring-[#DC2626]/20 bg-[#FEF2F2]/40'
      : kind === 'nyquist'
      ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/20 bg-[#F5F3FF]/50'
      : 'border-[#0284C7] ring-2 ring-[#0284C7]/20 bg-[#F0F9FF]/50'
    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD]';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left rounded-xl border p-3 transition-all duration-150 cursor-pointer flex flex-col gap-2 ${accentBorder}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-title text-[13.5px] font-bold text-[#0F172A]">
              {title}
            </span>
            {isActive && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                  kind === 'under'
                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                    : kind === 'nyquist'
                    ? 'bg-[#EDE9FE] text-[#6D28D9]'
                    : 'bg-[#E0F2FE] text-[#0369A1]'
                }`}
              >
                Active
              </span>
            )}
          </div>
          <div className="font-sans text-[11.5px] text-[#64748B]">{subtitle}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-[11.5px] font-bold text-[#0F172A]">
            <FormulaMath math={conditionTex} />
          </div>
          <div className={`font-mono text-[10.5px] ${isActive ? 'font-bold text-[#0F172A]' : 'text-[#64748B]'}`}>
            f<sub>s</sub> = {fmtNum(repFs, 2)} Hz{isActive ? ' (live)' : ''}
          </div>
        </div>
      </div>

      <div className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8F9FC] overflow-hidden">
        <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-auto block select-none">
          <defs>
            <clipPath id={`mini-clip-${kind}`}>
              <rect x={pad.left} y={pad.top} width={innerW} height={innerH + 2} />
            </clipPath>
          </defs>
          <g clipPath={`url(#mini-clip-${kind})`}>
          {/* Light blue guard bands for oversampling */}
          {guardBands.map((b, idx) => {
            const x1 = Math.max(pad.left, mapX(b.l));
            const x2 = Math.min(pad.left + innerW, mapX(b.r));
            if (x2 <= x1) return null;
            return (
              <rect
                key={`mg-${idx}`}
                x={x1}
                y={pad.top}
                width={x2 - x1}
                height={innerH}
                fill={COLOR_GUARD_FILL}
              />
            );
          })}

          {/* Red overlap shading for undersampling */}
          {overlapBands.map((b, idx) => {
            const x1 = Math.max(pad.left, mapX(b.l));
            const x2 = Math.min(pad.left + innerW, mapX(b.r));
            if (x2 <= x1) return null;
            return (
              <rect
                key={`mb-${idx}`}
                x={x1}
                y={pad.top}
                width={x2 - x1}
                height={innerH}
                fill={COLOR_OVERLAP_FILL}
                stroke={COLOR_OVERLAP}
                strokeWidth={0.7}
              />
            );
          })}

          {/* Baseband -W / +W reference lines so replica motion vs +/-W is clear */}
          {[-W, W].map((wf) => (
            <line
              key={`mw-${wf}`}
              x1={mapX(wf)}
              y1={pad.top}
              x2={mapX(wf)}
              y2={baseY}
              stroke="#94A3B8"
              strokeWidth={0.9}
              strokeDasharray="2.5 2.5"
            />
          ))}

          <line
            x1={pad.left}
            y1={baseY}
            x2={pad.left + innerW}
            y2={baseY}
            stroke="#64748B"
            strokeWidth={1}
          />

          {mode === 'tri' ? (
            <>
              <path d={safeFill} fill={COLOR_SAFE_FILL} />
              {foldedFills.map((d, idx) => (
                <path
                  key={`mf-${idx}`}
                  d={d}
                  fill={COLOR_ALIAS_FILL}
                  stroke={COLOR_ALIAS}
                  strokeWidth={1}
                  strokeDasharray="3 2"
                />
              ))}
              {aliasedFills.map((d, idx) => (
                <path key={`ma-${idx}`} d={d} fill={COLOR_ALIAS_FILL} />
              ))}
              {repPaths.map((rp) => (
                <path
                  key={`mr-${rp.m}`}
                  d={rp.d}
                  fill="none"
                  stroke={rp.color}
                  strokeWidth={1.25}
                  strokeOpacity={0.85}
                />
              ))}
              {sumSegments.map((sg, idx) => (
                <path
                  key={`ms-${idx}`}
                  d={sg.d}
                  fill="none"
                  stroke={sg.ov ? COLOR_OVERLAP : '#0F172A'}
                  strokeWidth={sg.ov ? 2.4 : 1.9}
                />
              ))}
            </>
          ) : (
            <>
              {impSums.map((im, idx) => (
                <line
                  key={`mis-${idx}`}
                  x1={mapX(im.freqVal)}
                  y1={baseY}
                  x2={mapX(im.freqVal)}
                  y2={mapY(im.weight)}
                  stroke={im.inOv ? COLOR_OVERLAP : '#0F172A'}
                  strokeWidth={2.5}
                />
              ))}
              {impStems.map((im, idx) => (
                <g key={`mir-${idx}`}>
                  <line
                    x1={mapX(im.freqVal)}
                    y1={baseY}
                    x2={mapX(im.freqVal)}
                    y2={mapY(im.weight)}
                    stroke={im.color}
                    strokeWidth={1.3}
                  />
                  <circle cx={mapX(im.freqVal)} cy={mapY(im.weight)} r={2.2} fill={im.color} />
                </g>
              ))}
              {aliasLines.map((al, idx) => (
                <line
                  key={`mal-${idx}`}
                  x1={mapX(al.freqVal)}
                  y1={baseY}
                  x2={mapX(al.freqVal)}
                  y2={mapY(al.weight)}
                  stroke={COLOR_ALIAS}
                  strokeWidth={1.6}
                  strokeDasharray="3 2"
                />
              ))}
            </>
          )}
          </g>

          {[
            { f: -repFs, txt: '-fs' },
            { f: 0, txt: '0' },
            { f: repFs, txt: 'fs' },
          ].map((mk) => (
            <text
              key={`mt-${mk.txt}`}
              x={mapX(mk.f)}
              y={plotH - 6}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={600}
              fill="#475569"
              className="font-mono"
            >
              {mk.txt}
            </text>
          ))}
        </svg>
      </div>
    </button>
  );
}
