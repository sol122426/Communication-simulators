// Student 3 simulation: 5.3 Quantization
import React, { useState, useMemo, useCallback } from 'react';
import { Sliders, Activity, TrendingUp, GitCompareArrows, ChevronRight, ChevronDown } from 'lucide-react';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import {
  FormulaMath,
  ParamSlider,
  MetricTile,
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import {
  QUANTIZATION_DEFAULTS,
  fmtNum,
  fmtTrim,
  quantizeUniform,
  buildQuantizationTable,
  computeErrorDistribution,
  computeFullScaleSqnr,
  buildNonuniformIntervals,
  quantizeNonuniform,
} from './quantizationMath.js';
import {
  StaircaseQuantizerChart,
  QuantizationTableCard,
  SignalQuantizedChart,
  QuantizationErrorChart,
  ErrorPdfChart,
  FullScaleResolutionChart,
  SqnrCurveChart,
  ComparisonStaircaseCard,
} from './QuantizationCharts.jsx';

const QUANTIZATION_SUB_TABS = [
  { id: 'levels-codes', label: 'Levels & Binary Codes', Icon: Sliders },
  { id: 'error-pdf', label: 'Error & Distribution', Icon: Activity },
  { id: 'resolution-sqnr', label: 'Resolution & SQNR', Icon: TrendingUp },
  { id: 'uniform-nonuniform', label: 'Uniform vs. Nonuniform', Icon: GitCompareArrows },
];

const QUANTIZATION_REFERENCE_SECTIONS = [
  {
    id: 'levels-step',
    number: '01',
    title: 'Quantization Levels & Step Size',
    summary: 'Mapping continuous amplitudes onto L = 2^nq discrete midpoint levels with step size Δ.',
    paragraphs: [
      'A quantizer with $n_q$ bits per sample provides $N = 2^{n_q}$ binary codewords and $L \\le 2^{n_q}$ quantization levels. In the normal full-level configuration, $L = 2^{n_q}$.',
      'For a uniform quantizer spanning $[x_{\\min}, x_{\\max}]$, the interval width (step size) is $\\Delta = (x_{\\max} - x_{\\min}) / L$, and each interval midpoint serves as the quantization level $\\hat{x}[n] = Q(x[n])$.',
    ],
    equations: [
      {
        label: 'Codewords, Levels & Step Size',
        tex: 'N = 2^{n_q}, \\qquad L = 2^{n_q}, \\qquad \\Delta = \\frac{x_{\\max} - x_{\\min}}{L}, \\qquad \\hat{x}[n] = Q(x[n])',
      },
    ],
  },
  {
    id: 'error-distribution',
    number: '02',
    title: 'Quantization Error & Uniform-Error Approximation',
    summary: 'Error bounds ±Δ/2 and high-resolution uniform PDF variance Δ²/12.',
    paragraphs: [
      'The quantization error is $e_q[n] = x[n] - \\hat{x}[n]$. For nearest-level rounding without overload, $-\\Delta/2 \\le e_q[n] \\le +\\Delta/2$.',
      'Under uniform quantization, nearest-level rounding, no overload, and sufficiently fine quantization, the error is approximated as uniformly distributed over $[-\\Delta/2, +\\Delta/2]$. Equal quantization intervals alone do not guarantee this uniform distribution.',
    ],
    equations: [
      {
        label: 'Error PDF, Mean & Variance',
        tex: 'p_{e_q}(e) \\approx \\begin{cases} \\frac{1}{\\Delta}, & |e| \\le \\frac{\\Delta}{2} \\\\ 0, & \\text{otherwise} \\end{cases}, \\qquad E[e_q] \\approx 0, \\qquad \\sigma_q^2 \\approx \\frac{\\Delta^2}{12}',
      },
    ],
  },
  {
    id: 'sqnr',
    number: '03',
    title: 'Quantizer Resolution & Ideal Full-Scale SQNR',
    summary: 'Full-scale sinusoid over [-A, A] yields SQNR_dB ≈ 1.76 + 6.02 n_q.',
    paragraphs: [
      'For a uniform quantizer over $[-A, A]$, $L = 2^{n_q}$ and $\\Delta = 2A / 2^{n_q}$. Increasing $n_q$ reduces quantization error, though more bits per sample increase the PCM bit rate when the sampling rate is fixed.',
      'For a full-scale sinusoid of peak amplitude $A$ without overload under the high-resolution uniform-error model, every extra bit improves ideal SQNR by approximately $6\\text{ dB}$. For $n_q = 8$, $SQNR_{\\text{dB}} \\approx 1.76 + 6.02(8) \\approx 49.9\\text{ dB}$.',
    ],
    equations: [
      {
        label: 'Full-Scale Sinusoid SQNR',
        tex: 'P_s = \\frac{A^2}{2}, \\quad P_q \\approx \\frac{\\Delta^2}{12}, \\quad SQNR \\approx \\frac{3}{2} 2^{2n_q}, \\quad SQNR_{\\text{dB}} \\approx 1.76 + 6.02 n_q',
      },
    ],
  },
  {
    id: 'nonuniform-companding',
    number: '04',
    title: 'Uniform vs. Nonuniform Quantization & Companding',
    summary: 'Smaller intervals for low amplitudes and A-law / μ-law companding in telephone speech.',
    paragraphs: [
      'Uniform quantization uses equally spaced levels and equal intervals. Nonuniform quantization uses unequal intervals so smaller intervals provide better resolution for low-amplitude signals.',
      'Companding implements nonuniform quantization in three steps: (1) compress signal amplitudes before quantization, (2) quantize the compressed signal, and (3) expand the signal after decoding. A-law and μ-law are examples used in telephone speech systems to improve the representation of weak signals.',
    ],
  },
];

export default function Sim5_3_Quantization({
  isExpanded = false,
  onToggleExpand,
}) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeSubTab, setActiveSubTab] = useState('levels-codes');

  // Core interactive parameters (shared across all concept tabs)
  const [nBits, setNBits] = useState(QUANTIZATION_DEFAULTS.nBits);
  const [xMin, setXMin] = useState(QUANTIZATION_DEFAULTS.xMin);
  const [xMax, setXMax] = useState(QUANTIZATION_DEFAULTS.xMax);
  const [xMinInput, setXMinInput] = useState(String(QUANTIZATION_DEFAULTS.xMin));
  const [xMaxInput, setXMaxInput] = useState(String(QUANTIZATION_DEFAULTS.xMax));
  const [rangeWarning, setRangeWarning] = useState('');

  const [amplitude, setAmplitude] = useState(QUANTIZATION_DEFAULTS.amplitude);
  const [frequency, setFrequency] = useState(QUANTIZATION_DEFAULTS.frequency);
  const [sampleX, setSampleX] = useState(QUANTIZATION_DEFAULTS.sampleX);
  const [sampleXInput, setSampleXInput] = useState(String(QUANTIZATION_DEFAULTS.sampleX));
  const [showExplanation, setShowExplanation] = useState(false);
  const [showLiveResults, setShowLiveResults] = useState(false);

  const handleReset = useCallback(() => {
    setNBits(QUANTIZATION_DEFAULTS.nBits);
    setXMin(QUANTIZATION_DEFAULTS.xMin);
    setXMax(QUANTIZATION_DEFAULTS.xMax);
    setXMinInput(String(QUANTIZATION_DEFAULTS.xMin));
    setXMaxInput(String(QUANTIZATION_DEFAULTS.xMax));
    setRangeWarning('');
    setAmplitude(QUANTIZATION_DEFAULTS.amplitude);
    setFrequency(QUANTIZATION_DEFAULTS.frequency);
    setSampleX(QUANTIZATION_DEFAULTS.sampleX);
    setSampleXInput(String(QUANTIZATION_DEFAULTS.sampleX));
    setShowExplanation(false);
    setShowLiveResults(false);
  }, []);

  // Validated x_min & x_max handlers (prevent x_min >= x_max)
  const handleXMinChange = useCallback(
    (e) => {
      const raw = e.target.value;
      setXMinInput(raw);
      const parsed = parseFloat(raw);
      if (!Number.isFinite(parsed)) {
        setRangeWarning('Enter a valid number for x_min.');
        return;
      }
      if (parsed >= xMax - 0.05) {
        setRangeWarning('Requires x_min < x_max (minimum span 0.1 V).');
        return;
      }
      if (parsed < -100) {
        setRangeWarning('x_min must be ≥ -100 V.');
        return;
      }
      setRangeWarning('');
      setXMin(Number(parsed.toFixed(4)));
    },
    [xMax]
  );

  const handleXMinBlur = useCallback(() => {
    const parsed = parseFloat(xMinInput);
    if (!Number.isFinite(parsed) || parsed >= xMax - 0.05 || parsed < -100) {
      setXMinInput(String(xMin));
      setRangeWarning('');
    } else {
      const clean = Number(parsed.toFixed(4));
      setXMin(clean);
      setXMinInput(String(clean));
      setRangeWarning('');
    }
  }, [xMinInput, xMin, xMax]);

  const handleXMaxChange = useCallback(
    (e) => {
      const raw = e.target.value;
      setXMaxInput(raw);
      const parsed = parseFloat(raw);
      if (!Number.isFinite(parsed)) {
        setRangeWarning('Enter a valid number for x_max.');
        return;
      }
      if (parsed <= xMin + 0.05) {
        setRangeWarning('Requires x_max > x_min (minimum span 0.1 V).');
        return;
      }
      if (parsed > 100) {
        setRangeWarning('x_max must be ≤ 100 V.');
        return;
      }
      setRangeWarning('');
      setXMax(Number(parsed.toFixed(4)));
    },
    [xMin]
  );

  const handleXMaxBlur = useCallback(() => {
    const parsed = parseFloat(xMaxInput);
    if (!Number.isFinite(parsed) || parsed <= xMin + 0.05 || parsed > 100) {
      setXMaxInput(String(xMax));
      setRangeWarning('');
    } else {
      const clean = Number(parsed.toFixed(4));
      setXMax(clean);
      setXMaxInput(String(clean));
      setRangeWarning('');
    }
  }, [xMaxInput, xMin, xMax]);

  const applyRangePreset = useCallback((nextMin, nextMax) => {
    const lo = Number(nextMin.toFixed(4));
    const hi = Number(nextMax.toFixed(4));
    if (lo >= hi) return;
    setXMin(lo);
    setXMax(hi);
    setXMinInput(String(lo));
    setXMaxInput(String(hi));
    setRangeWarning('');
  }, []);

  const handleSampleXChange = useCallback((e) => {
    const raw = e.target.value;
    setSampleXInput(raw);
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed) && parsed >= -200 && parsed <= 200) {
      setSampleX(parsed);
    }
  }, []);

  const handleSampleXBlur = useCallback(() => {
    const parsed = parseFloat(sampleXInput);
    if (!Number.isFinite(parsed) || parsed < -200 || parsed > 200) {
      setSampleXInput(String(sampleX));
    } else {
      const clean = Number(parsed.toFixed(4));
      setSampleX(clean);
      setSampleXInput(String(clean));
    }
  }, [sampleXInput, sampleX]);

  const handleSampleSliderChange = useCallback((val) => {
    const clean = Number(val.toFixed(3));
    setSampleX(clean);
    setSampleXInput(String(clean));
  }, []);

  // Derived quantization calculations
  const sampleResult = useMemo(
    () => quantizeUniform(sampleX, xMin, xMax, nBits),
    [sampleX, xMin, xMax, nBits]
  );

  const tableRows = useMemo(
    () => buildQuantizationTable(xMin, xMax, nBits),
    [xMin, xMax, nBits]
  );

  const distStats = useMemo(
    () => computeErrorDistribution(sampleResult.delta),
    [sampleResult.delta]
  );

  const sqnrStats = useMemo(
    () => computeFullScaleSqnr(amplitude, nBits),
    [amplitude, nBits]
  );

  const nonuniformIntervals = useMemo(
    () => buildNonuniformIntervals(xMin, xMax, nBits),
    [xMin, xMax, nBits]
  );

  const nonuniformSampleResult = useMemo(() => {
    const res = quantizeNonuniform(sampleX, nonuniformIntervals);
    const iv = nonuniformIntervals[res.index];
    return {
      quantized: res.quantized,
      error: sampleX - res.quantized,
      localStep: iv ? iv.upper - iv.lower : 0,
    };
  }, [sampleX, nonuniformIntervals]);

  const showRangeControls = activeSubTab !== 'resolution-sqnr';
  const showSignalSliders = activeSubTab === 'error-pdf' || activeSubTab === 'resolution-sqnr';
  const showSampleControl = activeSubTab !== 'resolution-sqnr';

  // Dynamic ExplanationBox content per active concept tab
  const explanationData = useMemo(() => {
    switch (activeSubTab) {
      case 'error-pdf':
        return {
          summary: `Each sample x[n] is rounded to its nearest quantization level x̂[n], leaving error e_q[n] = x[n] − x̂[n] bounded within [−Δ/2, +Δ/2] = [−${fmtTrim(
            distStats.halfDelta,
            4
          )}, +${fmtTrim(
            distStats.halfDelta,
            4
          )}] V (when there is no overload). Under high-resolution uniform quantization, the error PDF is approximated as 1/Δ = ${fmtTrim(
            distStats.pdfHeight,
            4
          )} V⁻¹ with zero mean and variance σ_q² = Δ²/12 = ${fmtTrim(distStats.variance, 5)} V².`,
          formulaTex: `e_q[n] = x[n] - \\hat{x}[n], \\quad \\sigma_q^2 \\approx \\frac{\\Delta^2}{12} = ${fmtTrim(
            distStats.variance,
            5
          )}\\text{ V}^2`,
          cards: [
            {
              title: 'Sample Error & Bounds',
              text: `For x[n] = ${fmtTrim(sampleX, 3)} V and x̂[n] = ${fmtTrim(
                sampleResult.quantized,
                4
              )} V, the error is e_q[n] = ${
                sampleResult.error >= 0 ? '+' : ''
              }${fmtNum(sampleResult.error, 4)} V inside ±Δ/2 = ±${fmtTrim(
                distStats.halfDelta,
                4
              )} V.`,
              dotColor: '#0D9488',
            },
            {
              title: 'Uniform PDF Model',
              text: `p_eq(e) ≈ 1/Δ for |e| ≤ Δ/2 gives E[e_q] = 0 and σ_q² = Δ²/12. Increasing n_q shrinks Δ and narrows the error distribution.`,
              dotColor: '#0284C7',
            },
            {
              title: 'Model Approximation Caveat',
              text: 'The uniform-error distribution is an approximation requiring uniform quantization, nearest-level rounding, no overload, and sufficiently fine quantization; equal intervals alone do not guarantee it.',
              dotColor: '#EA580C',
            },
          ],
        };

      case 'resolution-sqnr':
        return {
          summary: `Over a full-scale sinusoidal range [−A, +A] = [−${fmtNum(
            amplitude,
            1
          )}, +${fmtNum(
            amplitude,
            1
          )}] V with n_q = ${nBits} bits, the quantizer provides L = ${
            sqnrStats.L
          } levels of width Δ = 2A / 2^nq = ${fmtTrim(
            sqnrStats.delta,
            4
          )} V. Ideal full-scale SQNR reaches ${fmtNum(
            sqnrStats.sqnrDb,
            2
          )} dB, gaining approximately 6.02 dB per added bit.`,
          formulaTex: `SQNR_{\\text{dB}} \\approx 1.76 + 6.02(${nBits}) = ${fmtNum(
            sqnrStats.sqnrDbApprox,
            2
          )}\\text{ dB}`,
          cards: [
            {
              title: 'Signal & Noise Power',
              text: `Sinusoidal signal power is P_s = A²/2 = ${fmtNum(
                sqnrStats.Ps,
                3
              )} V², while quantization noise power is P_q ≈ Δ²/12 = ${
                sqnrStats.Pq < 0.001
                  ? sqnrStats.Pq.toExponential(3)
                  : fmtNum(sqnrStats.Pq, 5)
              } V².`,
              dotColor: '#7C3AED',
            },
            {
              title: '8-Bit Benchmark & Bit Rate Tradeoff',
              text: 'At n_q = 8 bits, SQNR_dB ≈ 1.76 + 6.02(8) ≈ 49.9 dB. Higher n_q improves fidelity, though more bits per sample increase the PCM bit rate when the sampling rate is fixed.',
              dotColor: '#16A34A',
            },
            {
              title: 'Linear & dB Gain',
              text: `SQNR = P_s / P_q ≈ (3/2)·2^(2n_q) = ${
                sqnrStats.sqnrLinear >= 1000
                  ? sqnrStats.sqnrLinear.toLocaleString(undefined, {
                      maximumFractionDigits: 1,
                    })
                  : fmtNum(sqnrStats.sqnrLinear, 2)
              }. Every extra bit quadruples linear SQNR (+6.02 dB).`,
              dotColor: '#0284C7',
            },
          ],
        };

      case 'uniform-nonuniform':
        return {
          summary: `Both graphs quantize the same input amplitude range [${fmtTrim(
            xMin,
            2
          )}, ${fmtTrim(xMax, 2)}] V with L = ${
            sampleResult.L
          } levels. Uniform quantization places levels equally far apart, whereas nonuniform quantization packs smaller intervals near low amplitudes to preserve weak signals.`,
          formulaTex: `\\text{Compress} \\longrightarrow \\text{Quantize} \\longrightarrow \\text{Expand}`,
          cards: [
            {
              title: 'Uniform Quantization',
              text: `Equally spaced quantization levels with constant step size Δ = ${fmtTrim(
                sampleResult.delta,
                4
              )} V give identical resolution to both weak and strong amplitudes.`,
              dotColor: '#7C3AED',
            },
            {
              title: 'Nonuniform Quantization',
              text: 'Unequal quantization intervals concentrate smaller steps around low-amplitude regions, improving resolution for weak signals while using wider steps near the peaks.',
              dotColor: '#0D9488',
            },
            {
              title: 'A-law & μ-law Companding',
              text: 'Companding compresses signal amplitudes before uniform quantization and expands them after decoding. A-law and μ-law are used in telephone speech systems to improve weak-signal representation.',
              dotColor: '#EA580C',
            },
          ],
        };

      case 'levels-codes':
      default:
        return {
          summary: `With n_q = ${nBits} bits per sample over [${fmtTrim(
            xMin,
            2
          )}, ${fmtTrim(xMax, 2)}] V, the quantizer creates N = 2^${nBits} = ${
            sampleResult.N
          } binary codewords and L = ${
            sampleResult.L
          } midpoint levels spaced by Δ = ${fmtTrim(
            sampleResult.delta,
            4
          )} V. Test sample x[n] = ${fmtTrim(sampleX, 3)} V falls in [${fmtTrim(
            sampleResult.intervalLower,
            3
          )}, ${fmtTrim(sampleResult.intervalUpper, 3)}) V, rounding to ${fmtTrim(
            sampleResult.quantized,
            4
          )} V (${sampleResult.code}).`,
          formulaTex: `N = 2^{${nBits}} = ${sampleResult.N}, \\quad \\Delta = \\frac{${fmtTrim(
            xMax,
            2
          )} - (${fmtTrim(xMin, 2)})}{${sampleResult.L}} = ${fmtTrim(
            sampleResult.delta,
            4
          )}\\text{ V}`,
          cards: [
            {
              title: 'Codewords & Levels',
              text: `N = 2^nq = ${sampleResult.N} available binary codewords and L = ${sampleResult.L} equally spaced midpoint levels in the full-level configuration.`,
              dotColor: '#7C3AED',
            },
            {
              title: 'Uniform Step Size Δ',
              text: `Δ = (x_max − x_min) / L = ${fmtTrim(
                sampleResult.delta,
                4
              )} V sets the width of every quantization interval on the staircase.`,
              dotColor: '#0D9488',
            },
            {
              title: 'Live Binary Mapping',
              text: `${fmtTrim(sampleX, 3)} V → ${fmtTrim(
                sampleResult.quantized,
                4
              )} V → ${sampleResult.code}. Increasing n_q doubles L and halves Δ.`,
              dotColor: '#EA580C',
            },
          ],
        };
    }
  }, [activeSubTab, nBits, xMin, xMax, amplitude, sampleX, sampleResult, distStats, sqnrStats]);

  const simulationContent = (
    <div className="w-full flex flex-col gap-4">
      <SimMainRow className="lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Categorized Graph Stage (separately scrollable) */}
        <SimGraphsColumn>
          {activeSubTab === 'levels-codes' && (
            <>
              <div className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px]">
                  <FormulaMath math={`N = 2^{${nBits}} = ${sampleResult.N}`} />
                  <FormulaMath math={`L = 2^{${nBits}} = ${sampleResult.L}`} />
                  <FormulaMath
                    math={`\\Delta = \\frac{${fmtTrim(xMax, 2)} - (${fmtTrim(xMin, 2)})}{${sampleResult.L}} = ${fmtTrim(sampleResult.delta, 4)}\\text{ V}`}
                  />
                  <FormulaMath math={`\\hat{x}[n] = Q(x[n])`} />
                </div>
                <div className="font-mono text-[13px] font-bold text-[#5B21B6] tabular-nums border-l border-[#E2E8F0] pl-3">
                  {fmtTrim(sampleX, 3)} V → {fmtTrim(sampleResult.quantized, 4)} V → {sampleResult.code}
                </div>
              </div>

              <SimGraphsPair>
                <StaircaseQuantizerChart
                  xMin={xMin}
                  xMax={xMax}
                  nBits={nBits}
                  delta={sampleResult.delta}
                  tableRows={tableRows}
                  sampleX={sampleX}
                  sampleResult={sampleResult}
                  onSampleChange={handleSampleSliderChange}
                />
                <QuantizationTableCard
                  tableRows={tableRows}
                  sampleX={sampleX}
                  sampleResult={sampleResult}
                />
              </SimGraphsPair>
            </>
          )}

          {activeSubTab === 'error-pdf' && (
            <>
              <SimGraphsPair>
                <SignalQuantizedChart
                  xMin={xMin}
                  xMax={xMax}
                  amplitude={amplitude}
                  frequency={frequency}
                  nBits={nBits}
                  delta={sampleResult.delta}
                  sampleX={sampleX}
                  sampleResult={sampleResult}
                />
                <QuantizationErrorChart
                  xMin={xMin}
                  xMax={xMax}
                  amplitude={amplitude}
                  frequency={frequency}
                  nBits={nBits}
                  delta={sampleResult.delta}
                  sampleX={sampleX}
                  sampleResult={sampleResult}
                />
              </SimGraphsPair>

              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-3.5 items-stretch">
                <ErrorPdfChart
                  xMin={xMin}
                  xMax={xMax}
                  distStats={distStats}
                  sampleResult={sampleResult}
                />

                <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <h2 className="font-title text-[16px] font-bold text-[#0F172A]">
                      Uniform-Error Distribution &amp; Variance
                    </h2>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1">
                      <FormulaMath math="p_{e_q}(e) \approx \begin{cases} \frac{1}{\Delta}, & |e|\le \frac{\Delta}{2} \\ 0, & \text{otherwise} \end{cases}" />
                      <div className="font-mono text-[12px] font-semibold text-[#0369A1]">
                        1/Δ = {fmtTrim(distStats.pdfHeight, 4)} V⁻¹ · Bounds ±{fmtTrim(distStats.halfDelta, 4)} V
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1">
                      <FormulaMath math="E[e_q] \approx \frac{1}{\Delta}\int_{-\Delta/2}^{\Delta/2} e\,de = 0" />
                      <FormulaMath math="\sigma_q^2 = \operatorname{Var}(e_q) = E[e_q^2] - (E[e_q])^2 \approx \frac{\Delta^2}{12}" />
                      <div className="font-mono text-[12.5px] font-bold text-[#6D28D9]">
                        σ_q² = ({fmtTrim(distStats.delta, 4)})² / 12 = {fmtTrim(distStats.variance, 5)} V²
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 font-sans text-[12px] text-[#92400E]">
                    <strong>Approximation note:</strong> Equal quantization intervals alone do not guarantee a uniform error distribution.
                  </div>
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'resolution-sqnr' && (
            <>
              <SimGraphsPair>
                <FullScaleResolutionChart
                  amplitude={amplitude}
                  frequency={frequency}
                  nBits={nBits}
                  onSelectBits={setNBits}
                />
                <SqnrCurveChart
                  nBits={nBits}
                  sqnrStats={sqnrStats}
                  onSelectBits={setNBits}
                />
              </SimGraphsPair>

              <div className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-title text-[16px] font-bold text-[#0F172A]">
                    Full-Scale [−A, A] Equations &amp; 8-Bit Example
                  </h2>
                  <span className="font-mono text-[13px] font-bold text-[#047857] tabular-nums">
                    SQNR = {fmtNum(sqnrStats.sqnrDb, 2)} dB (≈ 1.76 + 6.02n_q)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <div className="font-sans text-[12px] text-[#64748B]">Signal Power</div>
                    <FormulaMath math="P_s = \frac{A^2}{2}" />
                    <div className="font-mono text-[13.5px] font-bold text-[#0F172A] tabular-nums mt-1">
                      {fmtNum(sqnrStats.Ps, 3)} V²
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <div className="font-sans text-[12px] text-[#64748B]">Noise Power &amp; Step</div>
                    <FormulaMath math="P_q \approx \frac{\Delta^2}{12},\; \Delta = \frac{2A}{2^{n_q}}" />
                    <div className="font-mono text-[13.5px] font-bold text-[#0284C7] tabular-nums mt-1">
                      {sqnrStats.Pq < 0.001 ? sqnrStats.Pq.toExponential(3) : fmtNum(sqnrStats.Pq, 5)} V²
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <div className="font-sans text-[12px] text-[#64748B]">Linear SQNR</div>
                    <FormulaMath math="SQNR = \frac{P_s}{P_q} \approx \frac{3}{2}2^{2n_q}" />
                    <div className="font-mono text-[13.5px] font-bold text-[#6D28D9] tabular-nums mt-1">
                      {sqnrStats.sqnrLinear >= 1000
                        ? sqnrStats.sqnrLinear.toLocaleString(undefined, { maximumFractionDigits: 1 })
                        : fmtNum(sqnrStats.sqnrLinear, 2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-3">
                    <div className="font-sans text-[12px] font-bold text-[#15803D]">
                      8-Bit Worked Example
                    </div>
                    <FormulaMath math="SQNR_{\text{dB}} \approx 1.76 + 6.02(8)" />
                    <div className="font-mono text-[13.5px] font-bold text-[#14532D] tabular-nums mt-1">
                      SQNR_dB ≈ 49.9 dB
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'uniform-nonuniform' && (
            <>
              <SimGraphsPair>
                <ComparisonStaircaseCard
                  kind="uniform"
                  title="1. Uniform Quantization"
                  subtitle="Equally spaced levels & equal intervals"
                  xMin={xMin}
                  xMax={xMax}
                  intervals={tableRows}
                  sampleX={sampleX}
                  onSampleChange={handleSampleSliderChange}
                />
                <ComparisonStaircaseCard
                  kind="nonuniform"
                  title="2. Nonuniform Quantization"
                  subtitle="Smaller intervals near low amplitude"
                  xMin={xMin}
                  xMax={xMax}
                  intervals={nonuniformIntervals}
                  sampleX={sampleX}
                  onSampleChange={handleSampleSliderChange}
                />
              </SimGraphsPair>

              <div className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div className="space-y-1.5">
                    <h2 className="font-title text-[16px] font-bold text-[#0F172A]">
                      Companding Process (A-law &amp; μ-law)
                    </h2>
                    <p className="font-sans text-[13px] text-[#334155] leading-[1.55]">
                      <strong>A-law</strong> and <strong>μ-law</strong> are examples used in telephone speech systems to improve the representation of weak signals using smaller effective quantization intervals at low amplitudes.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-1.5 text-center">
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2.5">
                      <div className="font-mono text-[11px] font-bold text-[#7C3AED]">Step 1</div>
                      <div className="font-sans text-[13px] font-bold text-[#0F172A]">Compress</div>
                      <div className="font-sans text-[11.5px] text-[#64748B]">before quantization</div>
                    </div>
                    <span className="hidden sm:flex items-center justify-center font-mono text-[14px] font-bold text-[#94A3B8]" aria-hidden="true">→</span>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2.5">
                      <div className="font-mono text-[11px] font-bold text-[#0284C7]">Step 2</div>
                      <div className="font-sans text-[13px] font-bold text-[#0F172A]">Quantize</div>
                      <div className="font-sans text-[11.5px] text-[#64748B]">compressed signal</div>
                    </div>
                    <span className="hidden sm:flex items-center justify-center font-mono text-[14px] font-bold text-[#94A3B8]" aria-hidden="true">→</span>
                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2.5">
                      <div className="font-mono text-[11px] font-bold text-[#0D9488]">Step 3</div>
                      <div className="font-sans text-[13px] font-bold text-[#0F172A]">Expand</div>
                      <div className="font-sans text-[11.5px] text-[#64748B]">after decoding</div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
          {/* Collapsible "What is happening?" inside simulation scroll column */}
          <section
            aria-label="What is happening?"
            className="w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowExplanation((prev) => !prev)}
                aria-expanded={showExplanation}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] hover:text-[#6D28D9] transition-all duration-150 cursor-pointer active:scale-[0.99]"
              >
                {showExplanation ? (
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                )}
                <span className="font-title text-[15px] font-bold">
                  {showExplanation ? 'Hide What is Happening' : 'Show What is Happening'}
                </span>
              </button>
              {explanationData.formulaTex && <FormulaMath math={explanationData.formulaTex} />}
            </div>

            {showExplanation && (
              <div className="pt-2 border-t border-[#F1F5F9]">
                <ExplanationBox
                  summary={explanationData.summary}
                  formulaTex={explanationData.formulaTex}
                  cards={explanationData.cards}
                />
              </div>
            )}
          </section>
        </SimGraphsColumn>

        {/* Right Controls & Parameter Rail (separately scrollable) */}
        <SimAsidePanel ariaLabel="Quantization Parameters">
          <AsideSection title="Quantizer Controls">
            <ParamSlider
              id="quant-bits-slider"
              label="Number of bits"
              symbol="n_q"
              min={1}
              max={8}
              step={1}
              value={nBits}
              onChange={(v) => setNBits(Math.round(v))}
              displayValue={`${nBits} bit${nBits === 1 ? '' : 's'}`}
            />

            {showRangeControls && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="quant-xmin-input"
                      className="font-sans text-[12px] font-medium text-[#1E293B] block"
                    >
                      Min <span className="text-[#7C3AED] font-semibold">x_min</span> (V)
                    </label>
                    <input
                      id="quant-xmin-input"
                      type="number"
                      step={0.5}
                      value={xMinInput}
                      onChange={handleXMinChange}
                      onBlur={handleXMinBlur}
                      className="w-full px-2 py-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[12.5px] font-bold text-[#0F172A] tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="quant-xmax-input"
                      className="font-sans text-[12px] font-medium text-[#1E293B] block"
                    >
                      Max <span className="text-[#7C3AED] font-semibold">x_max</span> (V)
                    </label>
                    <input
                      id="quant-xmax-input"
                      type="number"
                      step={0.5}
                      value={xMaxInput}
                      onChange={handleXMaxChange}
                      onBlur={handleXMaxBlur}
                      className="w-full px-2 py-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[12.5px] font-bold text-[#0F172A] tabular-nums"
                    />
                  </div>
                </div>

                {rangeWarning && (
                  <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5 font-sans text-[11.5px] font-medium text-[#B91C1C]">
                    {rangeWarning}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyRangePreset(0, 8)}
                    className={`flex-1 px-2 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      xMin === 0 && xMax === 8
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#C4B5FD]'
                    }`}
                  >
                    [0, 8] V
                  </button>
                  {activeSubTab === 'error-pdf' ? (
                    <button
                      type="button"
                      onClick={() => applyRangePreset(-amplitude, amplitude)}
                      className={`flex-1 px-2 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                        Math.abs(xMin + amplitude) < 1e-4 && Math.abs(xMax - amplitude) < 1e-4
                          ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#C4B5FD]'
                      }`}
                    >
                      [−A, +A]
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => applyRangePreset(-4, 4)}
                      className={`flex-1 px-2 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                        xMin === -4 && xMax === 4
                          ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#C4B5FD]'
                      }`}
                    >
                      [−4, +4] V
                    </button>
                  )}
                </div>
              </>
            )}
          </AsideSection>

          {(showSignalSliders || showSampleControl) && (
            <AsideSection
              divider
              title={
                showSignalSliders && showSampleControl
                  ? 'Signal & Sample'
                  : showSignalSliders
                  ? 'Full-Scale Sinusoid'
                  : 'Test Sample'
              }
            >
              {showSignalSliders && (
                <>
                  <ParamSlider
                    id="quant-amp-slider"
                    label="Amplitude"
                    symbol="A"
                    min={0.5}
                    max={10}
                    step={0.1}
                    value={amplitude}
                    onChange={setAmplitude}
                    displayValue={`${fmtNum(amplitude, 1)} V`}
                  />

                  <ParamSlider
                    id="quant-freq-slider"
                    label="Frequency"
                    symbol="f"
                    min={0.5}
                    max={10}
                    step={0.5}
                    value={frequency}
                    onChange={setFrequency}
                    displayValue={`${fmtNum(frequency, 1)} Hz`}
                  />
                </>
              )}

              {showSampleControl && (
                <div className={`space-y-1.5 ${showSignalSliders ? 'pt-1' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="quant-sample-input"
                      className="font-sans text-[13px] font-medium text-[#1E293B]"
                    >
                      Sample <span className="text-[#7C3AED] font-semibold">x[n]</span>
                    </label>
                    <div className="inline-flex items-center gap-1">
                      <input
                        id="quant-sample-input"
                        type="number"
                        step={0.1}
                        value={sampleXInput}
                        onChange={handleSampleXChange}
                        onBlur={handleSampleXBlur}
                        aria-label="Sample amplitude x[n] in Volts"
                        className="w-20 px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] font-mono text-[12px] font-bold text-[#6D28D9] text-right tabular-nums"
                      />
                      <span className="font-mono text-[11.5px] text-[#64748B]">V</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="Scrub sample amplitude x[n]"
                    min={xMin}
                    max={xMax}
                    step={Math.max(0.01, (xMax - xMin) / 200)}
                    value={Math.max(xMin, Math.min(xMax, sampleX))}
                    onChange={(e) => handleSampleSliderChange(Number(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                </div>
              )}
            </AsideSection>
          )}

          <AsideSection divider>
            <button
              type="button"
              onClick={() => setShowLiveResults((prev) => !prev)}
              aria-expanded={showLiveResults}
              className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#0F172A] hover:text-[#6D28D9] transition-all duration-150 cursor-pointer active:scale-[0.99]"
            >
              <span className="font-title text-[14.5px] font-bold">
                {showLiveResults ? 'Hide Live Result' : 'Show Live Result'}
              </span>
              {showLiveResults ? (
                <ChevronDown className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
              )}
            </button>
            {showLiveResults && (
              <>
            {activeSubTab === 'levels-codes' && (
              <div className="grid grid-cols-2 gap-2">
                <MetricTile label="Codewords N" value={String(sampleResult.N)} />
                <MetricTile label="Levels L" value={String(sampleResult.L)} />
                <MetricTile
                  label="Step size Δ"
                  value={`${fmtTrim(sampleResult.delta, 4)} V`}
                  valueColor="#6D28D9"
                />
                <MetricTile
                  label="Binary code"
                  value={sampleResult.code}
                  valueColor="#6D28D9"
                />
                <MetricTile
                  label="Quantized x̂[n]"
                  value={`${fmtTrim(sampleResult.quantized, 4)} V`}
                />
                <MetricTile
                  label="Interval"
                  value={`[${fmtTrim(sampleResult.intervalLower, 2)}, ${fmtTrim(sampleResult.intervalUpper, 2)})`}
                />
              </div>
            )}

            {activeSubTab === 'error-pdf' && (
              <div className="grid grid-cols-2 gap-2">
                <MetricTile
                  label="Step size Δ"
                  value={`${fmtTrim(sampleResult.delta, 4)} V`}
                  valueColor="#6D28D9"
                />
                <MetricTile
                  label="Quantized x̂[n]"
                  value={`${fmtTrim(sampleResult.quantized, 4)} V`}
                />
                <MetricTile
                  label="Error e_q[n]"
                  value={`${sampleResult.error >= 0 ? '+' : ''}${fmtNum(sampleResult.error, 4)} V`}
                  valueColor={sampleResult.isOverloaded ? '#DC2626' : '#0D9488'}
                />
                <MetricTile
                  label="Bounds ±Δ/2"
                  value={`±${fmtTrim(sampleResult.halfDelta, 4)} V`}
                />
                <MetricTile
                  label="PDF height 1/Δ"
                  value={`${fmtTrim(distStats.pdfHeight, 4)} V⁻¹`}
                  valueColor="#0284C7"
                />
                <MetricTile
                  label="Variance σ_q²"
                  value={`${fmtTrim(distStats.variance, 5)} V²`}
                  valueColor="#6D28D9"
                />
              </div>
            )}

            {activeSubTab === 'resolution-sqnr' && (
              <div className="grid grid-cols-2 gap-2">
                <MetricTile label="Levels L" value={String(sqnrStats.L)} />
                <MetricTile
                  label="Step Δ = 2A/L"
                  value={`${fmtTrim(sqnrStats.delta, 4)} V`}
                  valueColor="#6D28D9"
                />
                <MetricTile
                  label="Signal P_s"
                  value={`${fmtNum(sqnrStats.Ps, 3)} V²`}
                />
                <MetricTile
                  label="Noise P_q"
                  value={
                    sqnrStats.Pq < 0.001
                      ? `${sqnrStats.Pq.toExponential(2)} V²`
                      : `${fmtNum(sqnrStats.Pq, 5)} V²`
                  }
                  valueColor="#0284C7"
                />
                <MetricTile
                  label="SQNR (linear)"
                  value={
                    sqnrStats.sqnrLinear >= 1000
                      ? sqnrStats.sqnrLinear.toFixed(0)
                      : fmtNum(sqnrStats.sqnrLinear, 2)
                  }
                />
                <MetricTile
                  label="SQNR (dB)"
                  value={`${fmtNum(sqnrStats.sqnrDb, 2)} dB`}
                  valueColor="#047857"
                />
              </div>
            )}

            {activeSubTab === 'uniform-nonuniform' && (
              <div className="grid grid-cols-2 gap-2">
                <MetricTile label="Levels L" value={String(sampleResult.L)} />
                <MetricTile
                  label="Uniform step Δ"
                  value={`${fmtTrim(sampleResult.delta, 4)} V`}
                  valueColor="#6D28D9"
                />
                <MetricTile
                  label="Uniform x̂[n]"
                  value={`${fmtTrim(sampleResult.quantized, 4)} V`}
                />
                <MetricTile
                  label="Uniform |e_q|"
                  value={`${fmtNum(Math.abs(sampleResult.error), 4)} V`}
                  valueColor="#6D28D9"
                />
                <MetricTile
                  label="Nonuniform x̂[n]"
                  value={`${fmtTrim(nonuniformSampleResult.quantized, 4)} V`}
                />
                <MetricTile
                  label="Nonuniform |e_q|"
                  value={`${fmtNum(Math.abs(nonuniformSampleResult.error), 4)} V`}
                  valueColor="#0D9488"
                />
              </div>
            )}
              </>
            )}
          </AsideSection>
        </SimAsidePanel>
      </SimMainRow>
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 5 · Section 5.3"
      title="Quantization"
      description="Explore discrete amplitude levels, binary codewords, quantization error, uniform-error variance, SQNR, and uniform vs. nonuniform companding."
      activeTab={activeTab}
      onTabChange={setActiveTab}
      subTabs={QUANTIZATION_SUB_TABS}
      activeSubTab={activeSubTab}
      onSubTabChange={setActiveSubTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      onAcademicReset={handleReset}
      disableCircuitTab={true}
      simulationContent={simulationContent}
      notesContent={
        <ReferenceNotesView
          title="Quantization — Reference Notes"
          subtitle="Quantization Levels, Step Size, Quantization Error, Uniform-Error Variance, Full-Scale SQNR, and Companding."
          sections={QUANTIZATION_REFERENCE_SECTIONS}
        />
      }
      applicationsContent={null}
    />
  );
}
