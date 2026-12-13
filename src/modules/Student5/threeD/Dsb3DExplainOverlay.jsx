import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  HelpCircle,
  RotateCcw,
  Sliders,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import ChartBox from '../../../components/platform/ChartBox.jsx';
import {
  SimMainRow,
  SimGraphsColumn,
  SimAsidePanel,
  AsideSection,
  ParamChoiceGrid,
  ParamSlider,
  PlaybackControlRow,
  MoreParamsSection,
  ExplanationBox,
} from '../../../components/platform/SimulationLayout.jsx';
import Dsb3DViewport, { LIGHT_SIGNAL_STAGES } from './Dsb3DViewport.jsx';
import { SpectrumAnalyzerCanvas } from './Dsb2DAnalyzers.jsx';
import {
  CHALLENGE_QUESTIONS,
  REAL_WORLD_APPS,
  buildAutoLabSummary,
} from './dsb3dCurriculum.js';
import { computeDsb3DSignals } from './dsb3dMath.js';

const DOMAIN_OPTIONS = [
  { id: 'time', label: '3D Time', shortLabel: '3D Time' },
  { id: 'frequency', label: 'Spectrum', shortLabel: 'Spectrum' },
];

export default function Dsb3DExplainOverlay({
  initialParams,
  onClose,
}) {
  // Independent local copy initialized from existing simulation
  const [Am, setAm] = useState(initialParams?.Am ?? 1.0);
  const [fm, setFm] = useState(initialParams?.fm ?? 280);
  const [Ac, setAc] = useState(initialParams?.Ac ?? 1.0);
  const [fc, setFc] = useState(initialParams?.fc ?? 10000);
  const [phiDeg, setPhiDeg] = useState(initialParams?.phiDeg ?? 0);
  const [deltaF, setDeltaF] = useState(0);
  const [waveform, setWaveform] = useState(
    initialParams?.waveform && initialParams.waveform !== 'voice' ? initialParams.waveform : 'sine'
  );
  const [noiseEnabled, setNoiseEnabled] = useState(Boolean(initialParams?.noiseEnabled));
  const [snrDb, setSnrDb] = useState(initialParams?.snrDb ?? 20);

  // Only Time Domain (3D) and Frequency Domain
  const [domain, setDomain] = useState('time'); // 'time' | 'frequency'
  const [visibleStages, setVisibleStages] = useState(['m', 'c', 's', 'r', 'v', 'y']);
  const [selectedStage, setSelectedStage] = useState('s');
  const [layerMode, setLayerMode] = useState('flow'); // 'pair' | 'flow'
  const [showLabels, setShowLabels] = useState(true);

  // Playback & Camera
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [animTime, setAnimTime] = useState(0);
  const [cursorNorm, setCursorNorm] = useState(0.25);
  const [cameraCommand, setCameraCommand] = useState(null);

  // Right Workbench: Controls | Challenge | App / Sum
  const [rightTab, setRightTab] = useState('controls'); // 'controls' | 'challenge' | 'appsum'
  const [moreOpen, setMoreOpen] = useState(false);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [scoreCount, setScoreCount] = useState({ correct: 0, attempted: 0 });

  const lastTickRef = useRef(null);

  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null;
      return undefined;
    }
    let rafId = 0;
    const tick = (now) => {
      const dt = lastTickRef.current !== null ? (now - lastTickRef.current) / 1000 : 0;
      lastTickRef.current = now;
      if (dt > 0) {
        const clamped = Math.min(dt, 0.05) * playbackSpeed;
        setAnimTime((prev) => prev + clamped);
        setCursorNorm((prev) => (prev + clamped * 0.14) % 1);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed]);

  const simData = useMemo(
    () =>
      computeDsb3DSignals({
        Am,
        fm,
        Ac,
        fc,
        phiDeg,
        deltaF,
        waveform,
        noiseEnabled,
        snrDb,
        lpfCutoff: 2800,
        lpfOrder: 6,
        animTime,
        activeModule: deltaF !== 0 ? 'M12' : 'M5',
      }),
    [Am, fm, Ac, fc, phiDeg, deltaF, waveform, noiseEnabled, snrDb, animTime]
  );

  const handleLayerModeChange = (mode) => {
    setLayerMode(mode);
    if (mode === 'pair') {
      setVisibleStages(['m', 'y']);
      setSelectedStage('y');
      setCameraCommand({ type: 'preset', value: 'overview', ts: Date.now() });
    } else {
      setVisibleStages(['m', 'c', 's', 'r', 'v', 'y']);
    }
  };

  const toggleStageLayer = (key) => {
    setVisibleStages((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const handleResetAll = () => {
    setAm(initialParams?.Am ?? 1.0);
    setFm(initialParams?.fm ?? 280);
    setAc(initialParams?.Ac ?? 1.0);
    setFc(initialParams?.fc ?? 10000);
    setWaveform(
      initialParams?.waveform && initialParams.waveform !== 'voice' ? initialParams.waveform : 'sine'
    );
    setPhiDeg(0);
    setDeltaF(0);
    setNoiseEnabled(false);
    setSnrDb(20);
    setAnimTime(0);
    setCursorNorm(0.25);
  };

  const applyParamPatch = (patch) => {
    if (!patch) return;
    if (typeof patch.Am === 'number') setAm(patch.Am);
    if (typeof patch.fm === 'number') setFm(patch.fm);
    if (typeof patch.Ac === 'number') setAc(patch.Ac);
    if (typeof patch.fc === 'number') setFc(patch.fc);
    if (typeof patch.phiDeg === 'number') setPhiDeg(patch.phiDeg);
    if (typeof patch.deltaF === 'number') setDeltaF(patch.deltaF);
    if (typeof patch.noiseEnabled === 'boolean') setNoiseEnabled(patch.noiseEnabled);
    if (typeof patch.snrDb === 'number') setSnrDb(patch.snrDb);
    if (patch.waveform) setWaveform(patch.waveform);
  };

  const stageMeta = LIGHT_SIGNAL_STAGES.find((s) => s.key === selectedStage) || LIGHT_SIGNAL_STAGES[2];
  const cursorSampleIdx = Math.min(
    simData.numPoints - 1,
    Math.max(0, Math.round(cursorNorm * (simData.numPoints - 1)))
  );
  const stageArrayMap = {
    m: simData.mValues,
    c: simData.cValues,
    s: simData.sValues,
    r: simData.rValues,
    v: simData.vRawValues,
    y: simData.mRecValues,
  };
  const stageInstantAmp = stageArrayMap[selectedStage]?.[cursorSampleIdx] ?? 0;
  const msgCursorAmp = simData.mValues[cursorSampleIdx] ?? 0;
  const cursorPhaseState =
    Math.abs(msgCursorAmp) < 0.025
      ? 'suppressed'
      : msgCursorAmp >= 0
      ? 'in-phase'
      : 'reversed';
  const stageCursorTimeMs = (simData.tValues[cursorSampleIdx] || 0) * 1000;
  const stageFreqHz =
    selectedStage === 'm' || selectedStage === 'y'
      ? simData.effFm
      : selectedStage === 'v'
      ? fc + deltaF
      : fc;

  const basebandEqHtml = useMemo(
    () => katex.renderToString('m(t) = A_m \\cos(2\\pi f_m t)', { throwOnError: false }),
    []
  );
  const modulationEqHtml = useMemo(
    () =>
      katex.renderToString(
        's(t) = A_c\\,m(t)\\cos(2\\pi f_c t), \\qquad m(t) < 0 \\Rightarrow 180^\\circ \\text{ Phase Reversal}',
        { throwOnError: false }
      ),
    []
  );

  const currentQuestion = CHALLENGE_QUESTIONS[challengeIdx];
  const challengeEqHtml = useMemo(
    () =>
      currentQuestion
        ? katex.renderToString(currentQuestion.equation, { throwOnError: false })
        : '',
    [currentQuestion]
  );

  const labSummary = useMemo(
    () =>
      buildAutoLabSummary(
        { Am, fm, Ac, fc, phiDeg, deltaF, noiseEnabled, snrDb, lpfCutoff: 2800, waveform },
        simData,
        4
      ),
    [Am, fm, Ac, fc, phiDeg, deltaF, noiseEnabled, snrDb, waveform, simData]
  );

  return (
    <div className="w-full flex flex-col gap-4 text-[#0F172A]">
      <SimMainRow>
        <SimGraphsColumn>
          <ChartBox
            title={domain === 'time' ? '3D DSB-SC Signal Flow' : 'Spectrum Analyzer'}
            minHeightClass={
              domain === 'frequency'
                ? 'h-[390px] sm:h-[445px] lg:h-[485px]'
                : 'h-[380px] sm:h-[435px] lg:h-[485px]'
            }
            onCustomZoomIn={
              domain === 'time'
                ? () => setCameraCommand({ type: 'zoom', value: 0.82, ts: Date.now() })
                : undefined
            }
            onCustomZoomOut={
              domain === 'time'
                ? () => setCameraCommand({ type: 'zoom', value: 1.22, ts: Date.now() })
                : undefined
            }
            headerMeta={
              <span className="font-mono text-[12px] font-medium text-[#475569] tabular-nums">
                {stageMeta.shortLabel} · {stageInstantAmp.toFixed(2)} V · {simData.diagnostics.overallStatus}
              </span>
            }
          >
            {domain === 'time' ? (
              <div className="relative w-full h-full flex-1 min-h-0 plot-stage-light">
                <Dsb3DViewport
                  simData={simData}
                  visibleStages={visibleStages}
                  selectedStage={selectedStage}
                  onSelectStage={setSelectedStage}
                  showLabels={showLabels}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  cursorNorm={cursorNorm}
                  cameraCommand={cameraCommand}
                  phiDeg={phiDeg}
                  deltaF={deltaF}
                  animTime={animTime}
                />
              </div>
            ) : (
              <div className="w-full h-full flex-1 min-h-0">
                <SpectrumAnalyzerCanvas
                  simData={simData}
                  fc={fc}
                  fm={fm}
                  Am={Am}
                  Ac={Ac}
                  noiseEnabled={noiseEnabled}
                  snrDb={snrDb}
                />
              </div>
            )}
          </ChartBox>
        </SimGraphsColumn>

        <SimAsidePanel ariaLabel="3D DSB-SC Controls">
          <AsideSection title="3D Lab Parameters">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] text-[#0F172A] font-sans text-[12px] font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>2D View</span>
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] text-[#475569] hover:text-[#6D28D9] font-sans text-[12px] font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <ParamChoiceGrid
              options={DOMAIN_OPTIONS}
              value={domain}
              cols={2}
              ariaLabel="3D or Spectrum view"
              onChange={setDomain}
            />

            <ParamSlider
              id="dsb3d-cursor"
              label="Time Cursor"
              min={0}
              max={1}
              step={0.01}
              value={cursorNorm}
              displayValue={`${stageCursorTimeMs.toFixed(2)} ms`}
              onChange={(v) => {
                setIsPlaying(false);
                setCursorNorm(v);
              }}
            />

            <ParamSlider
              id="dsb3d-phi"
              label="Phase Offset"
              symbol="φ"
              min={-180}
              max={180}
              step={5}
              value={phiDeg}
              displayValue={`${phiDeg}°`}
              onChange={setPhiDeg}
            />

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              speed={playbackSpeed}
              onSpeedChange={setPlaybackSpeed}
              speedOptions={[0.5, 1, 2]}
            />
          </AsideSection>

          <MoreParamsSection
            isOpen={moreOpen}
            onToggle={() => setMoreOpen((o) => !o)}
            label="Stage Inspector & Quiz"
          >
            <div className="grid grid-cols-3 bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] font-sans text-[11.5px] font-semibold gap-1">
              <button
                type="button"
                onClick={() => setRightTab('controls')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  rightTab === 'controls'
                    ? 'bg-[#FFFFFF] text-[#7C3AED] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Sliders className="w-3 h-3" />
                <span>Controls</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('challenge')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  rightTab === 'challenge'
                    ? 'bg-[#FFFFFF] text-[#7C3AED] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <HelpCircle className="w-3 h-3" />
                <span>Quiz</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('appsum')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  rightTab === 'appsum'
                    ? 'bg-[#FFFFFF] text-[#7C3AED] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Compass className="w-3 h-3" />
                <span>Summary</span>
              </button>
            </div>

            {rightTab === 'controls' && (
              <div className="space-y-3">
                {/* Stage Inspector */}
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 text-[12px] space-y-1.5 text-[#334155]">
                  <div className="flex items-center justify-between">
                    <span className="font-title font-semibold" style={{ color: stageMeta.colorHex }}>
                      {stageMeta.name}
                    </span>
                    <span className="font-mono text-[#475569] tabular-nums">
                      Stage {stageMeta.stageIndex + 1}/6
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#0F172A] bg-[#FFFFFF] border border-[#E2E8F0] rounded px-2 py-1 overflow-x-auto">
                    {stageMeta.equation}
                  </div>
                  <div
                    className={`font-mono font-medium px-2 py-0.5 rounded border text-[11px] ${
                      cursorPhaseState === 'reversed'
                        ? 'bg-[#FDF2F8] border-[#FBCFE8] text-[#9D174D]'
                        : cursorPhaseState === 'suppressed'
                        ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                        : 'bg-[#FFF7ED] border-[#FED7AA] text-[#9A3412]'
                    }`}
                  >
                    {cursorPhaseState === 'reversed'
                      ? '180° Phase Reversed (m < 0)'
                      : cursorPhaseState === 'suppressed'
                      ? 'Carrier Suppressed (m ≈ 0)'
                      : '0° In-Phase (m > 0)'}
                  </div>
                  <div className="grid grid-cols-2 gap-1 font-mono text-[11px] tabular-nums text-[#475569]">
                    <div>t: <span className="text-[#7C3AED] font-medium">{stageCursorTimeMs.toFixed(2)} ms</span></div>
                    <div>Amp: <span className="text-[#7C3AED] font-medium">{stageInstantAmp.toFixed(3)} V</span></div>
                    <div>Freq: <span className="text-[#7C3AED] font-medium">{stageFreqHz.toLocaleString()} Hz</span></div>
                    <div>Flips: <span className="text-[#9D174D] font-medium">{simData.phaseReversal.zeroCrossings}</span></div>
                  </div>
                </div>

                {/* Layer & Camera Controls */}
                <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'pair', label: 'Compare m & m_rec' },
                      { id: 'flow', label: 'All Stages' },
                    ].map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => handleLayerModeChange(lm.id)}
                        className={`px-2 py-1 rounded-lg font-sans text-[11.5px] font-semibold border cursor-pointer transition-colors ${
                          layerMode === lm.id
                            ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9]'
                            : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {lm.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {LIGHT_SIGNAL_STAGES.map((st) => {
                      const active = visibleStages.includes(st.key);
                      return (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => {
                            toggleStageLayer(st.key);
                            setSelectedStage(st.key);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11.5px] font-mono border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9] font-semibold'
                              : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {st.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  {domain === 'time' && (
                    <div className="flex flex-wrap items-center gap-1">
                      {['overview', 'modulation', 'demod', 'side'].map((camKey) => (
                        <button
                          key={camKey}
                          type="button"
                          onClick={() =>
                            setCameraCommand({ type: 'preset', value: camKey, ts: Date.now() })
                          }
                          className="px-2 py-1 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[11.5px] font-medium capitalize text-[#0F172A] hover:bg-[#F5F3FF] cursor-pointer"
                        >
                          {camKey}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setCameraCommand({ type: 'zoom', value: 0.82, ts: Date.now() })}
                        className="p-1.5 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F5F3FF] cursor-pointer"
                        aria-label="Zoom In"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCameraCommand({ type: 'zoom', value: 1.22, ts: Date.now() })}
                        className="p-1.5 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F5F3FF] cursor-pointer"
                        aria-label="Zoom Out"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnimTime(0);
                          setCursorNorm(0);
                        }}
                        className="p-1.5 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F5F3FF] cursor-pointer"
                        aria-label="Restart animation"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLabels((v) => !v)}
                        className="px-2 py-1 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[11.5px] font-medium text-[#0F172A] hover:bg-[#F5F3FF] cursor-pointer"
                      >
                        {showLabels ? 'Labels On' : 'Labels Off'}
                      </button>
                    </div>
                  )}
                </div>

                <ParamChoiceGrid
                  options={[
                    { id: 'sine', label: 'Sine', shortLabel: 'Sine' },
                    { id: 'triangle', label: 'Triangle', shortLabel: 'Tri' },
                    { id: 'square', label: 'Square', shortLabel: 'Square' },
                  ]}
                  value={waveform}
                  cols={3}
                  ariaLabel="3D Waveform shape"
                  onChange={setWaveform}
                />

                <ParamSlider
                  id="dsb3d-am"
                  label="Message Amp"
                  symbol="A_m"
                  min={0.2}
                  max={2.2}
                  step={0.05}
                  value={Am}
                  displayValue={`${Am.toFixed(2)} V`}
                  onChange={setAm}
                />
                <ParamSlider
                  id="dsb3d-fm"
                  label="Message Freq"
                  symbol="f_m"
                  min={100}
                  max={2500}
                  step={20}
                  value={fm}
                  displayValue={`${fm} Hz`}
                  onChange={setFm}
                />
                <ParamSlider
                  id="dsb3d-ac"
                  label="Carrier Amp"
                  symbol="A_c"
                  min={0.3}
                  max={2.2}
                  step={0.05}
                  value={Ac}
                  displayValue={`${Ac.toFixed(2)} V`}
                  onChange={setAc}
                />
                <ParamSlider
                  id="dsb3d-fc"
                  label="Carrier Freq"
                  symbol="f_c"
                  min={5000}
                  max={50000}
                  step={1000}
                  value={fc}
                  displayValue={`${(fc / 1000).toFixed(1)} kHz`}
                  onChange={setFc}
                />
                <ParamSlider
                  id="dsb3d-df"
                  label="Freq Drift"
                  symbol="Δf"
                  min={-200}
                  max={200}
                  step={5}
                  value={deltaF}
                  displayValue={`${deltaF > 0 ? `+${deltaF}` : deltaF} Hz`}
                  onChange={setDeltaF}
                />

                <label className="flex items-center justify-between font-sans text-[12.5px] font-medium text-[#475569] cursor-pointer pt-1">
                  <span>Channel Noise (AWGN)</span>
                  <input
                    type="checkbox"
                    checked={noiseEnabled}
                    onChange={(e) => setNoiseEnabled(e.target.checked)}
                    className="accent-[#7C3AED] w-4 h-4 cursor-pointer"
                  />
                </label>
                {noiseEnabled && (
                  <ParamSlider
                    id="dsb3d-snr"
                    label="Channel SNR"
                    min={0}
                    max={35}
                    step={1}
                    value={snrDb}
                    displayValue={`${snrDb} dB`}
                    onChange={setSnrDb}
                  />
                )}
              </div>
            )}

            {rightTab === 'challenge' && currentQuestion && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
                  <span className="text-[#334155] font-medium">
                    {currentQuestion.difficulty} · Q{challengeIdx + 1}/{CHALLENGE_QUESTIONS.length}
                  </span>
                  <span className="text-[#0D9488] font-semibold">
                    Score: {scoreCount.correct}/{scoreCount.attempted}
                  </span>
                </div>
                <p className="font-sans text-[13px] font-medium text-[#0F172A] leading-[1.45]">
                  {currentQuestion.question}
                </p>
                <div className="space-y-1.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const picked = selectedOption === idx;
                    const isRight = idx === currentQuestion.correctIndex;
                    const revealed = selectedOption !== null;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={revealed}
                        onClick={() => {
                          setSelectedOption(idx);
                          setScoreCount((prev) => ({
                            correct: prev.correct + (isRight ? 1 : 0),
                            attempted: prev.attempted + 1,
                          }));
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl font-sans text-[12px] font-medium border transition-colors cursor-pointer ${
                          !revealed
                            ? 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0F172A] hover:border-[#7C3AED]'
                            : isRight
                            ? 'bg-[#DCFCE7] border-[#16A34A] text-[#15803D]'
                            : picked
                            ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedOption !== null && (
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 space-y-2 text-[12px]">
                    <div className="flex items-center gap-1.5 font-sans font-semibold text-[#0D9488]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{selectedOption === currentQuestion.correctIndex ? 'Correct!' : 'See Explanation'}</span>
                    </div>
                    <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-lg px-2 py-1 text-[#0F172A] overflow-x-auto" dangerouslySetInnerHTML={{ __html: challengeEqHtml }} />
                    <p className="font-sans text-[12px] text-[#475569] leading-[1.45]">{currentQuestion.explanation}</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (currentQuestion.demoAction) {
                          setDomain(currentQuestion.demoAction.domain);
                          applyParamPatch(currentQuestion.demoAction.patch);
                        }
                      }}
                      className="w-full py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[12px] font-semibold cursor-pointer"
                    >
                      Show in 3D / Spectrum View
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOption(null);
                      setChallengeIdx((i) => (i + 1) % CHALLENGE_QUESTIONS.length);
                    }}
                    className="flex-1 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[12px] font-semibold text-[#0F172A] hover:bg-[#F5F3FF] cursor-pointer"
                  >
                    Next Question
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOption(null);
                      setChallengeIdx(0);
                      setScoreCount({ correct: 0, attempted: 0 });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] font-sans text-[12px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}

            {rightTab === 'appsum' && (
              <div className="space-y-2.5">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 space-y-1.5">
                  <div className="font-sans text-[12.5px] font-semibold text-[#334155]">Baseband &amp; Modulation</div>
                  <div className="overflow-x-auto text-[11.5px]" dangerouslySetInnerHTML={{ __html: basebandEqHtml }} />
                  <div className="overflow-x-auto text-[11.5px]" dangerouslySetInnerHTML={{ __html: modulationEqHtml }} />
                </div>
                <div className="space-y-1.5">
                  <div className="font-sans text-[12.5px] font-semibold text-[#334155]">Real-World Applications</div>
                  {REAL_WORLD_APPS.map((app) => (
                    <div key={app.title} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2 text-[11.5px] space-y-0.5">
                      <div className="font-sans font-semibold text-[#0F172A]">{app.title}</div>
                      <div className="font-mono font-medium text-[#7C3AED]">{app.domain}</div>
                      <div className="font-sans text-[#475569] leading-[1.4]">{app.role}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={
          labSummary.takeaways[0] ||
          `3D signal flow tracks DSB-SC modulation from baseband m(t) to coherent demodulated output y(t) with ${simData.phaseReversal.zeroCrossings} phase reversals.`
        }
        formulaHtml={modulationEqHtml}
        cards={[
          {
            title: 'Selected Stage',
            text: `${stageMeta.name}: ${stageInstantAmp.toFixed(3)} V at t = ${stageCursorTimeMs.toFixed(2)} ms (${stageFreqHz.toLocaleString()} Hz).`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Coherent Phase State',
            text:
              cursorPhaseState === 'reversed'
                ? 'm(t) < 0 produces a 180° carrier phase inversion across zero-crossings.'
                : cursorPhaseState === 'suppressed'
                ? 'm(t) ≈ 0 suppresses the RF carrier envelope completely.'
                : 'm(t) > 0 keeps the RF envelope in 0° phase with the local oscillator.',
            dotColor: '#0D9488',
          },
          {
            title: 'Carrier Sync Status',
            text: `Phase offset φ = ${phiDeg}°, frequency drift Δf = ${deltaF} Hz (${simData.diagnostics.overallStatus}).`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );
}


