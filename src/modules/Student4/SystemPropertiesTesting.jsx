import React, { useState, useMemo } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import {
  CHART_COLORS,
  SimMainRow,
  SimGraphsColumn,
  SimGraphsPair,
  SimAsidePanel,
  AsideSection,
  ParamSlider,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import {
  T_MIN,
  T_MAX,
  DT,
  generateContinuousInput,
  computeParametricConvolution,
  combineSignalResults,
  computeCombinedParametricConvolution,
  computeShiftedOutputReference,
  computeResultDifference,
} from './convolutionMath.js';
import { TimeSignalPlot } from './ConvolutionChart.jsx';

const SIGNAL_OPTIONS = [
  { id: 'rect', label: 'Rectangular Pulse' },
  { id: 'step', label: 'Unit Step' },
  { id: 'sine', label: 'Sine Wave' },
  { id: 'impulse', label: 'Impulse' },
];

const SYSTEM_LABELS = {
  moving_average: 'Moving Average',
  exponential: 'Exponential Decay',
  gain: 'Gain',
  delay: 'Time Delay',
};

const TOLERANCE = 1e-2;

export default function SystemPropertiesTesting({
  mode = 'linearity',
  inputType,
  inputParams,
  systemType,
  systemParams,
  xResult,
  yResult,
}) {
  const [sig1Type, setSig1Type] = useState('rect');
  const [sig1Scale, setSig1Scale] = useState(1.0);
  const [sig2Type, setSig2Type] = useState('sine');
  const [sig2Scale, setSig2Scale] = useState(1.0);
  const [timeShift, setTimeShift] = useState(2.5);

  const systemLabel = SYSTEM_LABELS[systemType] || 'Active System';

  const linearity = useMemo(() => {
    const p1 = { amplitude: sig1Scale, shift: 0.0, pulseWidth: 2.5, frequency: 0.25 };
    const p2 = { amplitude: sig2Scale, shift: 1.5, pulseWidth: 2.5, frequency: 0.25 };

    const y1 = computeParametricConvolution(sig1Type, p1, systemType, systemParams, T_MIN, T_MAX, DT);
    const y2 = computeParametricConvolution(sig2Type, p2, systemType, systemParams, T_MIN, T_MAX, DT);
    const ySum = combineSignalResults(y1, y2);

    const yCombined = computeCombinedParametricConvolution(
      sig1Type,
      p1,
      sig2Type,
      p2,
      systemType,
      systemParams,
      T_MIN,
      T_MAX,
      DT
    );

    const maxDiff = computeResultDifference(yCombined, ySum);
    const satisfied = maxDiff < TOLERANCE;

    return { y1, y2, ySum, yCombined, maxDiff, satisfied };
  }, [sig1Type, sig1Scale, sig2Type, sig2Scale, systemType, systemParams]);

  const timeInvariance = useMemo(() => {
    const shiftedParams = {
      ...inputParams,
      shift: (inputParams.shift ?? 0) + timeShift,
    };

    const xShifted = generateContinuousInput(inputType, shiftedParams, T_MIN, T_MAX, DT);
    const yOfShiftedInput = computeParametricConvolution(
      inputType,
      shiftedParams,
      systemType,
      systemParams,
      T_MIN,
      T_MAX,
      DT
    );
    const yShiftedRef = computeShiftedOutputReference(
      inputType,
      inputParams,
      systemType,
      systemParams,
      timeShift,
      T_MIN,
      T_MAX,
      DT
    );

    const maxDiff = computeResultDifference(yOfShiftedInput, yShiftedRef);
    const satisfied = maxDiff < TOLERANCE;

    return { xShifted, yOfShiftedInput, yShiftedRef, maxDiff, satisfied };
  }, [inputType, inputParams, systemType, systemParams, timeShift]);

  const isLinearity = mode === 'linearity';
  const activeResult = isLinearity ? linearity : timeInvariance;

  return (
    <div className="space-y-4">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            {isLinearity ? (
              <>
                <TimeSignalPlot
                  title="Separate Outputs"
                  primaryLabel="y₁"
                  points={linearity.y1.points}
                  impulses={linearity.y1.impulses}
                  color={CHART_COLORS.primary}
                  extraSeries={[
                    {
                      label: 'y₂',
                      points: linearity.y2.points,
                      impulses: linearity.y2.impulses,
                      color: CHART_COLORS.tertiary,
                    },
                  ]}
                  xLabel="Time t (s)"
                  yLabel="Amplitude"
                  minHeightClass="h-[320px] sm:h-[350px] lg:h-[380px]"
                />
                <TimeSignalPlot
                  title="Superposition Output Comparison"
                  primaryLabel="T{a·x₁+b·x₂}"
                  points={linearity.yCombined.points}
                  impulses={linearity.yCombined.impulses}
                  color={CHART_COLORS.secondary}
                  extraSeries={[
                    {
                      label: 'y₁+y₂',
                      points: linearity.ySum.points,
                      impulses: linearity.ySum.impulses,
                      color: '#64748B',
                      dashed: true,
                    },
                  ]}
                  xLabel="Time t (s)"
                  yLabel="Amplitude"
                  minHeightClass="h-[320px] sm:h-[350px] lg:h-[380px]"
                />
              </>
            ) : (
              <>
                <TimeSignalPlot
                  title="Original vs. Shifted Input"
                  primaryLabel="x(t)"
                  points={xResult.points}
                  impulses={xResult.impulses}
                  color={CHART_COLORS.primary}
                  extraSeries={[
                    {
                      label: `x(t${timeShift >= 0 ? `−${timeShift.toFixed(1)}` : `+${Math.abs(timeShift).toFixed(1)}`})`,
                      points: timeInvariance.xShifted.points,
                      impulses: timeInvariance.xShifted.impulses,
                      color: CHART_COLORS.tertiary,
                      dashed: true,
                    },
                  ]}
                  xLabel="Time t (s)"
                  yLabel="Amplitude (V)"
                  unit="V"
                  minHeightClass="h-[320px] sm:h-[350px] lg:h-[380px]"
                />
                <TimeSignalPlot
                  title="Shifted Input Output vs. y(t − Δt)"
                  primaryLabel="T{x(t−Δt)}"
                  points={timeInvariance.yOfShiftedInput.points}
                  impulses={timeInvariance.yOfShiftedInput.impulses}
                  color={CHART_COLORS.secondary}
                  extraSeries={[
                    {
                      label: 'y(t−Δt)',
                      points: timeInvariance.yShiftedRef.points,
                      impulses: timeInvariance.yShiftedRef.impulses,
                      color: CHART_COLORS.accentOrange,
                      dashed: true,
                    },
                    {
                      label: 'y(t)',
                      points: yResult.points,
                      impulses: yResult.impulses,
                      color: '#64748B',
                    },
                  ]}
                  xLabel="Time t (s)"
                  yLabel="Amplitude"
                  minHeightClass="h-[320px] sm:h-[350px] lg:h-[380px]"
                />
              </>
            )}
          </SimGraphsPair>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Verification Controls">
          <AsideSection title="Verification">
            <div
              className={`inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold ${
                activeResult.satisfied
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C]'
              }`}
            >
              {activeResult.satisfied ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isLinearity
                  ? activeResult.satisfied
                    ? 'Linearity Satisfied'
                    : 'Not Linear'
                  : activeResult.satisfied
                  ? 'Time-Invariant'
                  : 'Time-Varying'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <MetricTile label="System" value={systemLabel} />
              <MetricTile
                label="Error |Δ|"
                value={activeResult.maxDiff.toFixed(3)}
                valueColor={activeResult.satisfied ? CHART_COLORS.success : CHART_COLORS.danger}
              />
            </div>
          </AsideSection>

          <AsideSection divider>
            {isLinearity ? (
              <>
                <label className="block space-y-1">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155] block">Input 1: x₁(t)</span>
                  <select
                    value={sig1Type}
                    onChange={(e) => setSig1Type(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    {SIGNAL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <ParamSlider
                  id="lin-scale-a"
                  label="Scale"
                  symbol="a"
                  min={-2.0}
                  max={2.0}
                  step={0.5}
                  value={sig1Scale}
                  onChange={setSig1Scale}
                  displayValue={sig1Scale.toFixed(1)}
                />

                <label className="block space-y-1">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155] block">Input 2: x₂(t)</span>
                  <select
                    value={sig2Type}
                    onChange={(e) => setSig2Type(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[13px] text-[#0F172A] cursor-pointer"
                  >
                    {SIGNAL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <ParamSlider
                  id="lin-scale-b"
                  label="Scale"
                  symbol="b"
                  min={-2.0}
                  max={2.0}
                  step={0.5}
                  value={sig2Scale}
                  onChange={setSig2Scale}
                  displayValue={sig2Scale.toFixed(1)}
                />
              </>
            ) : (
              <ParamSlider
                id="ti-shift"
                label="Time Shift"
                symbol="Δt"
                min={-4.0}
                max={6.0}
                step={0.5}
                value={timeShift}
                onChange={setTimeShift}
                displayValue={`${timeShift >= 0 ? `+${timeShift.toFixed(1)}` : timeShift.toFixed(1)} s`}
              />
            )}
          </AsideSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={
          isLinearity
            ? `Superposition T{a·x₁ + b·x₂} matches a·y₁ + b·y₂ identically for the ${systemLabel} system (max difference |Δ| = ${linearity.maxDiff.toFixed(3)}).`
            : `Delaying x(t) by Δt = ${timeShift.toFixed(1)} s shifts output y(t) by the exact same Δt without altering waveform shape.`
        }
        formulaTex={
          isLinearity
            ? 'T\\{a\\,x_1(t) + b\\,x_2(t)\\} = a\\,T\\{x_1(t)\\} + b\\,T\\{x_2(t)\\}'
            : 'T\\{x(t - \\Delta t)\\} = y(t - \\Delta t)'
        }
      />
    </div>
  );
}
