import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import katex from 'katex';
import {
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  AM_LIMITS,
  generateAmDemodSignals,
} from './amDemodMath.js';
import AmSignalChart from './AmSignalChart.jsx';
import AmCircuitDiagram from './AmCircuitDiagram.jsx';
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
  MetricTile,
  ExplanationBox,
} from '../../components/platform/SimulationLayout.jsx';
import { usePlayheadAnimation } from '../../components/platform/PlayheadContext.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import ApplicationsView from '../../components/platform/ApplicationsView.jsx';

const AM_PRESETS = [
  {
    id: 'undermod_06',
    label: 'Undermodulated (μ = 0.6)',
    shortLabel: 'Undermod (μ = 0.6)',
    params: { mu: 0.6, fm: 3.5, fc: 38 },
  },
  {
    id: 'broadcast_08',
    label: 'Broadcast AM (μ = 0.8)',
    shortLabel: 'Broadcast (μ = 0.8)',
    params: { mu: 0.8, fm: 4.0, fc: 45 },
  },
  {
    id: 'critical_10',
    label: 'Critical Modulation (μ = 1.0)',
    shortLabel: 'Critical (μ = 1.0)',
    params: { mu: 1.0, fm: 5.0, fc: 50 },
  },
  {
    id: 'overmod_14',
    label: 'Overmodulated Distortion (μ = 1.4)',
    shortLabel: 'Overmod (μ = 1.4)',
    params: { mu: 1.4, fm: 4.0, fc: 45 },
  },
];

/**
 * Section 2.1 — Conventional Amplitude Modulation & Envelope Demodulation
 */
export default function AmDemodSimulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [selectedPresetId, setSelectedPresetId] = useState('broadcast_08');
  const [moreOpen, setMoreOpen] = useState(false);

  const [fm, setFm] = useState(AM_LIMITS.fm.default);
  const [fc, setFc] = useState(AM_LIMITS.fc.default);
  const [mu, setMu] = useState(AM_LIMITS.mu.default);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [timeOffset, setTimeOffset] = useState(0);
  const lastTimestampRef = useRef(null);

  const playheadNorm = usePlayheadAnimation(isPlaying, speed, 6.5);

  useEffect(() => {
    if (!isPlaying) {
      lastTimestampRef.current = null;
      return undefined;
    }

    let rafId;
    const animate = (timestamp) => {
      if (lastTimestampRef.current !== null) {
        const dt = Math.min(0.1, (timestamp - lastTimestampRef.current) / 1000);
        setTimeOffset((prev) => prev + dt * 0.14 * speed);
      }
      lastTimestampRef.current = timestamp;
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed]);

  const handleReset = useCallback(() => {
    setIsPlaying(true);
    setSpeed(1);
    setFm(AM_LIMITS.fm.default);
    setFc(AM_LIMITS.fc.default);
    setMu(AM_LIMITS.mu.default);
    setTimeOffset(0);
    setSelectedPresetId('broadcast_08');
  }, []);

  const handleSelectPreset = useCallback((presetId) => {
    const found = AM_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    setMu(found.params.mu);
    setFm(found.params.fm);
    setFc(found.params.fc);
  }, []);

  const handleApplyAppPreset = useCallback((preset) => {
    if (!preset) return;
    setSelectedPresetId('');
    if (typeof preset.mu === 'number') setMu(preset.mu);
    if (typeof preset.fm === 'number') setFm(preset.fm);
    if (typeof preset.fc === 'number') setFc(preset.fc);
    setActiveTab('simulation');
  }, []);

  const simData = useMemo(() => {
    return generateAmDemodSignals({
      fm,
      fc,
      mu,
      timeOffset,
      duration: 0.4,
      numSamples: 600,
    });
  }, [fm, fc, mu, timeOffset]);

  const {
    timeArray,
    messageArray,
    carrierArray,
    amSignalArray,
    upperEnvelopeArray,
    lowerEnvelopeArray,
    detectedEnvelopeArray,
    recoveredMessageArray,
    condition,
  } = simData;

  const timeMsArray = useMemo(() => {
    const out = new Float64Array(timeArray.length);
    for (let i = 0; i < timeArray.length; i++) out[i] = timeArray[i] * 1000;
    return out;
  }, [timeArray]);

  const sharedInputSeries = useMemo(
    () => [
      {
        name: 'm(t)',
        data: messageArray,
        color: CHART_COLORS.primary,
        strokeWidth: 2.6,
      },
      {
        name: 'c(t)',
        data: carrierArray,
        color: CHART_COLORS.tertiary,
        strokeWidth: 1.9,
        opacity: 0.85,
      },
    ],
    [messageArray, carrierArray]
  );

  const isOvermod = condition === 'overmodulation';
  const amWaveColor = isOvermod ? CHART_COLORS.danger : CHART_COLORS.secondary;

  const amModulationSeries = useMemo(
    () => [
      {
        name: 'Upper Envelope',
        data: upperEnvelopeArray,
        color: CHART_COLORS.primary,
        strokeWidth: 2.0,
        strokeDasharray: '4 3',
      },
      {
        name: 'Lower Envelope',
        data: lowerEnvelopeArray,
        color: CHART_COLORS.primary,
        strokeWidth: 2.0,
        strokeDasharray: '4 3',
      },
      {
        name: 's(t)',
        data: amSignalArray,
        color: amWaveColor,
        strokeWidth: 2.3,
        fillArea: false,
      },
    ],
    [upperEnvelopeArray, lowerEnvelopeArray, amSignalArray, amWaveColor]
  );

  const demodOutputSeries = useMemo(
    () => [
      {
        name: 'm(t)',
        data: messageArray,
        color: CHART_COLORS.primary,
        strokeWidth: 2.1,
        strokeDasharray: '4 3',
      },
      {
        name: 'Detected Envelope',
        data: detectedEnvelopeArray,
        color: CHART_COLORS.tertiary,
        strokeWidth: 2.0,
        opacity: 0.9,
      },
      {
        name: 'Smoothed LPF Output',
        data: recoveredMessageArray,
        color: CHART_COLORS.secondary,
        strokeWidth: 2.6,
      },
    ],
    [messageArray, detectedEnvelopeArray, recoveredMessageArray]
  );

  const conditionLabel =
    condition === 'undermodulation'
      ? 'Undermodulated (μ < 1)'
      : condition === 'critical'
      ? 'Critical (μ = 1)'
      : 'Overmodulated (μ > 1)';

  const amFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        's(t) = A_c\\,[1 + \\mu\\,m(t)]\\cos(2\\pi f_c t),\\quad m(t) = \\cos(2\\pi f_m t)',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const gridCardHeight = 'h-[285px] sm:h-[310px] lg:h-[335px]';

  const explanationSummary = isOvermod
    ? `At modulation index μ = ${mu.toFixed(2)} > 1, [1 + μ·m(t)] crosses below zero, causing 180° carrier phase reversals and severe trough clipping in the diode-RC envelope detector.`
    : condition === 'critical'
    ? `At critical modulation μ = 1.00, the AM envelope touches zero exactly at the message troughs without reversing phase, maximizing modulation depth before distortion occurs.`
    : `With μ = ${mu.toFixed(2)} ≤ 1, the outer envelope [1 + μ·m(t)] remains strictly positive so the simple diode-RC peak detector accurately recovers m(t) without coherent carrier tracking.`;

  const inlineMeta = `μ = ${mu.toFixed(2)} (${conditionLabel}) · fm = ${fm.toFixed(1)} Hz · fc = ${fc.toFixed(0)} Hz`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <AmSignalChart
              title="Input Signals m(t) & c(t)"
              timeArray={timeMsArray}
              series={sharedInputSeries}
              xUnit="ms"
              xLabel="Time t (ms)"
              yLabel="Voltage (V)"
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
              playheadSeriesIndex={0}
              legend={[
                { label: 'm(t)', color: CHART_COLORS.primary },
                { label: 'c(t)', color: CHART_COLORS.tertiary },
              ]}
            />

            <AmSignalChart
              title="AM Modulated Signal s(t)"
              timeArray={timeMsArray}
              series={amModulationSeries}
              xUnit="ms"
              xLabel="Time t (ms)"
              yLabel="Voltage (V)"
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
              playheadSeriesIndex={2}
              legend={[
                { label: 's(t)', color: amWaveColor },
                { label: '±Env', color: CHART_COLORS.primary, dashed: true },
              ]}
            />
          </SimGraphsPair>

          <SimGraphsPair>
            <AmCircuitDiagram minHeightClass={gridCardHeight} />

            <AmSignalChart
              title="Demodulated Output (Envelope + LPF)"
              timeArray={timeMsArray}
              series={demodOutputSeries}
              xUnit="ms"
              xLabel="Time t (ms)"
              yLabel="Voltage (V)"
              minHeightClass={gridCardHeight}
              playheadNorm={playheadNorm}
              playheadSeriesIndex={2}
              legend={[
                { label: 'm(t)', color: CHART_COLORS.primary, dashed: true },
                { label: 'Envelope', color: CHART_COLORS.tertiary },
                { label: 'LPF Out', color: CHART_COLORS.secondary },
              ]}
            />
          </SimGraphsPair>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="AM Modulation Parameters">
          <AsideSection title="Modulation Regimes">
            <ParamChoiceGrid
              options={AM_PRESETS}
              value={selectedPresetId}
              onChange={handleSelectPreset}
              cols={1}
              ariaLabel="AM modulation presets"
            />
          </AsideSection>

          <AsideSection divider title="Signal & Carrier">
            <ParamSlider
              id="s8-am-mu"
              label="Mod Index"
              symbol="μ"
              min={AM_LIMITS.mu.min}
              max={AM_LIMITS.mu.max}
              step={AM_LIMITS.mu.step}
              value={mu}
              onChange={(val) => {
                setSelectedPresetId('');
                setMu(val);
              }}
              displayValue={mu.toFixed(2)}
            />

            <ParamSlider
              id="s8-am-fm"
              label="Message"
              symbol="fm"
              min={AM_LIMITS.fm.min}
              max={AM_LIMITS.fm.max}
              step={AM_LIMITS.fm.step}
              value={fm}
              onChange={(val) => {
                setSelectedPresetId('');
                setFm(val);
              }}
              displayValue={`${fm.toFixed(1)} Hz`}
            />

            <div
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[12px] font-semibold ${
                isOvermod
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                  : condition === 'critical'
                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                  : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              }`}
            >
              {isOvermod ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{conditionLabel}</span>
            </div>

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((prev) => !prev)}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection isOpen={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            <ParamSlider
              id="s8-am-fc"
              label="Carrier Freq"
              symbol="fc"
              min={AM_LIMITS.fc.min}
              max={AM_LIMITS.fc.max}
              step={AM_LIMITS.fc.step}
              value={fc}
              onChange={(val) => {
                setSelectedPresetId('');
                setFc(val);
              }}
              displayValue={`${fc.toFixed(0)} Hz`}
            />

            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                label="A_max = 1 + μ"
                value={(1 + mu).toFixed(2)}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="A_min = 1 − μ"
                value={(1 - mu).toFixed(2)}
                valueColor={isOvermod ? '#DC2626' : '#0D9488'}
              />
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[12px] overflow-x-auto">
              <div dangerouslySetInnerHTML={{ __html: amFormulaHtml }} />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={explanationSummary}
        formulaHtml={amFormulaHtml}
        cards={[
          {
            title: 'Envelope Positivity (μ ≤ 1)',
            text: `Because an envelope diode cannot detect polarity inversions, maintaining μ ≤ 1 guarantees 1 + μ·m(t) ≥ 0 so |1 + μ·m(t)| equals the message linearly.`,
            dotColor: '#0D9488',
          },
          {
            title: 'Diode–RC Time Constant',
            text: `In the envelope detector, RC must satisfy 1/fc ≪ RC ≪ 1/fm so capacitor voltage bridges carrier cycles without sagging across slower message drops.`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Carrier vs. Sideband Power',
            text: `Adding a full carrier enables cheap non-coherent detection at the expense of power efficiency η = μ² / (2 + μ²).`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 2 · Section 2.1"
      title="Conventional AM & Envelope Detection"
      description="Observe how message m(t) modulates carrier c(t) into an envelope-carrying AM signal s(t), and test diode-RC recovery across modulation indices μ."
      topicInlineMeta={inlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="2.1" />}
      applicationsContent={
        <ApplicationsView topicId="2.1" onApplyPreset={handleApplyAppPreset} />
      }
    />
  );
}
