import React, { useState, useMemo, useCallback } from 'react';
import katex from 'katex';
import { Play, Pause, RotateCcw, Activity, Scale, HelpCircle } from 'lucide-react';
import {
  generateInputSignal,
  generateImpulseResponse,
  computeOutputSignal,
  analyzeSystemProperties,
} from './signalMath.js';
import SignalPlot from './SignalPlot.jsx';
import SignalMorphPanel from './SignalMorphPanel.jsx';
import PropertyExperimentsView from './PropertyExperimentsView.jsx';
import MysteryChallengeView from './MysteryChallengeView.jsx';
import ConvolutionInspector from './ConvolutionInspector.jsx';
import PropertiesCard from './PropertiesCard.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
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
  ToggleChipButton,
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import { PlayheadProvider } from '../../components/platform/PlayheadContext.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ApplicationsView from '../../components/platform/ApplicationsView.jsx';
import { APPLICATIONS_BY_TOPIC } from '../../data/applicationsData.js';

const SIM_SUB_TABS = [
  { id: 'simulator', label: 'Simulator & Morphing', shortLabel: 'Simulator', Icon: Activity },
  { id: 'properties', label: 'Visual Property Tests', shortLabel: 'Properties', Icon: Scale },
  { id: 'mystery', label: 'Mystery Challenge', shortLabel: 'Mystery', Icon: HelpCircle },
];

const DOMAIN_OPTIONS = [
  { id: 'discrete', label: 'Discrete [n]' },
  { id: 'continuous', label: 'Continuous (t)' },
];

const SYSTEM_OPTIONS = [
  { id: 'gain', label: 'Gain (K·x)' },
  { id: 'delay', label: 'Delay (t−D)' },
  { id: 'moving_average', label: 'Moving Avg' },
];

const INPUT_OPTIONS = [
  { id: 'impulse', label: 'Impulse δ' },
  { id: 'step', label: 'Step u' },
  { id: 'sine', label: 'Sine' },
  { id: 'cosine', label: 'Cosine' },
  { id: 'rect', label: 'Rect Pulse' },
  { id: 'exp', label: 'Exponential' },
];

const SYSTEM_PRESETS = [
  {
    id: 'ma_rect',
    label: 'Moving Avg + Rect Pulse',
    params: { signalMode: 'discrete', systemType: 'moving_average', inputType: 'rect', windowSize: 4, pulseWidth: 5 },
  },
  {
    id: 'gain_cosine',
    label: 'Gain Amp + Cosine',
    params: { signalMode: 'discrete', systemType: 'gain', inputType: 'cosine', gain: 1.5, frequency: 0.08 },
  },
  {
    id: 'delay_impulse',
    label: 'Delay Buffer + Impulse',
    params: { signalMode: 'discrete', systemType: 'delay', inputType: 'impulse', delay: 3 },
  },
  {
    id: 'continuous_exp',
    label: 'Continuous Smoothing + Exp',
    params: { signalMode: 'continuous', systemType: 'moving_average', inputType: 'exp', alpha: 0.25, windowSize: 4 },
  },
];

/**
 * Section 1.3 — System Analysis & Properties
 */
export default function Simulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeSubTab, setActiveSubTab] = useState('simulator');
  const [selectedPresetId, setSelectedPresetId] = useState('ma_rect');
  const [showMoreParams, setShowMoreParams] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);

  const [signalMode, setSignalMode] = useState('discrete');
  const isContinuous = signalMode === 'continuous';

  const [inputType, setInputType] = useState('rect');
  const [amplitude, setAmplitude] = useState(1.0);
  const [shift, setShift] = useState(0);
  const [frequency, setFrequency] = useState(0.08);
  const [phase, setPhase] = useState(0);
  const [pulseWidth, setPulseWidth] = useState(5);
  const [alpha, setAlpha] = useState(0.25);

  const [systemType, setSystemType] = useState('moving_average');
  const [gain, setGain] = useState(1.5);
  const [delay, setDelay] = useState(3);
  const [windowSize, setWindowSize] = useState(4);

  const [selectedSample, setSelectedSample] = useState(4);
  const [morphAlpha, setMorphAlpha] = useState(1.0);
  const [isMorphPlaying, setIsMorphPlaying] = useState(false);
  const [showGhostInput, setShowGhostInput] = useState(true);
  const xRange = [-5, 35];

  React.useEffect(() => {
    if (!isMorphPlaying) return undefined;
    const interval = window.setInterval(() => {
      setMorphAlpha((prev) => {
        const next = prev + 0.025;
        if (next >= 1) {
          setIsMorphPlaying(false);
          return 1.0;
        }
        return Number(next.toFixed(3));
      });
    }, 30);
    return () => window.clearInterval(interval);
  }, [isMorphPlaying]);

  const handlePlayMorph = useCallback(() => {
    if (isMorphPlaying) {
      setIsMorphPlaying(false);
      return;
    }
    if (morphAlpha >= 0.99) {
      setMorphAlpha(0);
    }
    setIsMorphPlaying(true);
  }, [isMorphPlaying, morphAlpha]);

  const inputSignal = useMemo(
    () =>
      generateInputSignal(
        inputType,
        { amplitude, shift, frequency, phase, pulseWidth, alpha },
        isContinuous
      ),
    [inputType, amplitude, shift, frequency, phase, pulseWidth, alpha, isContinuous]
  );

  const impulseResponse = useMemo(
    () => generateImpulseResponse(systemType, { gain, delay, windowSize }, isContinuous),
    [systemType, gain, delay, windowSize, isContinuous]
  );

  const systemParams = useMemo(() => ({ gain, delay, windowSize }), [gain, delay, windowSize]);

  const outputSignal = useMemo(
    () => computeOutputSignal(inputSignal, impulseResponse, systemType, systemParams, isContinuous),
    [inputSignal, impulseResponse, systemType, systemParams, isContinuous]
  );

  const analysis = useMemo(
    () => analyzeSystemProperties(systemType, systemParams, isContinuous),
    [systemType, systemParams, isContinuous]
  );

  const applyPresetPayload = useCallback((p) => {
    if (!p) return;
    if (p.signalMode) setSignalMode(p.signalMode);
    if (p.systemType) setSystemType(p.systemType);
    if (p.inputType) setInputType(p.inputType);
    if (typeof p.gain === 'number') setGain(p.gain);
    if (typeof p.delay === 'number') setDelay(p.delay);
    if (typeof p.windowSize === 'number') setWindowSize(p.windowSize);
    if (typeof p.pulseWidth === 'number') setPulseWidth(p.pulseWidth);
    if (typeof p.frequency === 'number') setFrequency(p.frequency);
    if (typeof p.alpha === 'number') setAlpha(p.alpha);
  }, []);

  const handleSelectPreset = useCallback(
    (id) => {
      const found = SYSTEM_PRESETS.find((p) => p.id === id);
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
      setActiveSubTab('simulator');
      setActiveTab('simulation');
    },
    [applyPresetPayload]
  );

  const handleResetDefaults = useCallback(() => {
    setIsPlaying(true);
    setSpeed(1);
    setSignalMode('discrete');
    setInputType('rect');
    setAmplitude(1.0);
    setShift(0);
    setFrequency(0.08);
    setPhase(0);
    setPulseWidth(5);
    setAlpha(0.25);
    setSystemType('moving_average');
    setGain(1.5);
    setDelay(3);
    setWindowSize(4);
    setSelectedSample(4);
    setMorphAlpha(1.0);
    setIsMorphPlaying(false);
    setShowGhostInput(true);
    setSelectedPresetId('ma_rect');
  }, []);

  const varSymbol = isContinuous ? 't' : 'n';

  const formulaHtml = useMemo(() => {
    const tex = isContinuous
      ? 'y(t) = (x * h)(t) = \\int_{-\\infty}^{\\infty} x(\\tau)\\,h(t - \\tau)\\,d\\tau'
      : 'y[n] = (x * h)[n] = \\sum_{k=-\\infty}^{\\infty} x[k]\\,h[n - k]';
    return katex.renderToString(tex, { throwOnError: false, displayMode: false });
  }, [isContinuous]);

  const selectedOutputPt = outputSignal.find(
    (d) => Math.abs(d.n - selectedSample) < (isContinuous ? 0.1 : 0.5)
  );

  const primarySystemSlider = useMemo(() => {
    if (systemType === 'gain') {
      return {
        id: 's3-gain',
        label: 'Gain',
        symbol: 'K',
        min: -2.0,
        max: 2.5,
        step: 0.25,
        value: gain,
        onChange: setGain,
        displayValue: `${gain.toFixed(2)}×`,
      };
    }
    if (systemType === 'delay') {
      return {
        id: 's3-delay',
        label: 'Delay',
        symbol: 'D',
        min: -4,
        max: 8,
        step: 1,
        value: delay,
        onChange: (val) => setDelay(Math.round(val)),
        displayValue: delay > 0 ? `+${delay}` : `${delay}`,
      };
    }
    return {
      id: 's3-window',
      label: 'Window',
      symbol: 'M',
      min: 2,
      max: 10,
      step: 1,
      value: windowSize,
      onChange: (val) => setWindowSize(Math.round(val)),
      displayValue: `${windowSize}`,
    };
  }, [systemType, gain, delay, windowSize]);

  const explanationCards = useMemo(() => {
    const sysDetail =
      systemType === 'gain'
        ? `Each sample is scaled instantaneously by K = ${gain.toFixed(2)}, leaving timing completely unchanged.`
        : systemType === 'delay'
        ? `Every feature shifts by D = ${delay > 0 ? `+${delay}` : delay} ${isContinuous ? 's' : 'samples'} (${delay >= 0 ? 'causal delay' : 'non-causal advance'}).`
        : `Each output averages the last M = ${windowSize} samples, smoothing sharp edges into gentle ramps.`;

    return [
      {
        title: `Input Signal x${isContinuous ? '(t)' : '[n]'}`,
        dotColor: CHART_COLORS.primary,
        text: `Excitation waveform with amplitude A = ${amplitude.toFixed(1)} and time shift ${varSymbol}₀ = ${shift}. Click any sample on a plot to inspect its contribution.`,
      },
      {
        title: `Impulse Response h${isContinuous ? '(t)' : '[n]'}`,
        dotColor: CHART_COLORS.secondary,
        text: `How ${analysis.systemName} reacts to a unit impulse δ. This kernel completely characterizes any LTI system.`,
      },
      {
        title: `Output y${isContinuous ? '(t)' : '[n]'} & Morph`,
        dotColor: CHART_COLORS.tertiary,
        text: sysDetail,
      },
    ];
  }, [systemType, gain, delay, windowSize, isContinuous, amplitude, varSymbol, shift, analysis.systemName]);

  const simulatorMainView = (
    <PlayheadProvider isPlaying={isPlaying} speed={speed}>
      <div className="space-y-4">
        <SimMainRow>
          <SimGraphsColumn>
            <SimGraphsPair>
              <SignalPlot
                title={`Input Signal x${isContinuous ? '(t)' : '[n]'}`}
                data={inputSignal}
                color={CHART_COLORS.primary}
                yLabel={`x${isContinuous ? '(t)' : '[n]'}`}
                mode={signalMode}
                selectedSample={selectedSample}
                onSelectSample={setSelectedSample}
                xRange={xRange}
                minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              />
              <SignalPlot
                title={`Impulse Response h${isContinuous ? '(t)' : '[n]'}`}
                data={impulseResponse}
                color={CHART_COLORS.secondary}
                yLabel={`h${isContinuous ? '(t)' : '[n]'}`}
                mode={signalMode}
                selectedSample={selectedSample}
                onSelectSample={setSelectedSample}
                xRange={xRange}
                minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              />
            </SimGraphsPair>

            <SimGraphsPair>
              <SignalPlot
                title={`Output Signal y${isContinuous ? '(t)' : '[n]'}`}
                data={outputSignal}
                color={CHART_COLORS.tertiary}
                yLabel={`y${isContinuous ? '(t)' : '[n]'}`}
                mode={signalMode}
                selectedSample={selectedSample}
                onSelectSample={setSelectedSample}
                xRange={xRange}
                minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              />
              <SignalMorphPanel
                xSignal={inputSignal}
                ySignal={outputSignal}
                systemType={systemType}
                systemParams={systemParams}
                isContinuous={isContinuous}
                selectedSample={selectedSample}
                xRange={xRange}
                morphAlpha={morphAlpha}
                showGhostInput={showGhostInput}
                minHeightClass="h-[280px] sm:h-[305px] lg:h-[330px]"
              />
            </SimGraphsPair>
          </SimGraphsColumn>

          <SimAsidePanel ariaLabel="LTI System Parameters">
            <AsideSection title="Parameters">
              <ParamChoiceGrid
                options={DOMAIN_OPTIONS}
                value={signalMode}
                onChange={(val) => {
                  setSelectedPresetId('');
                  setSignalMode(val);
                }}
                cols={2}
                ariaLabel="Signal domain"
              />
            </AsideSection>

            <AsideSection divider>
              <div className="font-sans text-[12.5px] font-semibold text-[#334155]">System</div>
              <ParamChoiceGrid
                options={SYSTEM_OPTIONS}
                value={systemType}
                onChange={(val) => {
                  setSelectedPresetId('');
                  setSystemType(val);
                }}
                cols={1}
                ariaLabel="System architecture"
              />

              <div className="font-sans text-[12.5px] font-semibold text-[#334155] pt-1">
                Input x{isContinuous ? '(t)' : '[n]'}
              </div>
              <ParamChoiceGrid
                options={INPUT_OPTIONS}
                value={inputType}
                onChange={(val) => {
                  setSelectedPresetId('');
                  setInputType(val);
                }}
                cols={2}
                ariaLabel="Input signal"
              />
            </AsideSection>

            <AsideSection divider>
              <ParamSlider
                id={primarySystemSlider.id}
                label={primarySystemSlider.label}
                symbol={primarySystemSlider.symbol}
                min={primarySystemSlider.min}
                max={primarySystemSlider.max}
                step={primarySystemSlider.step}
                value={primarySystemSlider.value}
                onChange={primarySystemSlider.onChange}
                displayValue={primarySystemSlider.displayValue}
              />

              <ParamSlider
                id="s3-amplitude"
                label="Amplitude"
                symbol="A"
                min={0.2}
                max={3.0}
                step={0.1}
                value={amplitude}
                onChange={setAmplitude}
                displayValue={amplitude.toFixed(1)}
              />
            </AsideSection>

            <AsideSection divider>
              <PlaybackControlRow
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                speed={speed}
                onSpeedChange={setSpeed}
              />

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[12.5px] font-semibold text-[#334155]">
                    Morph Transition
                  </span>
                  <span className="font-mono text-[12px] font-bold text-[#6D28D9] tabular-nums">
                    {Math.round(morphAlpha * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={morphAlpha}
                  onChange={(e) => {
                    setIsMorphPlaying(false);
                    setMorphAlpha(parseFloat(e.target.value));
                  }}
                  aria-label="Signal morph progress"
                  className="w-full cursor-pointer"
                />
                <div className="grid grid-cols-[1fr_auto_auto] gap-1.5">
                  <ToggleChipButton active={isMorphPlaying} onClick={handlePlayMorph}>
                    {isMorphPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isMorphPlaying ? 'Morphing' : 'Morph'}</span>
                  </ToggleChipButton>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMorphPlaying(false);
                      setMorphAlpha(0);
                    }}
                    title="Reset morph to Input x"
                    aria-label="Reset morph to input"
                    className="w-8 h-8 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <ToggleChipButton active={showGhostInput} onClick={() => setShowGhostInput((p) => !p)}>
                    Ghost x
                  </ToggleChipButton>
                </div>
              </div>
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
                  options={SYSTEM_PRESETS}
                  value={selectedPresetId}
                  onChange={handleSelectPreset}
                  cols={1}
                  ariaLabel="System presets"
                />
              </div>

              <ParamSlider
                id="s3-shift"
                label="Time Shift"
                symbol={`${varSymbol}₀`}
                min={-4}
                max={10}
                step={1}
                value={shift}
                onChange={(v) => setShift(Math.round(v))}
                displayValue={shift > 0 ? `+${shift}` : `${shift}`}
              />

              {(inputType === 'sine' || inputType === 'cosine') && (
                <ParamSlider
                  id="s3-freq"
                  label="Frequency"
                  symbol="f"
                  min={0.02}
                  max={0.25}
                  step={0.01}
                  value={frequency}
                  onChange={setFrequency}
                  displayValue={frequency.toFixed(2)}
                />
              )}

              {inputType === 'rect' && (
                <ParamSlider
                  id="s3-width"
                  label="Pulse Width"
                  symbol="W"
                  min={2}
                  max={12}
                  step={1}
                  value={pulseWidth}
                  onChange={(v) => setPulseWidth(Math.round(v))}
                  displayValue={`${pulseWidth}`}
                />
              )}

              {inputType === 'exp' && (
                <ParamSlider
                  id="s3-alpha"
                  label="Decay Rate"
                  symbol="α"
                  min={-0.2}
                  max={0.8}
                  step={0.05}
                  value={alpha}
                  onChange={setAlpha}
                  displayValue={alpha.toFixed(2)}
                />
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <MetricTile label={`Index ${varSymbol}`} value={`${selectedSample}`} />
                <MetricTile
                  label={`y(${selectedSample})`}
                  value={selectedOutputPt ? selectedOutputPt.val.toFixed(3) : '0.000'}
                  valueColor={CHART_COLORS.tertiary}
                />
              </div>

              <PropertiesCard analysis={analysis} />
              <ConvolutionInspector
                isContinuous={isContinuous}
                selectedSample={selectedSample}
                onSelectSample={setSelectedSample}
                xSignal={inputSignal}
                hSignal={impulseResponse}
              />
            </MoreParamsSection>
          </SimAsidePanel>
        </SimMainRow>

        <ExplanationBox
          summary={`An LTI system is completely described by its impulse response h${isContinuous ? '(t)' : '[n]'}. Convolving input x with h produces output y, and the morph plot continuously interpolates x → y (${Math.round(morphAlpha * 100)}%).`}
          formulaHtml={formulaHtml}
          cards={explanationCards}
        />
      </div>
    </PlayheadProvider>
  );

  const simulationContent = (
    <>
      <div className={activeSubTab === 'simulator' ? 'block' : 'hidden'}>
        {simulatorMainView}
      </div>
      <div className={activeSubTab === 'properties' ? 'block' : 'hidden'}>
        <PropertyExperimentsView
          activeSystemType={systemType}
          activeSystemParams={systemParams}
        />
      </div>
      <div className={activeSubTab === 'mystery' ? 'block' : 'hidden'}>
        <MysteryChallengeView />
      </div>
    </>
  );

  const topicInlineMeta =
    activeSubTab === 'properties'
      ? 'Interactive Linearity, Time-Invariance, Causality & BIBO Tests'
      : activeSubTab === 'mystery'
      ? 'Black-Box System Identification Lab'
      : `${analysis.systemName} · ${isContinuous ? 'Continuous (t)' : 'Discrete [n]'} · Morph ${Math.round(morphAlpha * 100)}%`;

  return (
    <TopicShell
      title="System Analysis, Convolution & Properties"
      topicInlineMeta={topicInlineMeta}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      subTabs={SIM_SUB_TABS}
      activeSubTab={activeSubTab}
      onSubTabChange={setActiveSubTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      onAcademicReset={handleResetDefaults}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="1.3" />}
      applicationsContent={
        <ApplicationsView
          {...APPLICATIONS_BY_TOPIC['1.3']}
          onLoadPreset={handleLoadFromApplication}
        />
      }
    />
  );
}
