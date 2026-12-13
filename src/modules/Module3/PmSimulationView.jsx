import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import katex from 'katex';
import { BookOpen, Waves, Activity } from 'lucide-react';
import {
  FM_LIMITS,
  computeFmSpectrum,
  generateAngleModulationSignals,
} from './fmMath.js';
import FmChart from './FmChart.jsx';
import FmSpectrumChart from './FmSpectrumChart.jsx';
import FmTheoryModal from './FmTheoryModal.jsx';
import TopicShell from '../../components/platform/TopicShell.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import {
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

const PM_INPUT_SHAPES = [
  { id: 'sine', label: 'Sinusoidal', shortLabel: 'Sine' },
  { id: 'triangle', label: 'Triangle', shortLabel: 'Tri' },
  { id: 'square', label: 'Square', shortLabel: 'Square' },
];

const PM_SUBTABS = [
  { id: 'waveforms', label: 'PM Waveforms', shortLabel: 'Waveforms', Icon: Waves },
  { id: 'compare', label: 'PM vs FM', shortLabel: 'PM vs FM', Icon: Activity },
];

const PM_BOTTOM_MODES = [
  { id: 'spectrum', label: 'Spectrum', shortLabel: 'Spectrum' },
  { id: 'instFreq', label: 'f_i(t) Slope', shortLabel: 'f_i(t) Slope' },
];

const PM_PRESETS = [
  { id: 'moderate', label: 'Moderate PM (Δφ = 3.0 rad)', shape: 'sine', fc: 18, fm: 1.5, Am: 1.0, deltaPhi: 3.0 },
  { id: 'narrow', label: 'Narrowband PM (Δφ = 0.8 rad)', shape: 'sine', fc: 18, fm: 1.5, Am: 1.0, deltaPhi: 0.8 },
  { id: 'wide', label: 'Wideband PM (Δφ = 6.0 rad)', shape: 'sine', fc: 20, fm: 2.0, Am: 1.0, deltaPhi: 6.0 },
  { id: 'triangle', label: 'Triangle Slope Step f_i(t)', shape: 'triangle', fc: 18, fm: 1.5, Am: 1.0, deltaPhi: 4.0 },
  { id: 'square', label: 'BPSK-Like Phase Shift', shape: 'square', fc: 18, fm: 1.5, Am: 1.0, deltaPhi: 1.5 },
  { id: 'custom', label: 'Custom' },
];

/**
 * Section 3.2 — Phase Modulation (PM)
 * Two-Zone Graph-First simulation comparing direct phase modulation against carrier and FM derivative behavior.
 */
export default function PmSimulationView({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeSubTab, setActiveSubTab] = useState('waveforms');
  const [bottomChartMode, setBottomChartMode] = useState('spectrum'); // 'spectrum' | 'instFreq'
  const [selectedPreset, setSelectedPreset] = useState('moderate');
  const [isTheoryOpen, setIsTheoryOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Core PM controls
  const [shape, setShape] = useState('sine');
  const [fc, setFc] = useState(FM_LIMITS.fc.default);
  const [fm, setFm] = useState(FM_LIMITS.fm.default);
  const [Am, setAm] = useState(FM_LIMITS.Am.default);
  const [deltaPhi, setDeltaPhi] = useState(FM_LIMITS.deltaPhi.default);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [timeOffset, setTimeOffset] = useState(0);
  const lastRef = useRef(null);
  const playheadNorm = usePlayheadAnimation(isPlaying, speed, 6.5);

  useEffect(() => {
    if (!isPlaying) {
      lastRef.current = null;
      return undefined;
    }
    let rafId;
    const step = (ts) => {
      if (lastRef.current !== null) {
        setTimeOffset((prev) => prev + ((ts - lastRef.current) / 1000) * 0.22 * speed);
      }
      lastRef.current = ts;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed]);

  const handleSelectPreset = useCallback((presetId) => {
    setSelectedPreset(presetId);
    const p = PM_PRESETS.find((item) => item.id === presetId);
    if (!p || presetId === 'custom') return;
    setShape(p.shape);
    setFc(p.fc);
    setFm(p.fm);
    setAm(p.Am);
    setDeltaPhi(p.deltaPhi);
  }, []);

  const handleReset = useCallback(() => {
    setSelectedPreset('moderate');
    setShape('sine');
    setFc(FM_LIMITS.fc.default);
    setFm(FM_LIMITS.fm.default);
    setAm(FM_LIMITS.Am.default);
    setDeltaPhi(FM_LIMITS.deltaPhi.default);
    setBottomChartMode('spectrum');
    setSpeed(1);
    setTimeOffset(0);
    setIsPlaying(true);
  }, []);

  const pmSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'PM',
        fc,
        fm,
        Am,
        Ac: 1.0,
        deltaPhi,
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 660,
      }),
    [fc, fm, Am, deltaPhi, shape, timeOffset]
  );

  // Equivalent-deviation FM signal for side-by-side comparison
  const fmCompareSim = useMemo(
    () =>
      generateAngleModulationSignals({
        mode: 'FM',
        fc,
        fm,
        Am,
        Ac: 1.0,
        deltaF: pmSim.effectiveDeltaF,
        shape,
        timeOffset,
        duration: 1.0,
        numSamples: 660,
      }),
    [fc, fm, Am, pmSim.effectiveDeltaF, shape, timeOffset]
  );

  const pmSpectrum = useMemo(
    () => computeFmSpectrum({ fc, fm, deltaF: pmSim.effectiveDeltaF }),
    [fc, fm, pmSim.effectiveDeltaF]
  );

  const pmEqHtml = useMemo(
    () =>
      katex.renderToString('s_{\\text{PM}}(t) = A_c \\cos\\!\\left[2\\pi f_c t + k_p\\,m(t)\\right]', {
        throwOnError: false,
      }),
    []
  );
  const instFreqEqHtml = useMemo(
    () =>
      katex.renderToString('f_i(t) = f_c + \\frac{k_p}{2\\pi}\\frac{dm(t)}{dt}', {
        throwOnError: false,
      }),
    []
  );

  const topicInlineMeta = useMemo(
    () =>
      `Δφ=${deltaPhi.toFixed(1)} rad · Δf_eff=${pmSim.effectiveDeltaF.toFixed(1)} Hz · B_PM=${pmSpectrum.carsonBw.toFixed(1)} Hz`,
    [deltaPhi, pmSim.effectiveDeltaF, pmSpectrum.carsonBw]
  );

  const explanationData = useMemo(() => {
    if (activeSubTab === 'compare') {
      return {
        summary: `PM links instantaneous frequency to the derivative dm/dt while FM links it directly to m(t), shifting PM frequency compression to zero-crossings where message slope is steepest.`,
        formulaHtml: instFreqEqHtml,
        cards: [
          {
            title: 'PM Follows Slope dm/dt',
            text: `For a ${shape} input at ${fm.toFixed(1)} Hz, f_i(t) peaks where m(t) rises fastest rather than at signal crests.`,
            dotColor: '#0D9488',
          },
          {
            title: 'FM Follows Level m(t)',
            text: `With matched Δf = ${pmSim.effectiveDeltaF.toFixed(1)} Hz, FM places highest frequency directly on the positive peaks of m(t).`,
            dotColor: '#0284C7',
          },
          {
            title: 'Frequency Scaling Difference',
            text: `In PM, Δf_eff = f_m · Δφ grows linearly with message frequency f_m, expanding Carson bandwidth as pitch rises.`,
            dotColor: '#7C3AED',
          },
        ],
      };
    }

    return {
      summary: `Direct phase shift θ(t) = 2πf_c t + k_p m(t) modulates the carrier angle by ±${deltaPhi.toFixed(1)} rad at constant envelope ±1.0 V, yielding effective deviation Δf_eff = ${pmSim.effectiveDeltaF.toFixed(1)} Hz.`,
      formulaHtml: pmEqHtml,
      cards: [
        {
          title: 'Constant Envelope ±A_c',
          text: 'Only the carrier phase angle moves with m(t), keeping outer amplitude locked at ±1.0 V across all phase swings.',
          dotColor: '#0D9488',
        },
        {
          title: 'Effective Deviation Δf_eff',
          text: `Peak slope deviation equals f_m · Δφ = ${pmSim.effectiveDeltaF.toFixed(2)} Hz with phase sensitivity k_p = ${pmSim.kp.toFixed(2)} rad/V.`,
          dotColor: '#0284C7',
        },
        {
          title: "Carson's Rule Bandwidth",
          text: `Significant Bessel sidebands span B_PM = 2(Δf_eff + f_m) = ${pmSpectrum.carsonBw.toFixed(1)} Hz around f_c = ${fc} Hz.`,
          dotColor: '#7C3AED',
        },
      ],
    };
  }, [activeSubTab, shape, fm, pmSim, deltaPhi, pmSpectrum.carsonBw, fc, instFreqEqHtml, pmEqHtml]);

  const renderGraphs = () => {
    if (activeSubTab === 'compare') {
      return (
        <SimGraphsColumn>
          <SimGraphsPair>
            <FmChart
              title="PM Signal s_PM(t) · Phase ∝ m(t)"
              timeArray={pmSim.timeArray}
              series={[{ name: 's_PM(t)', data: pmSim.modulatedArray, color: '#0D9488', strokeWidth: 2.6 }]}
              referenceLines={[
                { value: 1.0, label: '+A_c', color: '#64748B' },
                { value: -1.0, label: '−A_c', color: '#64748B' },
              ]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              yLabel="s_PM(t) (V)"
              height={240}
              minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
              playheadNorm={playheadNorm}
              legend={[{ label: `Δφ=${deltaPhi.toFixed(1)} rad`, color: '#0D9488' }]}
            />
            <FmChart
              title="FM Signal s_FM(t) · Freq ∝ m(t)"
              timeArray={fmCompareSim.timeArray}
              series={[{ name: 's_FM(t)', data: fmCompareSim.modulatedArray, color: '#0284C7', strokeWidth: 2.6 }]}
              referenceLines={[
                { value: 1.0, label: '+A_c', color: '#64748B' },
                { value: -1.0, label: '−A_c', color: '#64748B' },
              ]}
              fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
              yLabel="s_FM(t) (V)"
              height={240}
              minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
              playheadNorm={playheadNorm}
              legend={[{ label: `Δf=${pmSim.effectiveDeltaF.toFixed(1)} Hz`, color: '#0284C7' }]}
            />
          </SimGraphsPair>

          <FmChart
            title="Instantaneous Frequency f_i(t): PM (∝ dm/dt) vs FM (∝ m)"
            timeArray={pmSim.timeArray}
            series={[
              { name: 'PM f_i(t)', data: pmSim.instFreqArray, color: '#0D9488', strokeWidth: 2.8 },
              {
                name: 'FM f_i(t)',
                data: fmCompareSim.instFreqArray,
                color: '#7C3AED',
                strokeWidth: 2.4,
                strokeDasharray: '6 4',
              },
            ]}
            referenceLines={[{ value: fc, label: `f_c = ${fc} Hz`, color: '#64748B' }]}
            yLabel="Freq (Hz)"
            wide
            height={235}
            minHeightClass="h-[265px] sm:h-[285px] lg:h-[310px]"
            playheadNorm={playheadNorm}
            legend={[
              { label: 'PM f_i(t) ∝ dm/dt', color: '#0D9488' },
              { label: 'FM f_i(t) ∝ m(t)', color: '#7C3AED', dashed: true },
            ]}
          />
        </SimGraphsColumn>
      );
    }

    return (
      <SimGraphsColumn>
        <SimGraphsPair>
          <FmChart
            title="Message m(t)"
            timeArray={pmSim.timeArray}
            series={[{ name: 'm(t)', data: pmSim.messageArray, color: '#7C3AED', strokeWidth: 2.8 }]}
            yLabel="m(t) (V)"
            legend={[{ label: `${fm.toFixed(1)} Hz`, color: '#7C3AED' }]}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            playheadNorm={playheadNorm}
          />

          <FmChart
            title="Carrier c(t)"
            timeArray={pmSim.timeArray}
            series={[{ name: 'c(t)', data: pmSim.carrierArray, color: '#0284C7', strokeWidth: 2.4 }]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#64748B' },
              { value: -1.0, label: '−A_c', color: '#64748B' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            yLabel="c(t) (V)"
            legend={[{ label: `${fc.toFixed(0)} Hz`, color: '#0284C7' }]}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            playheadNorm={playheadNorm}
          />

          <FmChart
            title="PM Signal s(t)"
            timeArray={pmSim.timeArray}
            series={[{ name: 's(t)', data: pmSim.modulatedArray, color: '#0D9488', strokeWidth: 2.6 }]}
            referenceLines={[
              { value: 1.0, label: '+A_c', color: '#7C3AED' },
              { value: -1.0, label: '−A_c', color: '#7C3AED' },
            ]}
            fixedYRange={{ min: -1.3, max: 1.3, step: 0.65 }}
            yLabel="s(t) (V)"
            legend={[
              { label: 's_PM(t)', color: '#0D9488' },
              { label: '±A_c', color: '#7C3AED', dashed: true },
            ]}
            height={245}
            minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            playheadNorm={playheadNorm}
          />

          {bottomChartMode === 'spectrum' ? (
            <FmSpectrumChart
              title="PM Spectrum & Carson's Rule"
              bwLabel="B_PM"
              lines={pmSpectrum.lines}
              fc={fc}
              fm={fm}
              deltaF={pmSim.effectiveDeltaF}
              carsonBw={pmSpectrum.carsonBw}
              fLow={pmSpectrum.fLow}
              fHigh={pmSpectrum.fHigh}
              width={480}
              height={245}
              minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
            />
          ) : (
            <FmChart
              title="Instantaneous Frequency f_i(t) = f_c + (k_p/2π)·dm/dt"
              timeArray={pmSim.timeArray}
              series={[{ name: 'f_i(t)', data: pmSim.instFreqArray, color: '#0284C7', strokeWidth: 2.8 }]}
              referenceLines={[{ value: fc, label: `f_c = ${fc} Hz`, color: '#64748B' }]}
              yLabel="Freq (Hz)"
              wide={false}
              height={245}
              minHeightClass="h-[285px] sm:h-[310px] lg:h-[335px]"
              playheadNorm={playheadNorm}
              legend={[{ label: 'f_i(t)', color: '#0284C7' }]}
            />
          )}
        </SimGraphsPair>
      </SimGraphsColumn>
    );
  };

  const simulationContent = (
    <div className="w-full flex flex-col gap-4">
      <SimMainRow>
        {renderGraphs()}

        <SimAsidePanel ariaLabel="PM Parameters">
          <AsideSection title="Parameters">
            <div className="space-y-1.5">
              <span className="font-sans text-[12.5px] font-medium text-[#475569] block">
                Message Waveform
              </span>
              <ParamChoiceGrid
                options={PM_INPUT_SHAPES}
                value={shape}
                cols={3}
                ariaLabel="Message waveform shape"
                onChange={(val) => {
                  setSelectedPreset('custom');
                  setShape(val);
                }}
              />
            </div>

            {activeSubTab === 'waveforms' && (
              <div className="space-y-1.5">
                <span className="font-sans text-[12.5px] font-medium text-[#475569] block">
                  Analysis Plot
                </span>
                <ParamChoiceGrid
                  options={PM_BOTTOM_MODES}
                  value={bottomChartMode}
                  cols={2}
                  ariaLabel="Bottom-right analysis plot mode"
                  onChange={setBottomChartMode}
                />
              </div>
            )}

            <ParamSlider
              id="pm-delta-phi"
              label="Phase Dev"
              symbol="Δφ"
              min={FM_LIMITS.deltaPhi.min}
              max={FM_LIMITS.deltaPhi.max}
              step={FM_LIMITS.deltaPhi.step}
              value={deltaPhi}
              displayValue={`${deltaPhi.toFixed(1)} rad`}
              onChange={(val) => {
                setSelectedPreset('custom');
                setDeltaPhi(val);
              }}
            />

            <ParamSlider
              id="pm-msg-freq"
              label="Message Freq"
              symbol="f_m"
              min={FM_LIMITS.fm.min}
              max={FM_LIMITS.fm.max}
              step={FM_LIMITS.fm.step}
              value={fm}
              displayValue={`${fm.toFixed(1)} Hz`}
              onChange={(val) => {
                setSelectedPreset('custom');
                setFm(val);
              }}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection
            isOpen={moreOpen}
            onToggle={() => setMoreOpen((o) => !o)}
            label="More parameters & notes"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="pm-preset-select"
                className="font-sans text-[12.5px] font-medium text-[#475569] block"
              >
                Preset Configuration
              </label>
              <select
                id="pm-preset-select"
                value={selectedPreset}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5 font-sans text-[12.5px] font-medium text-[#0F172A] focus:outline-none focus:border-[#7C3AED] cursor-pointer"
              >
                {PM_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <ParamSlider
              id="pm-carrier-freq"
              label="Carrier Freq"
              symbol="f_c"
              min={FM_LIMITS.fc.min}
              max={FM_LIMITS.fc.max}
              step={FM_LIMITS.fc.step}
              value={fc}
              displayValue={`${fc.toFixed(0)} Hz`}
              onChange={(val) => {
                setSelectedPreset('custom');
                setFc(val);
              }}
            />

            <ParamSlider
              id="pm-msg-amp"
              label="Message Amp"
              symbol="A_m"
              min={FM_LIMITS.Am.min}
              max={FM_LIMITS.Am.max}
              step={FM_LIMITS.Am.step}
              value={Am}
              displayValue={`${Am.toFixed(1)} V`}
              onChange={(val) => {
                setSelectedPreset('custom');
                setAm(val);
              }}
            />

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9]">
              <MetricTile
                label="Sensitivity k_p"
                value={`${pmSim.kp.toFixed(2)} rad/V`}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="Mod Index β_PM"
                value={`${pmSim.beta.toFixed(2)} rad`}
                valueColor="#0D9488"
              />
              <MetricTile
                label="Eff. Δf = f_m·Δφ"
                value={`${pmSim.effectiveDeltaF.toFixed(2)} Hz`}
                valueColor="#0284C7"
              />
              <MetricTile
                label="Carson B_PM"
                value={`${pmSpectrum.carsonBw.toFixed(1)} Hz`}
                valueColor="#7C3AED"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
              <div className="flex items-center justify-between">
                <span className="font-sans text-[12.5px] font-medium text-[#475569]">Key Equations</span>
                <button
                  type="button"
                  onClick={() => setIsTheoryOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] hover:bg-[#EDE9FE] font-sans text-[12px] font-semibold cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Full Theory</span>
                </button>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2 text-[12px] overflow-x-auto space-y-1.5">
                <div dangerouslySetInnerHTML={{ __html: pmEqHtml }} />
                <div dangerouslySetInnerHTML={{ __html: instFreqEqHtml }} />
              </div>
              <p className="font-sans text-[11.5px] text-[#475569] leading-[1.45]">
                In PM, <strong className="text-[#0F172A]">Δf_eff = f_m · Δφ</strong> scales linearly with f_m, whereas FM Δf depends only on A_m.
              </p>
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={explanationData.summary}
        formulaHtml={explanationData.formulaHtml}
        cards={explanationData.cards}
      />

      <FmTheoryModal isOpen={isTheoryOpen} onClose={() => setIsTheoryOpen(false)} mode="PM" />
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 3 · Section 3.2"
      title="Phase Modulation (PM)"
      description="Explore Phase Modulation visually: direct carrier phase shift s(t) = A_c cos[2πf_c t + k_p m(t)], instantaneous frequency f_i(t) ∝ dm/dt, Carson's rule spectrum, and direct comparison with FM."
      topicInlineMeta={topicInlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      subTabs={PM_SUBTABS}
      activeSubTab={activeSubTab}
      onSubTabChange={setActiveSubTab}
      extraSimTabs={[
        {
          id: 'theory',
          label: 'Theory',
          Icon: BookOpen,
          isActive: isTheoryOpen,
          onSelect: () => setIsTheoryOpen(true),
        },
      ]}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="3.2" />}
    />
  );
}
