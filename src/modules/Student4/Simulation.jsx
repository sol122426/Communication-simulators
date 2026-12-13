import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Activity,
  BookOpen,
  ListOrdered,
  AudioWaveform,
  Scale,
  Zap,
  Layers,
  AlertCircle,
} from 'lucide-react';
import {
  T_MIN,
  T_MAX,
  DT,
  generateContinuousInput,
  generateContinuousImpulseResponse,
  computeParametricConvolution,
  computeContinuousConvolution,
  computeIntegrandSnapshot,
  computeStepByStepExplanation,
  getOutputSignalInterpretation,
} from './convolutionMath.js';
import {
  DEFAULT_CUSTOM_EXPR,
  CUSTOM_SIGNAL_EXAMPLES,
  compileConvolutionExpression,
} from './customSignalParser.js';
import { TimeSignalPlot, IntegrandOverlapPlot } from './ConvolutionChart.jsx';
import {
  LiveEvaluationNotesSection,
  SystemPropertiesTestsSection,
} from './ConvolutionReferenceSections.jsx';
import ConvolutionShell from './ConvolutionShell.jsx';
import ConvolutionStepExplorer from './ConvolutionStepExplorer.jsx';
import TimeFrequencySection from './TimeFrequencySection.jsx';
import ConvolutionApplicationsView from './ConvolutionApplicationsView.jsx';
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
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import CircuitAnalysisTab from '../../components/platform/CircuitAnalysisTab.jsx';
import { REFERENCE_NOTES_BY_TOPIC } from '../../data/referenceNotesData.js';

const INPUT_OPTIONS = [
  { id: 'rect', label: 'Rect Pulse' },
  { id: 'step', label: 'Unit Step' },
  { id: 'sine', label: 'Sine Wave' },
  { id: 'impulse', label: 'Impulse δ(t)' },
  { id: 'custom', label: 'Custom Expr' },
];

const SYSTEM_OPTIONS = [
  { id: 'moving_average', label: 'Moving Avg' },
  { id: 'exponential', label: 'Exp Decay' },
  { id: 'gain', label: 'Gain (K·x)' },
  { id: 'delay', label: 'Time Delay' },
];

const CONV_PRESETS = [
  {
    id: 'rect_ma',
    label: 'Rect * Moving Avg (Trapezoid)',
    params: { inputType: 'rect', pulseWidth: 3.0, systemType: 'moving_average', windowSize: 4.0, evalTime: 2.5 },
  },
  {
    id: 'rect_rc',
    label: 'Rect * RC Decay (Charging)',
    params: { inputType: 'rect', pulseWidth: 3.0, systemType: 'exponential', decayRate: 0.65, evalTime: 3.0 },
  },
  {
    id: 'sine_delay',
    label: 'Sine * Time Delay (Echo)',
    params: { inputType: 'sine', systemType: 'delay', delay: 2.5, evalTime: 5.0 },
  },
  {
    id: 'impulse_exp',
    label: 'Impulse δ(t) * Exp (Sifting)',
    params: { inputType: 'impulse', systemType: 'exponential', decayRate: 0.5, evalTime: 1.5 },
  },
];

const MAIN_SECTIONS = [
  { id: 'simulation_lab', label: 'Simulation Lab', Icon: Activity },
  { id: 'learning_center', label: 'Learning Center', Icon: BookOpen },
];

const SIM_LAB_ITEMS = [
  { id: 'simulator', label: 'Simulator', Icon: Activity },
  { id: 'system_tests', label: 'LTI Tests', Icon: Scale },
  { id: 'circuit', label: 'Circuit', Icon: Zap },
];

const LEARNING_CENTER_ITEMS = [
  { id: 'step_explorer', label: 'Step Explorer', Icon: ListOrdered },
  { id: 'time_frequency', label: 'Time & Freq', Icon: AudioWaveform },
  { id: 'notes', label: 'Reference Notes', Icon: BookOpen },
  { id: 'applications', label: 'Applications', Icon: Layers },
];

/**
 * Section 1.4 — Continuous-Time Convolution Simulator
 */
export default function Simulation({
  inputSignal: externalInputSignal = null,
  impulseResponse: externalImpulseResponse = null,
  dt: externalDt = null,
  isExpanded = false,
  onToggleExpand,
}) {
  const [mainSection, setMainSection] = useState('simulation_lab');
  const [simLabTab, setSimLabTab] = useState('simulator');
  const [learningTab, setLearningTab] = useState('step_explorer');
  const [selectedPresetId, setSelectedPresetId] = useState('rect_ma');
  const [showMoreParams, setShowMoreParams] = useState(false);

  const [inputType, setInputType] = useState('rect');
  const [customExpr, setCustomExpr] = useState(DEFAULT_CUSTOM_EXPR);
  const [amplitude, setAmplitude] = useState(1.5);
  const [shift, setShift] = useState(0.0);
  const [pulseWidth, setPulseWidth] = useState(3.0);
  const [frequency, setFrequency] = useState(0.25);

  const [systemType, setSystemType] = useState('moving_average');
  const [gain, setGain] = useState(1.0);
  const [windowSize, setWindowSize] = useState(4.0);
  const [decayRate, setDecayRate] = useState(0.6);
  const [delay, setDelay] = useState(3.0);

  const [evalTime, setEvalTime] = useState(2.5);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);

  const rafRef = useRef(null);
  const lastTsRef = useRef(null);

  const hasExternalSignals =
    Array.isArray(externalInputSignal) &&
    externalInputSignal.length > 1 &&
    Array.isArray(externalImpulseResponse) &&
    externalImpulseResponse.length > 1;

  useEffect(() => {
    if (!isPlaying) {
      lastTsRef.current = null;
      return undefined;
    }

    const tick = (ts) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dtSec = Math.min(0.1, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;
      setEvalTime((prev) => {
        const next = prev + dtSec * 2.2 * speed;
        return next > T_MAX ? T_MIN : next;
      });
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [isPlaying, speed]);

  const handleTogglePlay = () => {
    if (!isPlaying && evalTime >= T_MAX) {
      setEvalTime(T_MIN);
    }
    setIsPlaying((prev) => !prev);
  };

  const applyPresetPayload = useCallback((p) => {
    if (!p) return;
    if (p.inputType) setInputType(p.inputType);
    if (typeof p.pulseWidth === 'number') setPulseWidth(p.pulseWidth);
    if (p.systemType) setSystemType(p.systemType);
    if (typeof p.windowSize === 'number') setWindowSize(p.windowSize);
    if (typeof p.decayRate === 'number') setDecayRate(p.decayRate);
    if (typeof p.delay === 'number') setDelay(p.delay);
    if (typeof p.evalTime === 'number') setEvalTime(p.evalTime);
  }, []);

  const handleSelectPreset = useCallback(
    (id) => {
      const found = CONV_PRESETS.find((p) => p.id === id);
      if (!found) return;
      setSelectedPresetId(id);
      applyPresetPayload(found.params);
    },
    [applyPresetPayload]
  );

  const handleLoadFromApplication = useCallback(
    (preset) => {
      setSelectedPresetId('');
      applyPresetPayload(preset);
      setMainSection('simulation_lab');
      setSimLabTab('simulator');
    },
    [applyPresetPayload]
  );

  const handleReset = useCallback(() => {
    setIsPlaying(true);
    setSpeed(1);
    setInputType('rect');
    setCustomExpr(DEFAULT_CUSTOM_EXPR);
    setAmplitude(1.5);
    setShift(0.0);
    setPulseWidth(3.0);
    setFrequency(0.25);
    setSystemType('moving_average');
    setGain(1.0);
    setWindowSize(4.0);
    setDecayRate(0.6);
    setDelay(3.0);
    setEvalTime(2.5);
    setSelectedPresetId('rect_ma');
  }, []);

  const compiledCustom = useMemo(
    () => compileConvolutionExpression(customExpr),
    [customExpr]
  );

  const inputParams = useMemo(
    () => ({ amplitude, shift, pulseWidth, frequency, customExpr, compiledCustom }),
    [amplitude, shift, pulseWidth, frequency, customExpr, compiledCustom]
  );

  const systemParams = useMemo(
    () => ({ gain, windowSize, decayRate, delay }),
    [gain, windowSize, decayRate, delay]
  );

  const xResult = useMemo(() => {
    if (hasExternalSignals) {
      const normalized = externalInputSignal.map((pt) => ({
        t: typeof pt.t === 'number' ? pt.t : pt.n,
        n: typeof pt.n === 'number' ? pt.n : pt.t,
        val: pt.val,
      }));
      return { points: normalized, isImpulse: false, impulses: [] };
    }
    return generateContinuousInput(inputType, inputParams, T_MIN, T_MAX, DT);
  }, [hasExternalSignals, externalInputSignal, inputType, inputParams]);

  const hResult = useMemo(() => {
    if (hasExternalSignals) {
      const normalized = externalImpulseResponse.map((pt) => ({
        t: typeof pt.t === 'number' ? pt.t : pt.n,
        n: typeof pt.n === 'number' ? pt.n : pt.t,
        val: pt.val,
      }));
      return { points: normalized, isImpulse: false, impulses: [] };
    }
    return generateContinuousImpulseResponse(systemType, systemParams, T_MIN, T_MAX, DT);
  }, [hasExternalSignals, externalImpulseResponse, systemType, systemParams]);

  const yResult = useMemo(() => {
    if (hasExternalSignals) {
      const convPts = computeContinuousConvolution(
        externalInputSignal,
        externalImpulseResponse,
        externalDt
      );
      return { points: convPts, isImpulse: false, impulses: [] };
    }
    return computeParametricConvolution(
      inputType,
      inputParams,
      systemType,
      systemParams,
      T_MIN,
      T_MAX,
      DT
    );
  }, [
    hasExternalSignals,
    externalInputSignal,
    externalImpulseResponse,
    externalDt,
    inputType,
    inputParams,
    systemType,
    systemParams,
  ]);

  const integrandSnapshot = useMemo(
    () =>
      computeIntegrandSnapshot(
        inputType,
        inputParams,
        systemType,
        systemParams,
        evalTime,
        T_MIN,
        T_MAX,
        DT
      ),
    [inputType, inputParams, systemType, systemParams, evalTime]
  );

  const stepByStep = useMemo(
    () =>
      computeStepByStepExplanation(
        inputType,
        inputParams,
        systemType,
        systemParams,
        evalTime
      ),
    [inputType, inputParams, systemType, systemParams, evalTime]
  );

  const interpretation = useMemo(
    () =>
      getOutputSignalInterpretation(
        inputType,
        inputParams,
        systemType,
        systemParams
      ),
    [inputType, inputParams, systemType, systemParams]
  );

  if (hasExternalSignals) {
    return (
      <div className="w-full flex flex-col gap-4">
        <SimGraphsPair>
          <TimeSignalPlot
            title="Input Signal x(t)"
            points={xResult.points}
            color={CHART_COLORS.primary}
            xLabel="Time t (s)"
            yLabel="Amplitude (V)"
            compact
          />
          <TimeSignalPlot
            title="Impulse Response h(t)"
            points={hResult.points}
            color={CHART_COLORS.secondary}
            xLabel="Time t (s)"
            yLabel="Amplitude"
            compact
          />
        </SimGraphsPair>
        <TimeSignalPlot
          title="Convolution Output y(t)"
          points={yResult.points}
          color={CHART_COLORS.tertiary}
          xLabel="Time t (s)"
          yLabel="Output"
          compact
        />
      </div>
    );
  }

  const secondarySystemSlider =
    systemType === 'moving_average'
      ? {
          id: 'conv-window-bar',
          label: 'Window',
          symbol: 'W_h',
          min: 1.0,
          max: 8.0,
          step: 0.5,
          value: windowSize,
          onChange: setWindowSize,
          displayValue: `${windowSize.toFixed(1)} s`,
        }
      : systemType === 'exponential'
      ? {
          id: 'conv-decay-bar',
          label: 'Decay',
          symbol: 'α',
          min: 0.25,
          max: 2.0,
          step: 0.05,
          value: decayRate,
          onChange: setDecayRate,
          displayValue: decayRate.toFixed(2),
        }
      : systemType === 'delay'
      ? {
          id: 'conv-delay-bar',
          label: 'Delay',
          symbol: 'D',
          min: -2.0,
          max: 6.0,
          step: 0.5,
          value: delay,
          onChange: setDelay,
          displayValue: `${delay.toFixed(1)} s`,
        }
      : {
          id: 'conv-gain-bar',
          label: 'Gain',
          symbol: 'K',
          min: -2.0,
          max: 2.5,
          step: 0.25,
          value: gain,
          onChange: setGain,
          displayValue: `${gain.toFixed(2)}×`,
        };

  const mainSimulationView = (
    <div className="space-y-4">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <TimeSignalPlot
              title="Input Signal x(t)"
              points={xResult.points}
              impulses={xResult.impulses}
              color={CHART_COLORS.primary}
              xLabel="Time t (s)"
              yLabel="Amplitude (V)"
              unit="V"
              playheadTime={evalTime}
              minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              compact
            />
            <TimeSignalPlot
              title="Impulse Response h(t)"
              points={hResult.points}
              impulses={hResult.impulses}
              color={CHART_COLORS.secondary}
              xLabel="Time t (s)"
              yLabel="Amplitude"
              playheadTime={evalTime}
              minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              compact
            />
          </SimGraphsPair>

          <SimGraphsPair>
            <IntegrandOverlapPlot
              tauData={integrandSnapshot.tauData}
              xImpulses={integrandSnapshot.xImpulses}
              hFlippedImpulses={integrandSnapshot.hFlippedImpulses}
              evalTime={evalTime}
              onSelectTime={(tVal) => {
                setIsPlaying(false);
                setEvalTime(tVal);
              }}
              minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              compact
            />
            <TimeSignalPlot
              title="Convolution Output y(t)"
              points={yResult.points}
              impulses={yResult.impulses}
              color={CHART_COLORS.tertiary}
              xLabel="Time t (s)"
              yLabel="Output"
              highlightTime={evalTime}
              highlightValue={integrandSnapshot.instantY}
              currentIndicator={`y(${evalTime.toFixed(1)}) = ${stepByStep.finalValue.toFixed(2)}`}
              minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              compact
            />
          </SimGraphsPair>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Convolution Parameters">
          <AsideSection title="Parameters">
            <ParamSlider
              id="conv-eval-time"
              label="Time"
              symbol="t"
              min={T_MIN}
              max={T_MAX}
              step={0.1}
              value={evalTime}
              onChange={(v) => {
                setIsPlaying(false);
                setEvalTime(v);
              }}
              displayValue={`${evalTime.toFixed(1)} s`}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              playLabel="Sweep t"
              pauseLabel="Pause"
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <AsideSection divider>
            <div className="font-sans text-[12.5px] font-semibold text-[#334155]">
              Input Signal x(t)
            </div>
            <ParamChoiceGrid
              options={INPUT_OPTIONS}
              value={inputType}
              onChange={(v) => {
                setSelectedPresetId('');
                setInputType(v);
              }}
              cols={2}
              ariaLabel="Select input signal"
            />

            {inputType === 'custom' && (
              <div className="space-y-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5">
                <label className="block space-y-1">
                  <span className="font-sans text-[12px] font-medium text-[#475569] block">
                    Expression x(t)
                  </span>
                  <input
                    type="text"
                    value={customExpr}
                    onChange={(e) => setCustomExpr(e.target.value)}
                    placeholder="e.g. exp(-0.6*t)*u(t)"
                    spellCheck={false}
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-[12.5px] text-[#0F172A] placeholder-[#64748B] focus:outline-none ${
                      compiledCustom.ok
                        ? 'bg-[#FFFFFF] border-[#E2E8F0] focus:border-[#7C3AED]'
                        : 'border-[#DC2626] bg-[#FEE2E2]'
                    }`}
                  />
                </label>

                {!compiledCustom.ok && (
                  <div className="flex items-start gap-1.5 font-sans text-[11.5px] text-[#991B1B] bg-[#FEE2E2] border border-[#FCA5A5] rounded-lg px-2 py-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{compiledCustom.error}</span>
                  </div>
                )}

                <select
                  value={CUSTOM_SIGNAL_EXAMPLES.find((ex) => ex.expr === customExpr)?.id || ''}
                  onChange={(e) => {
                    const found = CUSTOM_SIGNAL_EXAMPLES.find((ex) => ex.id === e.target.value);
                    if (found) setCustomExpr(found.expr);
                  }}
                  aria-label="Choose custom expression example"
                  className="w-full px-2 py-1 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[12px] text-[#0F172A] cursor-pointer"
                >
                  <option value="">Choose an example...</option>
                  {CUSTOM_SIGNAL_EXAMPLES.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="font-sans text-[12.5px] font-semibold text-[#334155] pt-1">
              Kernel h(t)
            </div>
            <ParamChoiceGrid
              options={SYSTEM_OPTIONS}
              value={systemType}
              onChange={(v) => {
                setSelectedPresetId('');
                setSystemType(v);
              }}
              cols={2}
              ariaLabel="Select system kernel"
            />
          </AsideSection>

          <AsideSection divider>
            <ParamSlider
              id={secondarySystemSlider.id}
              label={secondarySystemSlider.label}
              symbol={secondarySystemSlider.symbol}
              min={secondarySystemSlider.min}
              max={secondarySystemSlider.max}
              step={secondarySystemSlider.step}
              value={secondarySystemSlider.value}
              onChange={secondarySystemSlider.onChange}
              displayValue={secondarySystemSlider.displayValue}
            />

            <ParamSlider
              id="conv-amp"
              label="Amplitude"
              symbol="A"
              min={0.5}
              max={3.0}
              step={0.1}
              value={amplitude}
              onChange={setAmplitude}
              displayValue={`${amplitude.toFixed(1)} V`}
            />
          </AsideSection>

          <MoreParamsSection
            isOpen={showMoreParams}
            onToggle={() => setShowMoreParams((p) => !p)}
          >
            <div className="space-y-2">
              <span className="font-sans text-[12px] font-semibold text-[#475569] block">
                Presets
              </span>
              <ParamChoiceGrid
                options={CONV_PRESETS}
                value={selectedPresetId}
                onChange={handleSelectPreset}
                cols={1}
                ariaLabel="Convolution presets"
              />
            </div>

            <ParamSlider
              id="conv-shift"
              label="Input Shift"
              symbol="t₀"
              min={-2.0}
              max={5.0}
              step={0.5}
              value={shift}
              onChange={setShift}
              displayValue={`${shift.toFixed(1)} s`}
            />

            {inputType === 'rect' && (
              <ParamSlider
                id="conv-pw"
                label="Pulse Width"
                symbol="W"
                min={1.0}
                max={6.0}
                step={0.5}
                value={pulseWidth}
                onChange={setPulseWidth}
                displayValue={`${pulseWidth.toFixed(1)} s`}
              />
            )}

            {(inputType === 'sine' || inputType === 'custom') && (
              <ParamSlider
                id="conv-freq"
                label="Frequency"
                symbol="f"
                min={0.1}
                max={0.6}
                step={0.05}
                value={frequency}
                onChange={setFrequency}
                displayValue={`${frequency.toFixed(2)} Hz`}
              />
            )}

            <ParamSlider
              id="conv-gain"
              label="System Gain"
              symbol="K"
              min={-2.0}
              max={2.5}
              step={0.25}
              value={gain}
              onChange={setGain}
              displayValue={`${gain.toFixed(2)}×`}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <MetricTile
                label="y(t)"
                value={stepByStep.finalValue.toFixed(3)}
                valueColor={CHART_COLORS.tertiary}
              />
              <MetricTile label="Overlap" value={stepByStep.overlapSpanText} />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={`At t = ${evalTime.toFixed(1)} s (${stepByStep.statusText}), folding h(τ) to h(${evalTime.toFixed(1)}−τ) and integrating the overlap product g(τ) gives y(${evalTime.toFixed(1)}) = ${stepByStep.finalValue.toFixed(3)}. Drag horizontally inside g(τ) to scrub t directly.`}
        formulaTex="y(t) = (x * h)(t) = \int_{-\infty}^{\infty} x(\tau)\,h(t - \tau)\,d\tau"
        cards={[
          {
            title: 'Input & Kernel',
            dotColor: CHART_COLORS.primary,
            text: `x(τ) stays fixed on the τ axis while h(τ) (${interpretation.systemRole}) is reflected and shifted by t.`,
          },
          {
            title: 'Overlap Product g(τ)',
            dotColor: CHART_COLORS.secondary,
            text: `Active overlap interval ${stepByStep.overlapSpanText}; the shaded green-teal area equals the instantaneous output.`,
          },
          {
            title: 'Accumulated Output y(t)',
            dotColor: CHART_COLORS.tertiary,
            text: interpretation.waveformExplanation,
          },
        ]}
      />
    </div>
  );

  const notesSections = useMemo(() => {
    const baseSections = REFERENCE_NOTES_BY_TOPIC['1.4']?.sections || [];
    return [
      {
        id: 'conv-overview',
        title: 'Continuous-Time Convolution Overview',
        summary: `Fold, shift, multiply, and integrate x(τ) with kernel h(t − τ) at t = ${evalTime.toFixed(1)} s (${interpretation.systemRole}).`,
        customContent: (
          <p className="font-sans text-[14px] text-[#475569] leading-[1.5]">
            Drag inside the Overlap Product g(τ) plot or scrub the Time t slider to watch how folding h(τ) into h(−τ), shifting by t, and integrating the product builds the output y(t).
          </p>
        ),
      },
      ...baseSections,
      {
        id: 'ct-conv-evaluation',
        title: 'Formulas & Step-by-Step Evaluation',
        summary: `Live calculation formula, closed-form output, and flip-shift breakdown at t = ${evalTime.toFixed(1)} s.`,
        customContent: (
          <LiveEvaluationNotesSection
            evalTime={evalTime}
            stepByStep={stepByStep}
            interpretation={interpretation}
          />
        ),
      },
    ];
  }, [evalTime, stepByStep, interpretation]);

  const secondaryItems =
    mainSection === 'simulation_lab' ? SIM_LAB_ITEMS : LEARNING_CENTER_ITEMS;
  const activeSecondaryId =
    mainSection === 'simulation_lab' ? simLabTab : learningTab;

  const handleSelectSecondary = (id) => {
    if (mainSection === 'simulation_lab') {
      setSimLabTab(id);
    } else {
      setLearningTab(id);
    }
  };

  const isSimulatorActive =
    mainSection === 'simulation_lab' && simLabTab === 'simulator';
  const isSystemTestsActive =
    mainSection === 'simulation_lab' && simLabTab === 'system_tests';
  const isCircuitActive =
    mainSection === 'simulation_lab' && simLabTab === 'circuit';
  const isStepExplorerActive =
    mainSection === 'learning_center' && learningTab === 'step_explorer';
  const isTimeFreqActive =
    mainSection === 'learning_center' && learningTab === 'time_frequency';
  const isNotesActive =
    mainSection === 'learning_center' && learningTab === 'notes';
  const isApplicationsActive =
    mainSection === 'learning_center' && learningTab === 'applications';

  const topicInlineMeta = useMemo(() => {
    if (mainSection === 'simulation_lab') {
      if (simLabTab === 'system_tests') return 'Verify Linearity & Time Invariance';
      if (simLabTab === 'circuit') return 'Analog RC / LTI Circuit Equivalence';
      return `t = ${evalTime.toFixed(1)} s · y(t) = ${stepByStep.finalValue.toFixed(2)} · ${interpretation.systemRole}`;
    }
    if (learningTab === 'step_explorer') {
      return `Step Explorer · t = ${evalTime.toFixed(1)} s · y(t) = ${stepByStep.finalValue.toFixed(2)}`;
    }
    if (learningTab === 'time_frequency') return 'x(t) * h(t) ⟺ X(f) · H(f)';
    if (learningTab === 'notes') return 'Definitions & Live Evaluation Notes';
    return 'Engineering Applications';
  }, [mainSection, simLabTab, learningTab, evalTime, stepByStep.finalValue, interpretation.systemRole]);

  return (
    <ConvolutionShell
      title="Continuous-Time Convolution Simulator"
      topicInlineMeta={topicInlineMeta}
      mainSections={MAIN_SECTIONS}
      activeMainSection={mainSection}
      onSelectMainSection={setMainSection}
      secondaryItems={secondaryItems}
      activeSecondaryId={activeSecondaryId}
      onSelectSecondary={handleSelectSecondary}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      canToggleParameters={isSimulatorActive || isSystemTestsActive || isStepExplorerActive}
      onReset={handleReset}
    >
      <div className={isSimulatorActive ? 'block' : 'hidden'}>
        {mainSimulationView}
      </div>

      <div className={isSystemTestsActive ? 'block' : 'hidden'}>
        <SystemPropertiesTestsSection
          inputType={inputType}
          inputParams={inputParams}
          systemType={systemType}
          systemParams={systemParams}
          xResult={xResult}
          yResult={yResult}
        />
      </div>

      <div className={isCircuitActive ? 'flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5' : 'hidden'}>
        <CircuitAnalysisTab topicId="1.4" />
      </div>

      {isStepExplorerActive && (
        <ConvolutionStepExplorer
          systemType={systemType}
          systemParams={systemParams}
          evalTime={evalTime}
          onChangeEvalTime={(tVal) => {
            setIsPlaying(false);
            setEvalTime(tVal);
          }}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          integrandSnapshot={integrandSnapshot}
          yResult={yResult}
          stepByStep={stepByStep}
        />
      )}

      {isTimeFreqActive && (
        <div className="flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5">
          <TimeFrequencySection
            inputType={inputType}
            inputParams={inputParams}
            systemType={systemType}
            systemParams={systemParams}
            xResult={xResult}
            hResult={hResult}
            yResult={yResult}
          />
        </div>
      )}

      {isNotesActive && (
        <div className="flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5">
          <ReferenceNotesView topicId="1.4" sections={notesSections} />
        </div>
      )}

      {isApplicationsActive && (
        <div className="flex-1 min-h-0 sim-scroll-pane max-h-[calc(100vh-152px)] overflow-y-auto pr-1.5">
          <ConvolutionApplicationsView onLoadPreset={handleLoadFromApplication} />
        </div>
      )}
    </ConvolutionShell>
  );
}
