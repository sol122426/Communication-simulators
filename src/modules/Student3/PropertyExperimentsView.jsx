import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  CHART_COLORS,
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ParamChoiceGrid,
  ParamSlider,
  MoreParamsSection,
  ToggleChipButton,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import ComparisonSignalPlot from './ComparisonSignalPlot.jsx';
import {
  generateInputSignal,
  generateImpulseResponse,
  evaluateDiscreteSystem,
  combineSignals,
  shiftSignal,
  maxSignalDifference,
} from './signalMath.js';

const EXPERIMENTS = [
  { id: 'linearity', label: 'Linearity' },
  { id: 'time_invariance', label: 'Time Invariance' },
  { id: 'causality', label: 'Causality' },
  { id: 'stability', label: 'BIBO Stability' },
];

const LINEARITY_SYSTEMS = [
  { id: 'gain', label: 'Gain (y = K·x) — Linear' },
  { id: 'delay', label: 'Delay (y = x[n−D]) — Linear' },
  { id: 'moving_average', label: 'Moving Average — Linear' },
  { id: 'squarer', label: 'Squarer (y = x²) — Non-Linear' },
  { id: 'offset', label: 'DC Offset (y = x + 0.8) — Non-Linear' },
];

const TI_SYSTEMS = [
  { id: 'gain', label: 'Gain (y = K·x) — Time-Invariant' },
  { id: 'delay', label: 'Delay (y = x[n−D]) — Time-Invariant' },
  { id: 'moving_average', label: 'Moving Average — Time-Invariant' },
  { id: 'time_varying', label: 'Modulated Gain cos(0.45n)·x — Time-Varying' },
];

const CAUSAL_SYSTEMS = [
  { id: 'delay', label: 'Delay / Advance (y = x[n−D])' },
  { id: 'gain', label: 'Gain (y = K·x) — Causal' },
  { id: 'moving_average', label: 'Moving Average — Causal' },
  { id: 'non_causal_avg', label: 'Forward Avg 0.5(x[n]+x[n+2]) — Non-Causal' },
];

const BIBO_SYSTEMS = [
  { id: 'gain', label: 'Gain (y = K·x) — BIBO Stable' },
  { id: 'delay', label: 'Delay (y = x[n−D]) — BIBO Stable' },
  { id: 'moving_average', label: 'Moving Average — BIBO Stable' },
  { id: 'accumulator', label: 'Accumulator (y[n] = Σ x[k]) — Unstable' },
  { id: 'unstable_feedback', label: 'Feedback (y[n]=1.15y[n−1]+x[n]) — Unstable' },
];

export default function PropertyExperimentsView({
  activeSystemType = 'moving_average',
  activeSystemParams = { gain: 1.5, delay: 3, windowSize: 4 },
}) {
  const [selectedExp, setSelectedExp] = useState('linearity');
  const [showMoreParams, setShowMoreParams] = useState(false);

  const [linSystem, setLinSystem] = useState(activeSystemType);
  const [scaleA, setScaleA] = useState(1.5);
  const [scaleB, setScaleB] = useState(1.0);

  const [tiSystem, setTiSystem] = useState(activeSystemType);
  const [tiShift, setTiShift] = useState(4);

  const [causalSystem, setCausalSystem] = useState('delay');
  const [causalDelay, setCausalDelay] = useState(-3);
  const [injectFutureSpike, setInjectFutureSpike] = useState(true);
  const testInstant = 5;

  const [biboSystem, setBiboSystem] = useState('moving_average');
  const [biboInputType, setBiboInputType] = useState('step');
  const [biboBound, setBiboBound] = useState(1.0);

  const linearityData = useMemo(() => {
    const x1 = generateInputSignal('rect', { amplitude: 1.0, shift: 1, pulseWidth: 5 }, false);
    const x2 = generateInputSignal('sine', { amplitude: 1.0, shift: 8, frequency: 0.1 }, false);
    const xCombined = combineSignals(x1, x2, scaleA, scaleB);

    const y1 = evaluateDiscreteSystem(x1, linSystem, activeSystemParams);
    const y2 = evaluateDiscreteSystem(x2, linSystem, activeSystemParams);
    const yLinearSum = combineSignals(y1, y2, scaleA, scaleB);
    const yCombined = evaluateDiscreteSystem(xCombined, linSystem, activeSystemParams);

    const maxDiff = maxSignalDifference(yCombined, yLinearSum, 2);
    const passed = maxDiff < 0.02;

    const formulaTex = passed
      ? 'T\\{a\\,x_1[n] + b\\,x_2[n]\\} = a\\,T\\{x_1[n]\\} + b\\,T\\{x_2[n]\\}'
      : 'T\\{a\\,x_1[n] + b\\,x_2[n]\\} \\neq a\\,T\\{x_1[n]\\} + b\\,T\\{x_2[n]\\}';

    return { x1, x2, xCombined, yCombined, yLinearSum, maxDiff, passed, formulaTex };
  }, [linSystem, scaleA, scaleB, activeSystemParams]);

  const tiData = useMemo(() => {
    const xOrig = generateInputSignal('rect', { amplitude: 1.5, shift: 3, pulseWidth: 6 }, false);
    const xShifted = shiftSignal(xOrig, tiShift);

    const yOrig = evaluateDiscreteSystem(xOrig, tiSystem, activeSystemParams);
    const yRefShifted = shiftSignal(yOrig, tiShift);
    const yOfShifted = evaluateDiscreteSystem(xShifted, tiSystem, activeSystemParams);

    const maxDiff = maxSignalDifference(yOfShifted, yRefShifted, 4);
    const passed = maxDiff < 0.02;

    const formulaTex = passed
      ? 'T\\{x[n - n_0]\\} = y[n - n_0]'
      : 'T\\{x[n - n_0]\\} \\neq y[n - n_0]';

    return { xOrig, xShifted, yOfShifted, yRefShifted, maxDiff, passed, formulaTex };
  }, [tiSystem, tiShift, activeSystemParams]);

  const causalityData = useMemo(() => {
    const params = { ...activeSystemParams, delay: causalDelay };
    const h = generateImpulseResponse(causalSystem, params, false);

    const xBase = generateInputSignal('rect', { amplitude: 1.0, shift: 0, pulseWidth: 5 }, false);
    const xFutureSpike = generateInputSignal('impulse', { amplitude: 2.0, shift: testInstant + 3 }, false);
    const xTest = injectFutureSpike ? combineSignals(xBase, xFutureSpike, 1, 1) : xBase;

    const yBase = evaluateDiscreteSystem(xBase, causalSystem, params);
    const yTest = evaluateDiscreteSystem(xTest, causalSystem, params);

    const yBaseAtN0 = yBase.find((p) => p.n === testInstant)?.val ?? 0;
    const yTestAtN0 = yTest.find((p) => p.n === testInstant)?.val ?? 0;
    const futureLeak = Math.abs(yTestAtN0 - yBaseAtN0);

    const negativeEnergy = h
      .filter((p) => p.n < 0)
      .reduce((acc, p) => acc + Math.abs(p.val), 0);

    const passed = negativeEnergy < 0.001 && futureLeak < 0.001;

    const formulaTex = passed
      ? 'h[n] = 0 \\text{ for } n < 0 \\implies y[n_0] \\text{ uses } k \\le n_0'
      : 'h[n] \\neq 0 \\text{ for } n < 0 \\implies y[n_0] \\text{ uses future } x[k]';

    return {
      h,
      xBase,
      xTest,
      yBase,
      yTest,
      futureLeak,
      negativeEnergy,
      passed,
      formulaTex,
    };
  }, [causalSystem, causalDelay, injectFutureSpike, activeSystemParams]);

  const biboData = useMemo(() => {
    const xBounded = generateInputSignal(
      biboInputType,
      { amplitude: biboBound, shift: 0, pulseWidth: 8, frequency: 0.12 },
      false
    );
    const yOut = evaluateDiscreteSystem(xBounded, biboSystem, activeSystemParams);
    const h = generateImpulseResponse(biboSystem, activeSystemParams, false);

    let maxAbsY = 0;
    yOut.forEach((pt) => {
      if (Math.abs(pt.val) > maxAbsY) maxAbsY = Math.abs(pt.val);
    });

    const isFiniteSystem = biboSystem !== 'accumulator' && biboSystem !== 'unstable_feedback';
    const sumAbsH = isFiniteSystem ? h.reduce((acc, p) => acc + Math.abs(p.val), 0) : Infinity;
    const passed = isFiniteSystem;
    const theoreticalBound = passed ? biboBound * sumAbsH : Infinity;

    const formulaTex = passed
      ? `\\sum |h[n]| = ${sumAbsH.toFixed(2)} < \\infty \\implies |y[n]| \\le ${theoreticalBound.toFixed(2)}`
      : '\\sum |h[n]| = \\infty \\implies \\text{Unbounded output } y[n]';

    return { xBounded, yOut, maxAbsY, sumAbsH, theoreticalBound, passed, formulaTex };
  }, [biboSystem, biboInputType, biboBound, activeSystemParams]);

  const activeExperiment = useMemo(() => {
    if (selectedExp === 'linearity') return linearityData;
    if (selectedExp === 'time_invariance') return tiData;
    if (selectedExp === 'causality') return causalityData;
    return biboData;
  }, [selectedExp, linearityData, tiData, causalityData, biboData]);

  const formulaHtml = useMemo(
    () => katex.renderToString(activeExperiment.formulaTex, { throwOnError: false, displayMode: false }),
    [activeExperiment.formulaTex]
  );

  const expInfo = useMemo(() => {
    if (selectedExp === 'linearity') {
      return {
        summary: linearityData.passed
          ? `Superposition holds (Max |Δ| = ${linearityData.maxDiff.toFixed(3)}): scaling and summing before the system matches scaling and summing after.`
          : `Superposition fails! Non-linear distortion causes T{a·x₁+b·x₂} to diverge from a·y₁+b·y₂ by ${linearityData.maxDiff.toFixed(2)}.`,
        cards: [
          { title: 'Combined Input', dotColor: CHART_COLORS.primary, text: `Weight a = ${scaleA.toFixed(1)} and b = ${scaleB.toFixed(1)} form the probe x_comb = a·x₁ + b·x₂.` },
          { title: 'Homogeneity & Additivity', dotColor: CHART_COLORS.secondary, text: 'Linear operators commute with scalar multiplication and signal addition.' },
          { title: 'Measured Error', dotColor: linearityData.passed ? CHART_COLORS.success : CHART_COLORS.danger, text: `Max |Δ| = ${linearityData.maxDiff.toFixed(3)} (${linearityData.passed ? 'Pass' : 'Fail'}).` },
        ],
      };
    }
    if (selectedExp === 'time_invariance') {
      return {
        summary: tiData.passed
          ? `Time invariance holds: shifting the input by n₀ = ${tiShift} shifts the output identically without altering waveform shape.`
          : `Time-varying behavior: explicit time dependence causes shifted inputs to produce a different output shape (Max |Δ| = ${tiData.maxDiff.toFixed(2)}).`,
        cards: [
          { title: 'Shifted Probe', dotColor: CHART_COLORS.primary, text: `Input x[n] is delayed or advanced by n₀ = ${tiShift >= 0 ? `+${tiShift}` : tiShift} samples.` },
          { title: 'Reference Output', dotColor: CHART_COLORS.secondary, text: 'Compares T{x[n−n₀]} directly against shifted original output y[n−n₀].' },
          { title: 'Shift Consistency', dotColor: tiData.passed ? CHART_COLORS.success : CHART_COLORS.danger, text: `Max |Δ| = ${tiData.maxDiff.toFixed(3)} (${tiData.passed ? 'Time-Invariant' : 'Time-Varying'}).` },
        ],
      };
    }
    if (selectedExp === 'causality') {
      return {
        summary: causalityData.passed
          ? `Causal response: h[n] = 0 for all n < 0, and injecting a future spike at n = ${testInstant + 3} produces zero change at y[${testInstant}].`
          : `Non-causal anticipation: h[n] has energy in n < 0 (${causalityData.negativeEnergy.toFixed(2)}), so y[${testInstant}] reacts to future input!`,
        cards: [
          { title: 'Left-Side Support', dotColor: CHART_COLORS.primary, text: `Energy of h[n] for n < 0 is ${causalityData.negativeEnergy.toFixed(2)} (must be 0 for causality).` },
          { title: 'Future Spike Test', dotColor: CHART_COLORS.secondary, text: `Tests whether modifying x[${testInstant + 3}] affects output y[${testInstant}].` },
          { title: 'Causality Verdict', dotColor: causalityData.passed ? CHART_COLORS.success : CHART_COLORS.danger, text: `Δy[${testInstant}] = ${causalityData.futureLeak.toFixed(2)} (${causalityData.passed ? 'Causal' : 'Non-Causal'}).` },
        ],
      };
    }
    return {
      summary: biboData.passed
        ? `BIBO Stable: Σ|h[n]| = ${biboData.sumAbsH.toFixed(2)} < ∞ guarantees every bounded input |x| ≤ ${biboBound.toFixed(1)} produces a bounded output.`
        : `BIBO Unstable: Σ|h[n]| = ∞ causes output y[n] to diverge unboundedly even though |x[n]| ≤ ${biboBound.toFixed(1)}.`,
      cards: [
        { title: 'Input Bound', dotColor: CHART_COLORS.primary, text: `Input magnitude is strictly capped inside ±${biboBound.toFixed(1)}.` },
        { title: 'Impulse Sum Σ|h[n]|', dotColor: CHART_COLORS.secondary, text: Number.isFinite(biboData.sumAbsH) ? `Absolute sum is finite (${biboData.sumAbsH.toFixed(2)}).` : 'Absolute impulse sum diverges to ∞.' },
        { title: 'Peak Output |y|', dotColor: biboData.passed ? CHART_COLORS.success : CHART_COLORS.danger, text: `Max |y| = ${biboData.maxAbsY.toFixed(2)} (${biboData.passed ? 'Bounded' : 'Growing!'}).` },
      ],
    };
  }, [selectedExp, linearityData, scaleA, scaleB, tiData, tiShift, causalityData, biboData, biboBound]);

  return (
    <div className="space-y-4">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            {selectedExp === 'linearity' && (
              <>
                <ComparisonSignalPlot
                  title="Combined Input: a·x₁[n] + b·x₂[n]"
                  series={[
                    { label: 'a·x₁ + b·x₂', shortLabel: 'x_comb', data: linearityData.xCombined, color: CHART_COLORS.primary },
                  ]}
                  yLabel="Input"
                />
                <ComparisonSignalPlot
                  title="Superposition: T{a·x₁+b·x₂} vs a·y₁+b·y₂"
                  series={[
                    { label: 'T{a·x₁ + b·x₂}', shortLabel: 'T{comb}', data: linearityData.yCombined, color: CHART_COLORS.secondary },
                    {
                      label: 'a·y₁ + b·y₂',
                      shortLabel: 'a·y₁+b·y₂',
                      data: linearityData.yLinearSum,
                      color: linearityData.passed ? CHART_COLORS.accentOrange : CHART_COLORS.danger,
                      dashed: true,
                    },
                  ]}
                  yLabel="Output"
                  headerMetaExtra={
                    <span className={linearityData.passed ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                      Max |Δ| = {linearityData.maxDiff.toFixed(3)}
                    </span>
                  }
                />
              </>
            )}

            {selectedExp === 'time_invariance' && (
              <>
                <ComparisonSignalPlot
                  title="Original vs Shifted Input"
                  series={[
                    { label: 'x[n]', data: tiData.xOrig, color: CHART_COLORS.primary },
                    { label: `x[n − (${tiShift})]`, shortLabel: 'x_shift', data: tiData.xShifted, color: CHART_COLORS.secondary, dashed: true },
                  ]}
                  yLabel="Input"
                />
                <ComparisonSignalPlot
                  title="Output: T{x[n−n₀]} vs y[n−n₀]"
                  series={[
                    { label: 'T{x[n−n₀]}', shortLabel: 'T{x_shift}', data: tiData.yOfShifted, color: CHART_COLORS.secondary },
                    {
                      label: 'y[n−n₀]',
                      shortLabel: 'y_shift',
                      data: tiData.yRefShifted,
                      color: tiData.passed ? CHART_COLORS.accentOrange : CHART_COLORS.danger,
                      dashed: true,
                    },
                  ]}
                  yLabel="Output"
                  headerMetaExtra={
                    <span className={tiData.passed ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                      Max |Δ| = {tiData.maxDiff.toFixed(3)}
                    </span>
                  }
                />
              </>
            )}

            {selectedExp === 'causality' && (
              <>
                <ComparisonSignalPlot
                  title="Impulse Response h[n] (n < 0 check)"
                  series={[
                    {
                      label: 'h[n]',
                      data: causalityData.h,
                      color: causalityData.negativeEnergy > 0 ? CHART_COLORS.danger : CHART_COLORS.primary,
                    },
                  ]}
                  shadedZones={[
                    {
                      x1: -5,
                      x2: -0.2,
                      fill: 'rgba(220, 38, 38, 0.08)',
                      label: 'n < 0',
                      textColor: '#DC2626',
                    },
                  ]}
                  verticalMarker={{ x: 0, color: '#64748B', label: 'n=0' }}
                  yLabel="h[n]"
                />
                <ComparisonSignalPlot
                  title={`Future-Input Probe at n₀ = ${testInstant}`}
                  series={[
                    { label: 'x_test', shortLabel: 'x', data: causalityData.xTest, color: CHART_COLORS.primary, opacity: 0.65, dashed: true },
                    { label: 'y_base', shortLabel: 'y_base', data: causalityData.yBase, color: CHART_COLORS.secondary },
                    {
                      label: 'y_test',
                      shortLabel: 'y_test',
                      data: causalityData.yTest,
                      color: causalityData.passed ? CHART_COLORS.tertiary : CHART_COLORS.danger,
                      dashed: true,
                    },
                  ]}
                  shadedZones={[
                    {
                      x1: testInstant + 0.5,
                      x2: 35,
                      fill: 'rgba(234, 88, 12, 0.06)',
                      label: `Future (n > ${testInstant})`,
                      textColor: '#EA580C',
                    },
                  ]}
                  verticalMarker={{ x: testInstant, color: '#DC2626', label: `n₀=${testInstant}` }}
                  yLabel="Amplitude"
                  headerMetaExtra={
                    <span className={causalityData.passed ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                      Δy[{testInstant}] = {causalityData.futureLeak.toFixed(2)}
                    </span>
                  }
                />
              </>
            )}

            {selectedExp === 'stability' && (
              <>
                <ComparisonSignalPlot
                  title={`Bounded Input x[n] (|x| ≤ ${biboBound.toFixed(1)})`}
                  series={[
                    { label: 'x[n]', shortLabel: 'x', data: biboData.xBounded, color: CHART_COLORS.primary },
                  ]}
                  horizontalBounds={[
                    { val: biboBound, color: CHART_COLORS.accentOrange, label: `+B_x = +${biboBound.toFixed(1)}` },
                    { val: -biboBound, color: CHART_COLORS.accentOrange, label: `-B_x = -${biboBound.toFixed(1)}` },
                  ]}
                  yLabel="x[n]"
                />
                <ComparisonSignalPlot
                  title="Output y[n] & Boundedness Check"
                  series={[
                    {
                      label: 'y[n]',
                      shortLabel: 'y',
                      data: biboData.yOut,
                      color: biboData.passed ? CHART_COLORS.secondary : CHART_COLORS.danger,
                    },
                  ]}
                  horizontalBounds={
                    biboData.passed
                      ? [
                          {
                            val: biboData.theoreticalBound,
                            color: CHART_COLORS.success,
                            label: `Bound ±${biboData.theoreticalBound.toFixed(1)}`,
                          },
                          {
                            val: -biboData.theoreticalBound,
                            color: CHART_COLORS.success,
                          },
                        ]
                      : []
                  }
                  yLabel="y[n]"
                  headerMetaExtra={
                    <span className={biboData.passed ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                      Max |y| = {biboData.maxAbsY.toFixed(2)} {biboData.passed ? '(Bounded)' : '(Growing!)'}
                    </span>
                  }
                />
              </>
            )}
          </SimGraphsPair>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Property Experiment Controls">
          <AsideSection title="Property Test">
            <ParamChoiceGrid
              options={EXPERIMENTS}
              value={selectedExp}
              onChange={setSelectedExp}
              cols={2}
              ariaLabel="Select property experiment"
            />
            <div
              className={`inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold ${
                activeExperiment.passed
                  ? 'bg-[#DCFCE7] border-[#16A34A]/35 text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#DC2626]/35 text-[#B91C1C]'
              }`}
            >
              {activeExperiment.passed ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{activeExperiment.passed ? 'Property Passes' : 'Property Fails'}</span>
            </div>
          </AsideSection>

          <AsideSection divider>
            {selectedExp === 'linearity' && (
              <>
                <label className="block space-y-1">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155] block">Test System</span>
                  <select
                    value={linSystem}
                    onChange={(e) => setLinSystem(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    {LINEARITY_SYSTEMS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToggleChipButton active={linSystem === 'moving_average'} onClick={() => setLinSystem('moving_average')}>
                    Pass Example
                  </ToggleChipButton>
                  <ToggleChipButton active={linSystem === 'squarer'} onClick={() => setLinSystem('squarer')}>
                    Fail Example
                  </ToggleChipButton>
                </div>
                <ParamSlider id="prop-a" label="Weight" symbol="a" min={-2} max={2} step={0.5} value={scaleA} onChange={setScaleA} displayValue={scaleA.toFixed(1)} />
                <ParamSlider id="prop-b" label="Weight" symbol="b" min={-2} max={2} step={0.5} value={scaleB} onChange={setScaleB} displayValue={scaleB.toFixed(1)} />
              </>
            )}

            {selectedExp === 'time_invariance' && (
              <>
                <label className="block space-y-1">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155] block">Test System</span>
                  <select
                    value={tiSystem}
                    onChange={(e) => setTiSystem(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    {TI_SYSTEMS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToggleChipButton active={tiSystem === 'delay'} onClick={() => setTiSystem('delay')}>
                    Pass Example
                  </ToggleChipButton>
                  <ToggleChipButton active={tiSystem === 'time_varying'} onClick={() => setTiSystem('time_varying')}>
                    Fail Example
                  </ToggleChipButton>
                </div>
                <ParamSlider
                  id="prop-ti-shift"
                  label="Shift"
                  symbol="n₀"
                  min={-4}
                  max={10}
                  step={1}
                  value={tiShift}
                  onChange={(v) => setTiShift(Math.round(v))}
                  displayValue={tiShift >= 0 ? `+${tiShift}` : `${tiShift}`}
                />
              </>
            )}

            {selectedExp === 'causality' && (
              <>
                <label className="block space-y-1">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155] block">Test System</span>
                  <select
                    value={causalSystem}
                    onChange={(e) => setCausalSystem(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    {CAUSAL_SYSTEMS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToggleChipButton
                    active={causalSystem === 'delay' && causalDelay >= 0}
                    onClick={() => {
                      setCausalSystem('delay');
                      setCausalDelay(3);
                    }}
                  >
                    Causal
                  </ToggleChipButton>
                  <ToggleChipButton
                    active={causalSystem === 'delay' && causalDelay < 0}
                    onClick={() => {
                      setCausalSystem('delay');
                      setCausalDelay(-3);
                    }}
                  >
                    Non-Causal
                  </ToggleChipButton>
                </div>
                <ParamSlider
                  id="prop-causal-d"
                  label="Shift"
                  symbol="D"
                  min={-4}
                  max={6}
                  step={1}
                  value={causalDelay}
                  onChange={(v) => setCausalDelay(Math.round(v))}
                  displayValue={causalDelay >= 0 ? `+${causalDelay}` : `${causalDelay}`}
                />
                <ToggleChipButton
                  active={injectFutureSpike}
                  onClick={() => setInjectFutureSpike((p) => !p)}
                  className="w-full"
                >
                  Future Spike at n = {testInstant + 3}
                </ToggleChipButton>
              </>
            )}

            {selectedExp === 'stability' && (
              <>
                <label className="block space-y-1">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155] block">Test System</span>
                  <select
                    value={biboSystem}
                    onChange={(e) => setBiboSystem(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    {BIBO_SYSTEMS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToggleChipButton active={biboSystem === 'moving_average'} onClick={() => setBiboSystem('moving_average')}>
                    Stable
                  </ToggleChipButton>
                  <ToggleChipButton active={biboSystem === 'accumulator'} onClick={() => setBiboSystem('accumulator')}>
                    Unstable
                  </ToggleChipButton>
                </div>
                <ParamSlider
                  id="prop-bibo-bound"
                  label="Input Bound"
                  symbol="Bₓ"
                  min={0.5}
                  max={2.5}
                  step={0.5}
                  value={biboBound}
                  onChange={setBiboBound}
                  displayValue={`±${biboBound.toFixed(1)}`}
                />
              </>
            )}
          </AsideSection>

          <MoreParamsSection
            isOpen={showMoreParams}
            onToggle={() => setShowMoreParams((p) => !p)}
            label="Test Details & Probe"
          >
            {selectedExp === 'stability' && (
              <label className="block space-y-1">
                <span className="font-sans text-[12px] font-semibold text-[#475569] block">Bounded Input Type</span>
                <select
                  value={biboInputType}
                  onChange={(e) => setBiboInputType(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                >
                  <option value="step">Unit Step u[n]</option>
                  <option value="rect">Rect Pulse (W=8)</option>
                  <option value="sine">Bounded Sine Wave</option>
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              <MetricTile
                label="Verdict"
                value={activeExperiment.passed ? 'PASS' : 'FAIL'}
                valueColor={activeExperiment.passed ? CHART_COLORS.success : CHART_COLORS.danger}
              />
              <MetricTile
                label={selectedExp === 'stability' ? 'Max |y|' : selectedExp === 'causality' ? 'Leak Δy' : 'Max |Δ|'}
                value={
                  selectedExp === 'stability'
                    ? biboData.maxAbsY.toFixed(2)
                    : selectedExp === 'causality'
                    ? causalityData.futureLeak.toFixed(2)
                    : selectedExp === 'linearity'
                    ? linearityData.maxDiff.toFixed(3)
                    : tiData.maxDiff.toFixed(3)
                }
              />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={expInfo.summary}
        formulaHtml={formulaHtml}
        cards={expInfo.cards}
      />
    </div>
  );
}
