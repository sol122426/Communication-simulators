// Student 2 simulation: 5.2 Pulse Modulation (PAM, PWM, PPM)
import React, { useState, useMemo, useCallback } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ChartBox, { usePlotSize } from '../../components/platform/ChartBox.jsx';
import {
  FormulaMath,
  MetricTile,
  SimMainRow,
  SimGraphsColumn,
  SimAsidePanel,
} from '../../components/platform/SimulationLayout.jsx';

/* ============================================================================
 * Consistent Signal Color System (shared across every panel & verification)
 * ============================================================================ */
const COLOR_MESSAGE = '#64748B';
const COLOR_SAMPLES = '#7C3AED';
const COLOR_PAM = '#4F46E5';
const COLOR_PWM = '#EA580C';
const COLOR_PPM = '#16A34A';
const COLOR_HIGHLIGHT = '#D97706';
const COLOR_HIGHLIGHT_FILL = 'rgba(245, 158, 11, 0.18)';

const DEFAULTS = {
  am: 2.0,
  fm: 1.0,
  tsamp: 0.1,
  tau: 0.03,
  tau0: 0.035,
  kw: 0.01,
  kp: 0.012,
  timeWindow: 1.0,
  tStart: 0.0,
};

const PULSE_MOD_REFERENCE_SECTIONS = [
  {
    id: 'analog-pulse-modulation',
    number: '01',
    title: 'Analog Pulse Modulation (PAM, PWM, PPM)',
    summary: 'Modulating pulse amplitude, width, or position using discrete samples x[n] = m(n·Tsamp).',
    paragraphs: [
      'Given a continuous-time message $m(t)$, uniform samples $x[n] = m(n \\cdot T_{\\text{samp}})$ are taken every $T_{\\text{samp}}$ seconds and used to modulate a periodic pulse train.',
      'In Pulse-Amplitude Modulation (PAM), the message amplitude scales the height of each pulse while pulse width and timing remain fixed.',
      'In Pulse-Width Modulation (PWM) and Pulse-Position Modulation (PPM), the message varies pulse timing (duration or position) while keeping the nominal pulse amplitude constant.',
    ],
  },
  {
    id: 'pam-definition',
    number: '02',
    title: 'Pulse-Amplitude Modulation (PAM)',
    summary: 'Rectangular pulses of width τ weighted by the sampled message values x[n].',
    paragraphs: [
      'Each pulse $p(t - n T_{\\text{samp}})$ is a rectangular pulse of width $\\tau < T_{\\text{samp}}$ and unit height, multiplied by the sample value $x[n]$.',
    ],
    equations: [
      {
        label: 'PAM Signal Equation & Sample Values',
        tex: 'x[n] = m(n \\cdot T_{\\text{samp}}), \\qquad s_{\\text{PAM}}(t) = \\sum_{n} x[n]\\,p(t - n\\,T_{\\text{samp}})',
      },
    ],
  },
  {
    id: 'pwm-ppm-definition',
    number: '03',
    title: 'Pulse-Width (PWM) & Pulse-Position (PPM) Modulation',
    summary: 'Constant nominal amplitude with message-dependent pulse duration or position.',
    paragraphs: [
      'In PWM, the message varies each pulse’s duration inside its time slot $[n T_{\\text{samp}}, (n+1) T_{\\text{samp}}]$ while the nominal pulse amplitude remains constant.',
      'In PPM, the message shifts each pulse’s time position inside its slot while pulse width and nominal amplitude remain constant.',
      'Linear mapping chosen for this simulation; the slides only state that width or position varies with the message: $\\text{width}_n = \\tau_0 + k_w x[n]$ and $\\text{shift}_n = k_p x[n]$.',
      'Timing accuracy matters to detection because information in PWM and PPM is carried by pulse edge timing rather than pulse amplitude.',
    ],
  },
];

/* ============================================================================
 * Formatting & Axis Helpers
 * ============================================================================ */
function fmtNum(val, decimals = 3) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(decimals));
  return Object.is(rounded, -0) ? (0).toFixed(decimals) : rounded.toFixed(decimals);
}

function fmtTrim(val, maxDecimals = 4) {
  if (!Number.isFinite(val)) return '—';
  const rounded = Number(val.toFixed(maxDecimals));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function computeNiceStep(span, targetTicks = 4) {
  if (!(span > 0)) return 1;
  const raw = span / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3) return 2 * pow;
  if (norm < 7) return 5 * pow;
  return 10 * pow;
}

function generateTicks(minVal, maxVal, targetTicks = 4) {
  const step = computeNiceStep(maxVal - minVal, targetTicks);
  const start = Math.ceil(minVal / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= maxVal + step * 1e-9; v += step) {
    const clean = Math.abs(v) < step * 1e-6 ? 0 : Number(v.toFixed(6));
    ticks.push(clean);
  }
  return ticks;
}

function evalMessage(t, am, fm) {
  return am * Math.sin(2 * Math.PI * fm * t);
}

/* ============================================================================
 * Reusable Slider + Numeric Input Row (>= 12px fonts)
 * ============================================================================ */
function ParamSliderNumeric({
  id,
  label,
  symbol,
  unit = '',
  min,
  max,
  step,
  value,
  onChange,
  decimals = 3,
  hint = null,
}) {
  const [text, setText] = useState(fmtTrim(value, decimals));
  const [isFocused, setIsFocused] = useState(false);

  React.useEffect(() => {
    if (!isFocused) {
      setText(fmtTrim(value, decimals));
    }
  }, [value, decimals, isFocused]);

  const handleTextChange = (e) => {
    const raw = e.target.value;
    setText(raw);
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed));
      onChange(clamped);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseFloat(text);
    if (!Number.isFinite(parsed)) {
      setText(fmtTrim(value, decimals));
    } else {
      const clamped = Math.max(min, Math.min(max, parsed));
      onChange(clamped);
      setText(fmtTrim(clamped, decimals));
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-sans text-[12.5px] font-medium text-[#1E293B]">
          {label}
          {symbol && <span className="text-[#6D28D9] font-semibold ml-1">{symbol}</span>}
        </label>
        <div className="inline-flex items-center gap-1 shrink-0">
          <input
            id={`${id}-num`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={text}
            onFocus={() => setIsFocused(true)}
            onChange={handleTextChange}
            onBlur={handleBlur}
            aria-label={`${label} numeric input`}
            className="w-20 px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[12px] font-bold text-[#6D28D9] text-right tabular-nums focus:outline-none focus:border-[#7C3AED]"
          />
          {unit && <span className="font-mono text-[12px] text-[#475569]">{unit}</span>}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer"
      />
      {hint && <div className="font-sans text-[12px] text-[#475569] leading-[1.35]">{hint}</div>}
    </div>
  );
}

/* ============================================================================
 * Main Simulation Component
 * ============================================================================ */
export default function Sim5_2_PulseModulation({
  isExpanded = false,
  onToggleExpand,
}) {
  const [activeTab, setActiveTab] = useState('simulation');

  // Core message & sampling parameters
  const [am, setAm] = useState(DEFAULTS.am);
  const [fm, setFm] = useState(DEFAULTS.fm);
  const [tsamp, setTsamp] = useState(DEFAULTS.tsamp);
  const [tau, setTau] = useState(DEFAULTS.tau);

  // PWM & PPM linear mapping parameters
  const [tau0, setTau0] = useState(DEFAULTS.tau0);
  const [kw, setKw] = useState(DEFAULTS.kw);
  const [kp, setKp] = useState(DEFAULTS.kp);

  // Time window zoom & start
  const [timeWindow, setTimeWindow] = useState(DEFAULTS.timeWindow);
  const [tStart, setTStart] = useState(DEFAULTS.tStart);

  // Per-plot m(t) overlay toggles for PAM, PWM, PPM
  const [messageOverlay, setMessageOverlay] = useState({
    pam: true,
    pwm: true,
    ppm: true,
  });

  // Linked pulse highlight (hover or click across any plot / table)
  const [hoveredPulseN, setHoveredPulseN] = useState(null);
  const [selectedPulseN, setSelectedPulseN] = useState(null);

  // Hide / Show Live Numeric Value & Verification (matching Sampling & Aliasing layout)
  const [showLiveNumeric, setShowLiveNumeric] = useState(false);
  const [showVerification, setShowVerification] = useState(false);

  // Enforced constraint: tau < Tsamp
  const maxTau = useMemo(() => Math.max(0.002, Number((tsamp * 0.94).toFixed(4))), [tsamp]);
  const effectiveTau = Math.min(tau, maxTau);

  const handleTsampChange = useCallback((nextTsamp) => {
    const cleanTs = Math.max(0.02, Math.min(0.5, Number(nextTsamp.toFixed(4))));
    setTsamp(cleanTs);
    const nextMaxTau = Math.max(0.002, Number((cleanTs * 0.94).toFixed(4)));
    setTau((prev) => Math.min(prev, nextMaxTau));
    setTau0((prev) => Math.min(prev, Math.max(0.002, Number((cleanTs * 0.9).toFixed(4)))));
  }, []);

  const handleTauChange = useCallback(
    (nextTau) => {
      const clean = Math.max(0.002, Math.min(maxTau, Number(nextTau.toFixed(4))));
      setTau(clean);
    },
    [maxTau]
  );

  const handleReset = useCallback(() => {
    setAm(DEFAULTS.am);
    setFm(DEFAULTS.fm);
    setTsamp(DEFAULTS.tsamp);
    setTau(DEFAULTS.tau);
    setTau0(DEFAULTS.tau0);
    setKw(DEFAULTS.kw);
    setKp(DEFAULTS.kp);
    setTimeWindow(DEFAULTS.timeWindow);
    setTStart(DEFAULTS.tStart);
    setMessageOverlay({ pam: true, pwm: true, ppm: true });
    setHoveredPulseN(null);
    setSelectedPulseN(null);
    setShowLiveNumeric(false);
    setShowVerification(false);
  }, []);

  const toggleMsgOverlay = useCallback((key) => {
    setMessageOverlay((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const activeHighlightN = hoveredPulseN !== null ? hoveredPulseN : selectedPulseN;

  const handlePulseClick = useCallback((n) => {
    setSelectedPulseN((prev) => (prev === n ? null : n));
  }, []);

  const tEnd = tStart + timeWindow;
  const fs = 1 / tsamp;

  // Compute all pulses & verification metrics live from slides 19-21 definitions
  const computedData = useMemo(() => {
    const startN = Math.max(0, Math.floor(tStart / tsamp - 1e-9));
    const endN = Math.floor((tEnd - 1e-9) / tsamp);
    const pulses = [];
    const nominalAmp = 1.0;

    let pamMaxMismatch = 0;
    let pwmClippedCount = 0;
    let ppmClippedCount = 0;

    for (let n = startN; n <= endN; n += 1) {
      const tn = n * tsamp;
      const slotEnd = (n + 1) * tsamp;
      if (slotEnd <= tStart + 1e-9 || tn >= tEnd - 1e-9) continue;

      const xn = evalMessage(tn, am, fm);

      // PAM: s_PAM(t) = sum x[n] * p(t - n*Tsamp), rectangular p(t) of width tau
      const pamAmp = xn;
      const pamMismatch = Math.abs(pamAmp - xn);
      if (pamMismatch > pamMaxMismatch) pamMaxMismatch = pamMismatch;

      // PWM: width_n = tau0 + kw * x[n] inside slot [tn, tn + Tsamp]
      const pwmRawWidth = tau0 + kw * xn;
      const pwmClipped = pwmRawWidth < 0 || pwmRawWidth > tsamp;
      if (pwmClipped) pwmClippedCount += 1;
      const pwmWidth = Math.max(0, Math.min(tsamp, pwmRawWidth));
      const pwmStart = tn;
      const pwmEnd = tn + pwmWidth;

      // PPM: nominal pulse centered in slot [tn, tn + Tsamp] with width effectiveTau, shifted by shift_n = kp * x[n]
      const ppmWidth = effectiveTau;
      const ppmNominalStart = tn + (tsamp - ppmWidth) / 2;
      const ppmRawShift = kp * xn;
      const ppmRawStart = ppmNominalStart + ppmRawShift;
      const ppmRawEnd = ppmRawStart + ppmWidth;
      const minStart = tn;
      const maxStart = tn + tsamp - ppmWidth;
      const ppmClipped = ppmRawStart < minStart - 1e-9 || ppmRawEnd > slotEnd + 1e-9;
      if (ppmClipped) ppmClippedCount += 1;
      const ppmStart = Math.max(minStart, Math.min(maxStart, ppmRawStart));
      const ppmEnd = ppmStart + ppmWidth;
      const ppmActualShift = ppmStart - ppmNominalStart;

      pulses.push({
        n,
        tn,
        slotEnd,
        xn,
        pamAmp,
        pamMismatch,
        pwmRawWidth,
        pwmWidth,
        pwmStart,
        pwmEnd,
        pwmClipped,
        pwmAmp: pwmWidth > 0 ? nominalAmp : 0,
        ppmWidth,
        ppmNominalStart,
        ppmRawShift,
        ppmActualShift,
        ppmStart,
        ppmEnd,
        ppmClipped,
        ppmAmp: nominalAmp,
      });
    }

    const activePwmAmps = pulses.filter((p) => p.pwmWidth > 0).map((p) => p.pwmAmp);
    const pwmMinAmp = activePwmAmps.length > 0 ? Math.min(...activePwmAmps) : 0;
    const pwmMaxAmp = activePwmAmps.length > 0 ? Math.max(...activePwmAmps) : 0;
    const ppmAmps = pulses.map((p) => p.ppmAmp);
    const ppmMinAmp = ppmAmps.length > 0 ? Math.min(...ppmAmps) : 0;
    const ppmMaxAmp = ppmAmps.length > 0 ? Math.max(...ppmAmps) : 0;

    return {
      pulses,
      pamMaxMismatch,
      pwmClippedCount,
      ppmClippedCount,
      pwmMinAmp,
      pwmMaxAmp,
      ppmMinAmp,
      ppmMaxAmp,
      nominalAmp,
    };
  }, [tStart, tEnd, tsamp, effectiveTau, am, fm, tau0, kw, kp]);

  const totalClipped = computedData.pwmClippedCount + computedData.ppmClippedCount;
  const inlineMetaText = `m(t) = ${fmtTrim(am, 2)}·sin(2π·${fmtTrim(fm, 2)}t) · Tsamp = ${fmtNum(tsamp, 3)} s (fs = ${fmtNum(fs, 2)} Hz) · τ = ${fmtNum(effectiveTau, 3)} s`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-3.5">
      <SimMainRow className="lg:grid-cols-[minmax(0,1fr)_285px] xl:grid-cols-[minmax(0,1fr)_305px]">
        {/* LEFT SEPARATELY SCROLLABLE SIMULATION STAGE: m(t), PAM, PWM, PPM stacked & time-aligned + Verification */}
        <SimGraphsColumn>
          {/* Linked Pulse Status Bar */}
          <div className="w-full rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[#1E293B]">
            <div className="flex flex-wrap items-center gap-2 font-sans text-[12.5px]">
              <span className="font-semibold text-[#0F172A]">Linked Pulse Highlight:</span>
              {activeHighlightN !== null ? (
                (() => {
                  const p = computedData.pulses.find((item) => item.n === activeHighlightN);
                  return p ? (
                    <span className="font-mono text-[12.5px] font-semibold text-[#B45309] bg-[#FEF3C7] border border-[#FCD34D] px-2.5 py-0.5 rounded-lg">
                      n = {p.n} · t = {fmtNum(p.tn, 3)} s · x[{p.n}] = {fmtNum(p.xn, 3)}
                      {selectedPulseN === p.n ? ' (pinned)' : ' (hover)'}
                    </span>
                  ) : null;
                })()
              ) : (
                <span className="text-[#475569]">
                  Hover or click any pulse <span className="font-mono">n</span> in any plot or table to highlight it across all stacked plots.
                </span>
              )}
            </div>
            {selectedPulseN !== null && (
              <button
                type="button"
                onClick={() => setSelectedPulseN(null)}
                className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#7C3AED] hover:text-[#6D28D9] font-sans text-[12px] font-semibold text-[#334155] cursor-pointer"
              >
                Clear Pin
              </button>
            )}
          </div>

          {/* 1. Top Plot: Message m(t) & Samples x[n] = m(n·Tsamp) */}
          <AlignedPulsePlot
            kind="message"
            title="Message m(t) = Am·sin(2π fm t) & Samples x[n] = m(n·Tsamp)"
            color={COLOR_SAMPLES}
            am={am}
            fm={fm}
            tsamp={tsamp}
            tau={effectiveTau}
            tStart={tStart}
            tEnd={tEnd}
            pulses={computedData.pulses}
            showMessage={true}
            activeHighlightN={activeHighlightN}
            onHoverPulse={setHoveredPulseN}
            onClickPulse={handlePulseClick}
          />

          {/* 2. Stacked Plot: PAM */}
          <div className="space-y-1.5">
            <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans text-[12.5px] text-[#334155]">
                <strong className="text-[#0F172A]">PAM:</strong> rectangular pulse p(t) of width τ with pulse amplitude equal to x[n].
              </span>
              <FormulaMath math="s_{\text{PAM}}(t) = \sum_{n} x[n]\,p(t - n\,T_{\text{samp}})" />
            </div>
            <AlignedPulsePlot
              kind="pam"
              title="PAM: Pulse-Amplitude Modulation"
              color={COLOR_PAM}
              am={am}
              fm={fm}
              tsamp={tsamp}
              tau={effectiveTau}
              tStart={tStart}
              tEnd={tEnd}
              pulses={computedData.pulses}
              showMessage={messageOverlay.pam}
              activeHighlightN={activeHighlightN}
              onHoverPulse={setHoveredPulseN}
              onClickPulse={handlePulseClick}
              headerActions={
                <OverlayToggleButton
                  active={messageOverlay.pam}
                  onToggle={() => toggleMsgOverlay('pam')}
                />
              }
            />
          </div>

          {/* 3. Stacked Plot: PWM */}
          <div className="space-y-1.5">
            <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-sans text-[12.5px] text-[#334155]">
                  <strong className="text-[#0F172A]">PWM:</strong> the message varies the pulse duration (<span className="font-mono">width_n = τ₀ + kw·x[n]</span>); nominal amplitude is constant.
                </div>
                <div className="font-sans text-[12px] font-medium text-[#9A3412]">
                  Linear mapping chosen for this simulation; the slides only state that width or position varies with the message.
                </div>
              </div>
              {computedData.pwmClippedCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] font-mono text-[12px] font-bold text-[#B91C1C]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Clipped: {computedData.pwmClippedCount}
                </span>
              )}
            </div>
            <AlignedPulsePlot
              kind="pwm"
              title="PWM: Pulse-Width Modulation"
              color={COLOR_PWM}
              am={am}
              fm={fm}
              tsamp={tsamp}
              tau={effectiveTau}
              tStart={tStart}
              tEnd={tEnd}
              pulses={computedData.pulses}
              showMessage={messageOverlay.pwm}
              activeHighlightN={activeHighlightN}
              onHoverPulse={setHoveredPulseN}
              onClickPulse={handlePulseClick}
              headerActions={
                <OverlayToggleButton
                  active={messageOverlay.pwm}
                  onToggle={() => toggleMsgOverlay('pwm')}
                />
              }
            />
          </div>

          {/* 4. Stacked Plot: PPM */}
          <div className="space-y-1.5">
            <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-sans text-[12.5px] text-[#334155]">
                  <strong className="text-[#0F172A]">PPM:</strong> the message varies the pulse position (<span className="font-mono">shift_n = kp·x[n]</span>); nominal amplitude is constant.
                </div>
                <div className="font-sans text-[12px] font-medium text-[#166534]">
                  Linear mapping chosen for this simulation; the slides only state that width or position varies with the message.
                </div>
              </div>
              {computedData.ppmClippedCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] font-mono text-[12px] font-bold text-[#B91C1C]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Clipped: {computedData.ppmClippedCount}
                </span>
              )}
            </div>
            <AlignedPulsePlot
              kind="ppm"
              title="PPM: Pulse-Position Modulation"
              color={COLOR_PPM}
              am={am}
              fm={fm}
              tsamp={tsamp}
              tau={effectiveTau}
              tStart={tStart}
              tEnd={tEnd}
              pulses={computedData.pulses}
              showMessage={messageOverlay.ppm}
              activeHighlightN={activeHighlightN}
              onHoverPulse={setHoveredPulseN}
              onClickPulse={handlePulseClick}
              headerActions={
                <OverlayToggleButton
                  active={messageOverlay.ppm}
                  onToggle={() => toggleMsgOverlay('ppm')}
                />
              }
            />
          </div>

          {/* VERIFICATION SECTION BELOW SIMULATION (Hide/Show button like Sampling & Aliasing) */}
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
              <FormulaMath math="x[n] = m(n \cdot T_{\text{samp}}), \qquad s_{\text{PAM}}(t) = \sum_{n} x[n]\,p(t - n\,T_{\text{samp}})" />
            </div>

            {showVerification && (
              <div className="space-y-4 pt-3 border-t border-[#F1F5F9]">
                {/* Summary Tiles: 1. PAM Mismatch, 2. PWM Constant Amp, 3. PPM Constant Amp, 4. Clipped Pulses */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] p-3.5 space-y-1">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#3730A3] block">
                      1. PAM Max Mismatch
                    </span>
                    <div className="font-mono text-[18px] font-bold text-[#4F46E5] tabular-nums">
                      {fmtNum(computedData.pamMaxMismatch, 6)}
                    </div>
                    <div className="font-sans text-[12px] text-[#312E81]">
                      Largest |amplitude − x[n]| across all pulses
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3.5 space-y-1">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#9A3412] block">
                      2. PWM Amplitude
                    </span>
                    <div className="font-mono text-[15px] font-bold text-[#EA580C] tabular-nums">
                      min {fmtNum(computedData.pwmMinAmp, 3)} · max {fmtNum(computedData.pwmMaxAmp, 3)}
                    </div>
                    <div className="font-sans text-[12px] text-[#7C2D12]">
                      Constant nominal amplitude across pulses
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 space-y-1">
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#166534] block">
                      3. PPM Amplitude
                    </span>
                    <div className="font-mono text-[15px] font-bold text-[#16A34A] tabular-nums">
                      min {fmtNum(computedData.ppmMinAmp, 3)} · max {fmtNum(computedData.ppmMaxAmp, 3)}
                    </div>
                    <div className="font-sans text-[12px] text-[#14532D]">
                      Constant nominal amplitude across pulses
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border p-3.5 space-y-1 ${
                      totalClipped === 0
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                        : 'border-[#FECACA] bg-[#FEF2F2]'
                    }`}
                  >
                    <span className="font-sans text-[12px] font-semibold uppercase tracking-wide text-[#475569] block">
                      4. Clipped Pulses
                    </span>
                    <div
                      className={`font-mono text-[15px] font-bold tabular-nums ${
                        totalClipped === 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      PWM: {computedData.pwmClippedCount} · PPM: {computedData.ppmClippedCount}
                    </div>
                    <div className="font-sans text-[12px] text-[#334155]">
                      {totalClipped === 0
                        ? 'All pulses stay within their time slot'
                        : 'Total clipped pulses: ' + totalClipped}
                    </div>
                  </div>
                </div>

                {/* Combined Per-Pulse Verification Table (1. PAM, 2. PWM, 3. PPM, 4. Clipped) */}
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-title text-[14.5px] font-bold text-[#0F172A]">
                      Sample &amp; Pulse Verification Table (PAM, PWM, PPM)
                    </h3>
                    <span className="font-sans text-[12px] text-[#475569]">
                      Hover or click any row <span className="font-mono">n</span> to highlight pulse <span className="font-mono">n</span> in all plots
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
                    <table className="w-full text-left border-collapse font-mono text-[12px] tabular-nums">
                      <thead className="sticky top-0 bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#0F172A]">
                        <tr>
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">n</th>
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">x[n]</th>
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">PAM Amp</th>
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">PWM Width (s)</th>
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">PPM Shift (s)</th>
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">Slot Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] text-[#334155]">
                        {computedData.pulses.map((p) => {
                          const isHighlighted = activeHighlightN === p.n;
                          const isClipped = p.pwmClipped || p.ppmClipped;
                          return (
                            <tr
                              key={p.n}
                              onMouseEnter={() => setHoveredPulseN(p.n)}
                              onMouseLeave={() => setHoveredPulseN(null)}
                              onClick={() => handlePulseClick(p.n)}
                              className={`cursor-pointer transition-colors ${
                                isHighlighted
                                  ? 'bg-[#FEF3C7] text-[#0F172A]'
                                  : isClipped
                                  ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                                  : 'hover:bg-[#F5F3FF]'
                              }`}
                            >
                              <td className="py-2 px-2.5 font-bold text-[#0F172A]">{p.n}</td>
                              <td className="py-2 px-2.5">{fmtNum(p.xn, 4)}</td>
                              <td className="py-2 px-2.5 text-[#4F46E5] font-semibold">
                                {fmtNum(p.pamAmp, 4)}
                              </td>
                              <td className="py-2 px-2.5 text-[#EA580C]">
                                {fmtNum(p.pwmWidth, 4)}
                                {p.pwmClipped ? ` (raw ${fmtNum(p.pwmRawWidth, 4)})` : ''}
                              </td>
                              <td className="py-2 px-2.5 text-[#16A34A]">
                                {p.ppmActualShift >= 0 ? '+' : ''}
                                {fmtNum(p.ppmActualShift, 4)}
                                {p.ppmClipped ? ` (raw ${fmtNum(p.ppmRawShift, 4)})` : ''}
                              </td>
                              <td className="py-2 px-2.5">
                                {isClipped ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEE2E2] text-[#B91C1C] font-sans text-[12px] font-semibold">
                                    Clipped
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-sans text-[12px] font-semibold">
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    OK
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {computedData.pulses.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-4 px-3 text-center font-sans text-[13px] text-[#475569]">
                              No pulses inside the current time window. Increase window span or adjust start time.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </section>
        </SimGraphsColumn>

        {/* RIGHT SEPARATELY SCROLLABLE PARAMETER RAIL */}
        <SimAsidePanel ariaLabel="Pulse Modulation Parameters">
          {/* Message Signal Controls */}
          <div className="space-y-3">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              Message Signal m(t)
            </h2>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-center">
              <FormulaMath math="m(t) = A_m \sin(2\pi f_m t)" />
            </div>
            <ParamSliderNumeric
              id="param-am"
              label="Amplitude"
              symbol="Am"
              min={0.2}
              max={5.0}
              step={0.1}
              value={am}
              onChange={setAm}
              decimals={2}
            />
            <ParamSliderNumeric
              id="param-fm"
              label="Frequency"
              symbol="fm"
              unit="Hz"
              min={0.2}
              max={10.0}
              step={0.1}
              value={fm}
              onChange={setFm}
              decimals={2}
            />
          </div>

          {/* Sampling & Pulse Width */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-3">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              Sampling &amp; Pulse Width
            </h2>
            <ParamSliderNumeric
              id="param-tsamp"
              label="Sampling interval"
              symbol="Tsamp"
              unit="s"
              min={0.02}
              max={0.5}
              step={0.005}
              value={tsamp}
              onChange={handleTsampChange}
              decimals={3}
              hint={`fs = 1/Tsamp = ${fmtNum(fs, 2)} Hz`}
            />
            <ParamSliderNumeric
              id="param-tau"
              label="Pulse width"
              symbol="τ"
              unit="s"
              min={0.002}
              max={maxTau}
              step={0.002}
              value={effectiveTau}
              onChange={handleTauChange}
              decimals={3}
              hint={`Constrained to τ < Tsamp (max ${fmtNum(maxTau, 3)} s)`}
            />
          </div>

          {/* PWM & PPM Mapping Controls */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-3">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              PWM &amp; PPM Mapping
            </h2>
            <ParamSliderNumeric
              id="param-tau0"
              label="Nominal PWM width"
              symbol="τ₀"
              unit="s"
              min={0.002}
              max={Math.max(0.004, Number((tsamp * 0.92).toFixed(4)))}
              step={0.002}
              value={tau0}
              onChange={setTau0}
              decimals={3}
            />
            <ParamSliderNumeric
              id="param-kw"
              label="PWM sensitivity"
              symbol="kw"
              unit="s/amp"
              min={0}
              max={0.06}
              step={0.001}
              value={kw}
              onChange={setKw}
              decimals={3}
            />
            <ParamSliderNumeric
              id="param-kp"
              label="PPM sensitivity"
              symbol="kp"
              unit="s/amp"
              min={0}
              max={0.06}
              step={0.001}
              value={kp}
              onChange={setKp}
              decimals={3}
            />
          </div>

          {/* Time Window Zoom */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-3">
            <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
              Time Window
            </h2>
            <ParamSliderNumeric
              id="param-time-window"
              label="Window span"
              symbol="Δt"
              unit="s"
              min={0.15}
              max={2.0}
              step={0.05}
              value={timeWindow}
              onChange={setTimeWindow}
              decimals={2}
            />
            <ParamSliderNumeric
              id="param-tstart"
              label="Start time"
              symbol="t₀"
              unit="s"
              min={0}
              max={2.0}
              step={0.05}
              value={tStart}
              onChange={setTStart}
              decimals={2}
            />
          </div>

          {/* Collapsible Live Numeric Values (Hide / Show like Sampling & Aliasing) */}
          <div className="border-t border-[#F1F5F9] pt-3 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowLiveNumeric((prev) => !prev)}
              aria-expanded={showLiveNumeric}
              className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] hover:text-[#6D28D9] transition-all duration-150 cursor-pointer active:scale-[0.99]"
            >
              <span className="font-title text-[14.5px] font-bold">
                {showLiveNumeric ? 'Hide Live Numeric Values' : 'Show Live Numeric Values'}
              </span>
              {showLiveNumeric ? (
                <ChevronDown className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
              )}
            </button>

            {showLiveNumeric && (
              <div className="grid grid-cols-2 gap-2">
                <MetricTile label="fs = 1/Tsamp" value={`${fmtNum(fs, 2)} Hz`} valueColor="#6D28D9" />
                <MetricTile label="Tsamp" value={`${fmtNum(tsamp, 3)} s`} />
                <MetricTile label="Pulse width τ" value={`${fmtNum(effectiveTau, 3)} s`} />
                <MetricTile label="Visible pulses" value={String(computedData.pulses.length)} />
                <MetricTile label="PAM mismatch" value={fmtNum(computedData.pamMaxMismatch, 4)} />
                <MetricTile
                  label="Clipped (PWM/PPM)"
                  value={`${computedData.pwmClippedCount} / ${computedData.ppmClippedCount}`}
                  valueColor={totalClipped > 0 ? '#DC2626' : '#16A34A'}
                />
              </div>
            )}
          </div>
        </SimAsidePanel>
      </SimMainRow>
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 5 · Section 5.2"
      title="Pulse Modulation & Sampling Types"
      description="Explore analog pulse modulation (PAM, PWM, and PPM) driven by message samples x[n] = m(n·Tsamp)."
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
          title="Pulse Modulation — Reference Notes"
          subtitle="Analog Pulse Modulation: PAM, PWM, and PPM (Chapter 5, Slides 19–21)."
          sections={PULSE_MOD_REFERENCE_SECTIONS}
        />
      }
      applicationsContent={null}
    />
  );
}

/* ============================================================================
 * Overlay m(t) Toggle Button (>= 12px)
 * ============================================================================ */
function OverlayToggleButton({ active, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      title="Toggle m(t) overlay"
      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border font-sans text-[12px] font-semibold cursor-pointer transition-colors ${
        active
          ? 'border-[#64748B] bg-[#F1F5F9] text-[#0F172A]'
          : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:border-[#C4B5FD] hover:text-[#6D28D9]'
      }`}
    >
      {active ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
      <span>m(t)</span>
    </button>
  );
}

/* ============================================================================
 * Time-Aligned Stacked SVG Plot (m(t), PAM, PWM, PPM)
 * ============================================================================ */
function AlignedPulsePlot({
  kind,
  title,
  color,
  am,
  fm,
  tsamp,
  tau,
  tStart,
  tEnd,
  pulses,
  showMessage,
  activeHighlightN,
  onHoverPulse,
  onClickPulse,
  headerActions = null,
}) {
  const [containerRef, size] = usePlotSize(620, 215);
  const [hoverT, setHoverT] = useState(null);

  const plotW = Math.max(360, size.width);
  const plotH = Math.max(195, size.height);
  // Identical left/right padding across all stacked plots so pulses align vertically in time
  const pad = { top: 22, right: 20, bottom: 40, left: 60 };
  const innerW = plotW - pad.left - pad.right;
  const innerH = plotH - pad.top - pad.bottom;

  const isConstAmp = kind === 'pwm' || kind === 'ppm';
  const yMin = isConstAmp ? (showMessage ? Math.min(-0.25, -am * 1.15) : -0.2) : -Math.max(1, am * 1.2);
  const yMax = isConstAmp ? Math.max(1.25, showMessage ? am * 1.15 : 1.25) : Math.max(1, am * 1.2);

  const spanT = Math.max(1e-6, tEnd - tStart);
  const mapX = useCallback(
    (t) => pad.left + ((t - tStart) / spanT) * innerW,
    [pad.left, tStart, spanT, innerW]
  );
  const mapY = useCallback(
    (y) => pad.top + ((yMax - y) / (yMax - yMin)) * innerH,
    [pad.top, yMax, yMin, innerH]
  );

  const yZero = mapY(0);
  const yTicks = useMemo(() => generateTicks(yMin, yMax, 4), [yMin, yMax]);

  const msgPath = useMemo(() => {
    if (!showMessage) return '';
    const steps = 260;
    let d = '';
    for (let i = 0; i <= steps; i += 1) {
      const t = tStart + (spanT * i) / steps;
      const y = evalMessage(t, am, fm);
      d += `${i === 0 ? 'M' : 'L'} ${mapX(t).toFixed(2)} ${mapY(y).toFixed(2)} `;
    }
    return d;
  }, [showMessage, tStart, spanT, am, fm, mapX, mapY]);

  const findPulseAtT = useCallback(
    (t) => {
      const n = Math.floor(t / tsamp + 1e-9);
      return pulses.find((p) => p.n === n) || null;
    },
    [tsamp, pulses]
  );

  const hoverMetrics = useMemo(() => {
    if (hoverT === null) return null;
    const mVal = evalMessage(hoverT, am, fm);
    const p = findPulseAtT(hoverT);
    let waveLabel = '0.000';

    if (kind === 'message') {
      waveLabel = p ? `m(t) = ${fmtNum(mVal, 3)} (x[${p.n}] = ${fmtNum(p.xn, 3)})` : `m(t) = ${fmtNum(mVal, 3)}`;
    } else if (kind === 'pam') {
      if (p && hoverT >= p.tn && hoverT <= p.tn + tau) {
        waveLabel = `${fmtNum(p.xn, 3)} (pulse n=${p.n})`;
      } else {
        waveLabel = '0.000 (between pulses)';
      }
    } else if (kind === 'pwm') {
      if (p && hoverT >= p.pwmStart && hoverT <= p.pwmEnd && p.pwmWidth > 0) {
        waveLabel = `${fmtNum(p.pwmAmp, 3)} (width=${fmtNum(p.pwmWidth, 3)} s)`;
      } else {
        waveLabel = '0.000 (between pulses)';
      }
    } else if (kind === 'ppm') {
      if (p && hoverT >= p.ppmStart && hoverT <= p.ppmEnd) {
        waveLabel = `${fmtNum(p.ppmAmp, 3)} (shift=${p.ppmActualShift >= 0 ? '+' : ''}${fmtNum(p.ppmActualShift, 3)} s)`;
      } else {
        waveLabel = '0.000 (between pulses)';
      }
    }

    return { t: hoverT, mVal, waveLabel, pulseN: p ? p.n : null };
  }, [hoverT, am, fm, findPulseAtT, kind, tau]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * plotW;
    const clampedX = Math.max(pad.left, Math.min(pad.left + innerW, svgX));
    const t = tStart + ((clampedX - pad.left) / innerW) * spanT;
    setHoverT(t);
    const p = findPulseAtT(t);
    onHoverPulse(p ? p.n : null);
  };

  const labelStride = Math.max(1, Math.ceil((pulses.length * 64) / Math.max(200, innerW)));

  return (
    <ChartBox
      title={title}
      minHeightClass="h-[215px] sm:h-[225px]"
      headerActions={headerActions}
      headerMeta={
        hoverMetrics ? (
          <span className="font-mono text-[12px] text-[#0F172A]">
            t = {fmtNum(hoverMetrics.t, 3)} s · m(t) = {fmtNum(hoverMetrics.mVal, 3)} · wave ={' '}
            <strong style={{ color }}>{hoverMetrics.waveLabel}</strong>
          </span>
        ) : (
          <span className="font-sans text-[12px] text-[#475569]">
            Hover plot for live t, m(t) &amp; waveform value
          </span>
        )
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <span className="w-3.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: color }} />
            <span>{kind === 'message' ? 'Samples x[n]' : kind.toUpperCase()}</span>
          </span>
          {showMessage && (
            <span className="inline-flex items-center gap-1.5 text-[#475569]">
              <span
                className={`w-4 h-0 border-t-2 inline-block ${kind === 'message' ? '' : 'border-dashed'}`}
                style={{ borderColor: kind === 'message' ? '#0F172A' : COLOR_MESSAGE }}
              />
              <span>m(t)</span>
            </span>
          )}
        </div>
      }
    >
      <div ref={containerRef} className="w-full h-full min-h-[175px]">
        <svg
          viewBox={`0 0 ${plotW} ${plotH}`}
          className="w-full h-full select-none cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => {
            setHoverT(null);
            onHoverPulse(null);
          }}
          onClick={() => hoverMetrics?.pulseN !== null && onClickPulse(hoverMetrics.pulseN)}
        >
          {/* Horizontal grid & Y ticks (>= 12px) */}
          {yTicks.map((yv) => {
            const y = mapY(yv);
            return (
              <g key={`yt-${yv}`}>
                <line x1={pad.left} y1={y} x2={pad.left + innerW} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize={12} fill="#475569" className="font-mono">
                  {fmtTrim(yv, 2)}
                </text>
              </g>
            );
          })}

          {/* Time-aligned slot markers n·Tsamp */}
          {pulses.map((p, idx) => {
            const sx = mapX(p.tn);
            const showLabel = idx % labelStride === 0;
            const isHi = activeHighlightN === p.n;
            const slotRightX = mapX(Math.min(tEnd, p.slotEnd));
            const slotLeftX = Math.max(pad.left, sx);
            return (
              <g key={`slot-${p.n}`}>
                {isHi && slotRightX > slotLeftX && (
                  <rect
                    x={slotLeftX}
                    y={pad.top}
                    width={slotRightX - slotLeftX}
                    height={innerH}
                    fill={COLOR_HIGHLIGHT_FILL}
                    stroke={COLOR_HIGHLIGHT}
                    strokeWidth={1.2}
                    strokeDasharray="3 2"
                  />
                )}
                {p.tn >= tStart - 1e-9 && p.tn <= tEnd + 1e-9 && (
                  <>
                    <line
                      x1={sx}
                      y1={pad.top}
                      x2={sx}
                      y2={pad.top + innerH}
                      stroke={isHi ? COLOR_HIGHLIGHT : '#CBD5E1'}
                      strokeWidth={isHi ? 1.5 : 1}
                      strokeDasharray="3 3"
                    />
                    {showLabel && (
                      <text
                        x={sx}
                        y={pad.top + innerH + 15}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={isHi ? 700 : 500}
                        fill={isHi ? '#B45309' : '#334155'}
                        className="font-mono"
                      >
                        {p.n === 0 ? '0' : `${p.n}Ts`}
                      </text>
                    )}
                  </>
                )}
              </g>
            );
          })}

          {/* Axes */}
          <line x1={pad.left} y1={yZero} x2={pad.left + innerW} y2={yZero} stroke="#64748B" strokeWidth={1.25} />
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + innerH} stroke="#94A3B8" strokeWidth={1} />

          {/* Message m(t) */}
          {showMessage && msgPath && (
            <path
              d={msgPath}
              fill="none"
              stroke={kind === 'message' ? '#0F172A' : COLOR_MESSAGE}
              strokeWidth={kind === 'message' ? 2.2 : 1.7}
              strokeDasharray={kind === 'message' ? undefined : '5 4'}
            />
          )}

          {/* Top Message Plot: Samples x[n] stems & dots */}
          {kind === 'message' &&
            pulses.map((p) => {
              const x = mapX(p.tn);
              const y = mapY(p.xn);
              const isHi = activeHighlightN === p.n;
              return (
                <g key={`samp-${p.n}`}>
                  <line
                    x1={x}
                    y1={yZero}
                    x2={x}
                    y2={y}
                    stroke={isHi ? COLOR_HIGHLIGHT : color}
                    strokeWidth={isHi ? 2.8 : 2}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={isHi ? 5.5 : 4.2}
                    fill={isHi ? COLOR_HIGHLIGHT : color}
                    stroke="#FFFFFF"
                    strokeWidth={1.4}
                  />
                </g>
              );
            })}

          {/* PAM pulses */}
          {kind === 'pam' &&
            pulses.map((p) => {
              const a = Math.max(tStart, p.tn);
              const b = Math.min(tEnd, p.tn + tau);
              if (b <= a) return null;
              const x1 = mapX(a);
              const x2 = mapX(b);
              const yVal = mapY(p.xn);
              const isHi = activeHighlightN === p.n;
              return (
                <rect
                  key={`pam-${p.n}`}
                  x={x1}
                  y={Math.min(yZero, yVal)}
                  width={Math.max(1.5, x2 - x1)}
                  height={Math.max(1, Math.abs(yZero - yVal))}
                  fill={isHi ? COLOR_HIGHLIGHT : color}
                  fillOpacity={isHi ? 0.34 : 0.24}
                  stroke={isHi ? COLOR_HIGHLIGHT : color}
                  strokeWidth={isHi ? 2.6 : 2}
                />
              );
            })}

          {/* PWM pulses */}
          {kind === 'pwm' &&
            pulses.map((p) => {
              if (p.pwmWidth <= 0) return null;
              const a = Math.max(tStart, p.pwmStart);
              const b = Math.min(tEnd, p.pwmEnd);
              if (b <= a) return null;
              const x1 = mapX(a);
              const x2 = mapX(b);
              const yTop = mapY(p.pwmAmp);
              const isHi = activeHighlightN === p.n;
              const strokeCol = p.pwmClipped ? '#DC2626' : isHi ? COLOR_HIGHLIGHT : color;
              return (
                <rect
                  key={`pwm-${p.n}`}
                  x={x1}
                  y={yTop}
                  width={Math.max(1.5, x2 - x1)}
                  height={Math.abs(yZero - yTop)}
                  fill={strokeCol}
                  fillOpacity={isHi ? 0.36 : 0.24}
                  stroke={strokeCol}
                  strokeWidth={isHi || p.pwmClipped ? 2.5 : 2}
                />
              );
            })}

          {/* PPM pulses */}
          {kind === 'ppm' &&
            pulses.map((p) => {
              const a = Math.max(tStart, p.ppmStart);
              const b = Math.min(tEnd, p.ppmEnd);
              const nomX = mapX(p.ppmNominalStart + p.ppmWidth / 2);
              const isHi = activeHighlightN === p.n;
              const strokeCol = p.ppmClipped ? '#DC2626' : isHi ? COLOR_HIGHLIGHT : color;
              return (
                <g key={`ppm-${p.n}`}>
                  {p.ppmNominalStart + p.ppmWidth / 2 >= tStart &&
                    p.ppmNominalStart + p.ppmWidth / 2 <= tEnd && (
                      <line
                        x1={nomX}
                        y1={mapY(1.08)}
                        x2={nomX}
                        y2={yZero}
                        stroke="#94A3B8"
                        strokeWidth={1}
                        strokeDasharray="2 2"
                      />
                    )}
                  {b > a && (
                    <rect
                      x={mapX(a)}
                      y={mapY(p.ppmAmp)}
                      width={Math.max(2, mapX(b) - mapX(a))}
                      height={Math.abs(yZero - mapY(p.ppmAmp))}
                      fill={strokeCol}
                      fillOpacity={isHi ? 0.38 : 0.26}
                      stroke={strokeCol}
                      strokeWidth={isHi || p.ppmClipped ? 2.5 : 2}
                    />
                  )}
                </g>
              );
            })}

          {/* Hover vertical cursor */}
          {hoverMetrics && (
            <line
              x1={mapX(hoverMetrics.t)}
              y1={pad.top}
              x2={mapX(hoverMetrics.t)}
              y2={pad.top + innerH}
              stroke="#0F172A"
              strokeOpacity={0.45}
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
          )}

          {/* Axis labels with units (>= 12px) */}
          <text
            x={pad.left + innerW}
            y={plotH - 4}
            textAnchor="end"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            className="font-sans"
          >
            Time t (s)
          </text>
          <text
            x={14}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fontSize={12}
            fontWeight={600}
            fill="#334155"
            transform={`rotate(-90, 14, ${pad.top + innerH / 2})`}
            className="font-sans"
          >
            Amplitude
          </text>
        </svg>
      </div>
    </ChartBox>
  );
}
