import React, { useState, useMemo, useCallback } from 'react';
import katex from 'katex';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  createStationaryEnsemble,
  sampleFourRealizations,
  computeLiveStationarityPDFs,
} from './stationarityMath.js';
import RealizationsChart from './RealizationsChart.jsx';
import { CombinedPdfChart, AutocorrelationChart, SingleTimePdfChart } from './PdfCharts.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ChartBox from '../../components/platform/ChartBox.jsx';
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

const TIME_COLORS = [
  CHART_COLORS.primary,
  CHART_COLORS.secondary,
  CHART_COLORS.tertiary,
  CHART_COLORS.accentOrange,
];

const SUBSCRIPTS = ['₁', '₂', '₃', '₄'];

const PROCESS_MODES = [
  { id: 'sss', label: 'SSS (Strict-Sense)' },
  { id: 'wss', label: 'WSS (Wide-Sense)' },
  { id: 'non-stationary', label: 'Non-Stationary' },
];

const PDF_VIEWS = [
  { id: 'combined', label: 'Combined' },
  { id: 'slices', label: 'Slices t₁–t₄' },
];

const STATIONARY_PRESETS = [
  {
    id: 'sss_steady',
    label: 'Strict-Sense Stationary (SSS)',
    params: { processMode: 'sss', sigmaNoise: 0.24, period: 220 },
  },
  {
    id: 'wss_random_phase',
    label: 'Wide-Sense Stationary (WSS)',
    params: { processMode: 'wss', sigmaNoise: 0.20, period: 220 },
  },
  {
    id: 'non_stationary_drift',
    label: 'Non-Stationary Drift',
    params: { processMode: 'non-stationary', sigmaNoise: 0.35, period: 200 },
  },
];

export default function StationarySimulation({
  animTime = 0,
  onResetTimer,
  isPlaying = true,
  onTogglePlayPause,
  speed = 1,
  onSpeedChange = null,
  isExpanded = false,
  onToggleExpand,
}) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [selectedPresetId, setSelectedPresetId] = useState('sss_steady');
  const [localSpeed, setLocalSpeed] = useState(1);
  const [showMoreParams, setShowMoreParams] = useState(false);

  const [processMode, setProcessMode] = useState('sss');
  const [pdfView, setPdfView] = useState('combined');

  const [sampleTimes, setSampleTimes] = useState([140, 360, 620, 850]);
  const [tau, setTau] = useState(220);
  const [sigmaNoise, setSigmaNoise] = useState(0.24);
  const [period, setPeriod] = useState(220);
  const [realizationsCount] = useState(500);

  const effectiveSpeed = onSpeedChange ? speed : localSpeed;
  const handleSpeedChange = onSpeedChange || setLocalSpeed;
  const playheadNorm = usePlayheadAnimation(isPlaying, effectiveSpeed, 6.5);

  const [seed] = useState(0.314159);
  const ensemble = useMemo(() => createStationaryEnsemble(seed), [seed]);

  const handleResetAll = useCallback(() => {
    setProcessMode('sss');
    setSampleTimes([140, 360, 620, 850]);
    setTau(220);
    setSigmaNoise(0.24);
    setPeriod(220);
    setSelectedPresetId('sss_steady');
    if (onResetTimer) onResetTimer();
  }, [onResetTimer]);

  const handleSelectPreset = useCallback((presetId) => {
    const found = STATIONARY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    setProcessMode(found.params.processMode);
    setSigmaNoise(found.params.sigmaNoise);
    setPeriod(found.params.period);
  }, []);

  const handleApplyAppPreset = useCallback((preset) => {
    if (!preset) return;
    setSelectedPresetId('');
    if (preset.processMode) setProcessMode(preset.processMode);
    if (typeof preset.sigmaNoise === 'number') setSigmaNoise(preset.sigmaNoise);
    if (typeof preset.period === 'number') setPeriod(preset.period);
    setActiveTab('simulation');
  }, []);

  const handleTauChange = useCallback((newTau) => {
    setTau(newTau);
    setSampleTimes((prev) => {
      let t1 = prev[0];
      let t2 = t1 + newTau;
      if (t2 > 980) {
        t2 = 980;
        t1 = Math.max(20, t2 - newTau);
      } else if (t2 < 20) {
        t2 = 20;
        t1 = Math.min(980, t2 - newTau);
      }
      return [t1, t2, prev[2], prev[3]];
    });
  }, []);

  const handleChangeSampleTime = useCallback(
    (idx, newT) => {
      const clampedT = Math.max(20, Math.min(980, newT));
      if (idx === 1) {
        setTau(Math.round(clampedT - sampleTimes[0]));
      }
      setSampleTimes((prev) => {
        const next = [...prev];
        next[idx] = clampedT;
        if (idx === 0) {
          next[1] = Math.max(20, Math.min(980, clampedT + tau));
        }
        return next;
      });
    },
    [tau, sampleTimes]
  );

  const modelParams = useMemo(
    () => ({ period, sigmaNoise, processMode }),
    [period, sigmaNoise, processMode]
  );

  const scaledAnimTime = animTime * 50;

  const traces = useMemo(
    () => sampleFourRealizations(ensemble, sampleTimes, scaledAnimTime, modelParams),
    [ensemble, sampleTimes, scaledAnimTime, modelParams]
  );

  const pdfStats = useMemo(
    () =>
      computeLiveStationarityPDFs(
        ensemble,
        realizationsCount,
        sampleTimes,
        scaledAnimTime,
        modelParams
      ),
    [ensemble, realizationsCount, sampleTimes, scaledAnimTime, modelParams]
  );

  const { verification, means, variances, bins, bellCurve, autocorr } = pdfStats;

  const wssTexHtml = useMemo(
    () =>
      katex.renderToString(
        '\\mathbb{E}[X(t)] = \\mu,\\quad R_X(t, t+\\tau) = R_X(\\tau)',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const sssTexHtml = useMemo(
    () =>
      katex.renderToString(
        'f_X(x;\\,t_1) = f_X(x;\\,t_2) = \\dots = f_X(x)',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const verdictBadge =
    verification.finalBadge === 'SSS' ? (
      <div className="inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] font-sans text-[12.5px] font-semibold">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Strict-Sense Stationary (SSS)</span>
      </div>
    ) : verification.finalBadge === 'WSS' ? (
      <div className="inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-xl bg-[#DBEAFE] border border-[#93C5FD] text-[#1D4ED8] font-sans text-[12.5px] font-semibold">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Wide-Sense Stationary (WSS)</span>
      </div>
    ) : (
      <div className="inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] font-sans text-[12.5px] font-semibold">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>Non-Stationary Process</span>
      </div>
    );

  const explanationSummary =
    processMode === 'sss'
      ? `In Strict-Sense Stationary mode, all time-slice PDFs f_X(x; t₁–t₄) overlap identically (Δμ = ${verification.meanDiff.toFixed(2)}, ΔR = ${verification.maxRDiff.toFixed(2)}) and autocorrelation depends only on lag τ.`
      : processMode === 'wss'
      ? `In Wide-Sense Stationary mode, the mean μ and autocorrelation R_X(τ) stay time-invariant (Δμ = ${verification.meanDiff.toFixed(2)}), even when higher-order distribution shapes vary subtly.`
      : `In Non-Stationary mode, statistical properties drift over time (Δμ = ${verification.meanDiff.toFixed(2)}, ΔR = ${verification.maxRDiff.toFixed(2)}), visibly separating the t₁–t₄ density curves.`;

  const simulationContent = (
    <div className="space-y-4">
      <SimMainRow>
        <SimGraphsColumn>
          <SimGraphsPair>
            <RealizationsChart
              traces={traces}
              sampleTimes={sampleTimes}
              timeColors={TIME_COLORS}
              onChangeSampleTime={handleChangeSampleTime}
              playheadNorm={playheadNorm}
            />

            <AutocorrelationChart
              autocorr={autocorr}
              currentTau={tau}
              timeColors={TIME_COLORS}
            />
          </SimGraphsPair>

          <ChartBox
            title="Probability Density f_X(x)"
            minHeightClass={
              pdfView === 'slices'
                ? 'h-[340px] sm:h-[365px] lg:h-[390px]'
                : 'h-[275px] sm:h-[300px] lg:h-[325px]'
            }
            legend={
              pdfView === 'combined' ? (
                <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#334155]">
                  {TIME_COLORS.map((color, idx) => (
                    <span key={`legend-time-${idx}`} className="flex items-center gap-1.5">
                      <span className="w-3 h-[2.5px] rounded-full" style={{ backgroundColor: color }} />
                      <span className="font-mono font-medium">t{SUBSCRIPTS[idx]}</span>
                    </span>
                  ))}
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 border-t-2 border-dashed border-[#0F172A]" />
                    <span>Reference</span>
                  </span>
                </div>
              ) : null
            }
          >
            {pdfView === 'combined' ? (
              <CombinedPdfChart
                bins={bins}
                bellCurve={bellCurve}
                timeColors={TIME_COLORS}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-1 h-full overflow-y-auto">
                {sampleTimes.map((tk, idx) => (
                  <SingleTimePdfChart
                    key={`single-pdf-${idx}`}
                    index={idx}
                    bins={bins}
                    bellCurve={bellCurve}
                    color={TIME_COLORS[idx]}
                    mean={means[idx] || 0}
                    variance={variances[idx] || 1}
                    sampleTime={tk}
                  />
                ))}
              </div>
            )}
          </ChartBox>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="Process Controls">
          <AsideSection title="Parameters">
            {verdictBadge}

            <div className="font-sans text-[12.5px] font-semibold text-[#334155]">
              Process Mode
            </div>
            <ParamChoiceGrid
              options={PROCESS_MODES}
              value={processMode}
              onChange={(val) => {
                setSelectedPresetId('');
                setProcessMode(val);
              }}
              cols={1}
              ariaLabel="Process stationarity mode"
            />

            <div className="font-sans text-[12.5px] font-semibold text-[#334155] pt-1">
              PDF View
            </div>
            <ParamChoiceGrid
              options={PDF_VIEWS}
              value={pdfView}
              onChange={setPdfView}
              cols={2}
              ariaLabel="Probability density view"
            />
          </AsideSection>

          <AsideSection divider>
            <ParamSlider
              id="s5-stat-sigma"
              label="Noise"
              symbol="σ"
              min={0.05}
              max={0.8}
              step={0.01}
              value={sigmaNoise}
              onChange={(v) => {
                setSelectedPresetId('');
                setSigmaNoise(v);
              }}
              displayValue={sigmaNoise.toFixed(2)}
            />

            <ParamSlider
              id="s5-stat-tau"
              label="Lag"
              symbol="τ"
              min={-350}
              max={500}
              step={5}
              value={tau}
              onChange={(v) => handleTauChange(Math.round(v))}
              displayValue={`${tau >= 0 ? `+${tau}` : tau} ms`}
            />

            <ParamSlider
              id="s5-stat-period"
              label="Period"
              symbol="T₀"
              min={100}
              max={450}
              step={5}
              value={period}
              onChange={(v) => {
                setSelectedPresetId('');
                setPeriod(Math.round(v));
              }}
              displayValue={`${period} ms`}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={onTogglePlayPause}
              speed={effectiveSpeed}
              onSpeedChange={handleSpeedChange}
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
                options={STATIONARY_PRESETS}
                value={selectedPresetId}
                onChange={handleSelectPreset}
                cols={1}
                ariaLabel="Stationarity presets"
              />
            </div>

            <div className="space-y-2">
              <span className="font-sans text-[12px] font-semibold text-[#475569] block">
                Time Slices (t₁–t₄)
              </span>
              {sampleTimes.map((tk, idx) => (
                <ParamSlider
                  key={`slider-t-${idx}`}
                  id={`s5-slice-${idx}`}
                  label={`Slice t${SUBSCRIPTS[idx]}`}
                  min={20}
                  max={980}
                  step={5}
                  value={tk}
                  onChange={(v) => handleChangeSampleTime(idx, Math.round(v))}
                  displayValue={`${tk} ms`}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <MetricTile label="Mean Drift Δμ" value={verification.meanDiff.toFixed(2)} />
              <MetricTile label="Corr Drift ΔR" value={verification.maxRDiff.toFixed(2)} />
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 text-[11.5px] space-y-1.5 overflow-x-auto">
              <div>
                <span className="font-semibold text-[#475569] mr-1">WSS:</span>
                <span dangerouslySetInnerHTML={{ __html: wssTexHtml }} />
              </div>
              <div>
                <span className="font-semibold text-[#475569] mr-1">SSS:</span>
                <span dangerouslySetInnerHTML={{ __html: sssTexHtml }} />
              </div>
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={explanationSummary}
        formulaTex="f_X(x; t_1) = f_X(x; t_2) \;\text{(SSS)} \qquad R_X(t, t+\tau) = R_X(\tau) \;\text{(WSS)}"
        cards={[
          {
            title: 'Ensemble Realizations',
            dotColor: CHART_COLORS.primary,
            text: 'Drag t₁–t₄ lines vertically across 500 realizations to sample amplitude distributions at any time.',
          },
          {
            title: 'Autocorrelation R_X(τ)',
            dotColor: CHART_COLORS.secondary,
            text: 'When R(t₁) and R(t₃) overlap across lag τ, second-order statistics depend only on time difference.',
          },
          {
            title: 'Density Curves f_X(x)',
            dotColor: CHART_COLORS.tertiary,
            text: 'Identical overlapping histograms confirm Strict-Sense Stationarity; drifting peaks expose non-stationarity.',
          },
        ]}
      />
    </div>
  );

  return (
    <TopicShell
      title="SSS vs WSS Stationarity"
      topicInlineMeta={`${verification.finalBadge} · σ = ${sigmaNoise.toFixed(2)} · τ = ${tau} ms`}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      onAcademicReset={handleResetAll}
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="1.5" />}
      applicationsContent={
        <ApplicationsView topicId="1.5" onApplyPreset={handleApplyAppPreset} />
      }
    />
  );
}
