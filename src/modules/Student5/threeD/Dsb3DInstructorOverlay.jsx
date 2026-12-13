import React, { useEffect, useMemo, useState } from 'react';
import katex from 'katex';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  GraduationCap,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { computeDsb3DSignals } from './dsb3dMath.js';
import {
  CHALLENGE_QUESTIONS,
  CURRICULUM_MODULES,
  REAL_WORLD_APPS,
  SIGNAL_STAGES,
  buildAutoLabSummary,
} from './dsb3dCurriculum.js';
import Dsb3DInstructorViewport from './Dsb3DInstructorViewport.jsx';
import {
  AnimatedDerivationPanel,
  DarkSpectrumAnalyzerCanvas,
  EnvelopeInversionPanel,
  LpfAnalyzerPanel,
  PowerAnalysisPanel,
} from './Dsb2DDarkAnalyzers.jsx';

const INSTRUCTOR_FIELDS = [
  { key: 'definition', label: '1. Definition' },
  { key: 'physicalMeaning', label: '2. Physical Meaning' },
  { key: 'equation', label: '3. Core Equation' },
  { key: 'parameters', label: '4. Parameters' },
  { key: 'derivationSteps', label: '5. Derivation Insight' },
  { key: 'graphObservation', label: '6. What to Observe on Graph' },
  { key: 'whyItHappens', label: '7. Why It Happens' },
  { key: 'engineeringImportance', label: '8. Engineering Importance' },
  { key: 'realApplication', label: '9. Real Application' },
  { key: 'commonMistakes', label: '10. Common Mistakes' },
  { key: 'examQuestion', label: '11. Senior Exam Question' },
  { key: 'examAnswerReasoning', label: '12. Exam Answer & Reasoning' },
];

const MODULE_GROUPS = [
  'Baseband & Modulation',
  'Spectrum & Power',
  'Demodulation & Sync',
  'Channel, LPF & Diagnostics',
];

export default function Dsb3DInstructorOverlay({ initialParams, onClose }) {
  // Simulation Parameters (seeded from live 2D simulator state)
  const [Am, setAm] = useState(initialParams?.Am ?? 1.0);
  const [fm, setFm] = useState(initialParams?.fm ?? 280);
  const [thetaMDeg, setThetaMDeg] = useState(0);
  const [Ac, setAc] = useState(initialParams?.Ac ?? 1.0);
  const [fc, setFc] = useState(initialParams?.fc ?? 10000);
  const [phiDeg, setPhiDeg] = useState(initialParams?.phiDeg ?? 0);
  const [deltaF, setDeltaF] = useState(0);
  const [waveform, setWaveform] = useState(initialParams?.waveform ?? 'sine');
  const [noiseEnabled, setNoiseEnabled] = useState(initialParams?.noiseEnabled ?? false);
  const [snrDb, setSnrDb] = useState(initialParams?.snrDb ?? 20);
  const [lpfCutoff, setLpfCutoff] = useState(2800);
  const [lpfOrder, setLpfOrder] = useState(6);

  // Module & View State
  const [activeModuleId, setActiveModuleId] = useState('M5');
  const [visitedModules, setVisitedModules] = useState(() => new Set(['M5']));
  const [domain, setDomain] = useState('time');
  const [rightTab, setRightTab] = useState('instructor');

  // 3D Viewport & Playback Controls
  const [visibleStages, setVisibleStages] = useState(['m', 'c', 's', 'r', 'v', 'y']);
  const [selectedStage, setSelectedStage] = useState('s');
  const [showLabels, setShowLabels] = useState(true);
  const [showEquations, setShowEquations] = useState(true);
  const [guidedMode, setGuidedMode] = useState(false);
  const [guidedStepIdx, setGuidedStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [animTime, setAnimTime] = useState(0);
  const [cursorNorm, setCursorNorm] = useState(0.28);
  const [cameraCommand, setCameraCommand] = useState(null);

  // Contextual sub-labs
  const [derivationStepIdx, setDerivationStepIdx] = useState(0);
  const [openInstructorKeys, setOpenInstructorKeys] = useState(
    () => new Set(['definition', 'physicalMeaning', 'graphObservation', 'whyItHappens'])
  );
  const [diagAuditReport, setDiagAuditReport] = useState(null);
  const [showDiagDetail, setShowDiagDetail] = useState(false);

  // Challenge state
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [challengeScore, setChallengeScore] = useState({ correct: 0, answered: 0 });

  const activeModule = useMemo(
    () => CURRICULUM_MODULES.find((m) => m.id === activeModuleId) || CURRICULUM_MODULES[4],
    [activeModuleId]
  );

  // Animation loop
  useEffect(() => {
    if (!isPlaying) return undefined;
    let rafId = 0;
    let prev = performance.now();
    const tick = (now) => {
      const dtSec = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      setAnimTime((t) => t + dtSec * playbackSpeed);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed]);

  // Compute live DSP signals
  const simData = useMemo(
    () =>
      computeDsb3DSignals({
        Am,
        fm,
        thetaMDeg,
        Ac,
        fc,
        thetaCDeg: 0,
        phiDeg,
        deltaF,
        waveform,
        noiseEnabled,
        snrDb,
        lpfCutoff,
        lpfOrder,
        animTime,
        voiceData: initialParams?.voiceData || null,
        voiceTime: (initialParams?.voiceTime ?? 0) + animTime,
        activeModule: activeModuleId,
      }),
    [
      Am,
      fm,
      thetaMDeg,
      Ac,
      fc,
      phiDeg,
      deltaF,
      waveform,
      noiseEnabled,
      snrDb,
      lpfCutoff,
      lpfOrder,
      animTime,
      initialParams?.voiceData,
      initialParams?.voiceTime,
      activeModuleId,
    ]
  );

  const selectModule = (modId) => {
    const mod = CURRICULUM_MODULES.find((m) => m.id === modId);
    if (!mod) return;
    setActiveModuleId(modId);
    setVisitedModules((prev) => new Set(prev).add(modId));
    setVisibleStages(mod.defaultLayers);
    setDomain(mod.defaultDomain);
    setGuidedStepIdx(0);
    setSelectedStage(mod.defaultLayers[mod.defaultLayers.length - 1] || 's');
    setCameraCommand({ type: 'preset', value: mod.cameraPreset || 'overview', ts: Date.now() });
    if (modId === 'M15') {
      setRightTab('diagnostics');
    }
  };

  const resetIdealSync = () => {
    setPhiDeg(0);
    setDeltaF(0);
    setNoiseEnabled(false);
    setSnrDb(20);
    setLpfCutoff(2800);
    setLpfOrder(6);
  };

  const restartWholeLab = () => {
    setAm(initialParams?.Am ?? 1.0);
    setFm(initialParams?.fm ?? 280);
    setThetaMDeg(0);
    setAc(initialParams?.Ac ?? 1.0);
    setFc(initialParams?.fc ?? 10000);
    setWaveform(initialParams?.waveform ?? 'sine');
    resetIdealSync();
    setAnimTime(0);
    setGuidedStepIdx(0);
    setDerivationStepIdx(0);
    selectModule('M1');
  };

  const toggleStageVisibility = (stageKey) => {
    setVisibleStages((prev) => {
      if (prev.includes(stageKey)) {
        return prev.length > 1 ? prev.filter((k) => k !== stageKey) : prev;
      }
      return [...prev, stageKey];
    });
  };

  const applyLayerMode = (mode) => {
    if (mode === 'one') {
      const target = selectedStage || 's';
      setVisibleStages([target]);
    } else if (mode === 'two') {
      setVisibleStages(['m', 'y']);
    } else {
      setVisibleStages(['m', 'c', 's', 'r', 'v', 'y']);
    }
  };

  const handleSelectLpfPreset = (preset) => {
    if (preset === 'low') {
      setLpfCutoff(150);
    } else if (preset === 'proper') {
      setLpfCutoff(Math.max(800, Math.min(4500, Math.round(fm * 4))));
    } else {
      setLpfCutoff(11000);
    }
  };

  const toggleInstructorKey = (key) => {
    setOpenInstructorKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const startTeachStepByStep = () => {
    setGuidedMode(true);
    setGuidedStepIdx(0);
    setIsPlaying(true);
    const firstStep = activeModule.guidedSteps?.[0];
    if (firstStep?.highlightStage && !visibleStages.includes(firstStep.highlightStage)) {
      setVisibleStages((prev) => [...prev, firstStep.highlightStage]);
    }
  };

  const stepGuided = (dir) => {
    const steps = activeModule.guidedSteps || [];
    if (!steps.length) return;
    const nextIdx = Math.max(0, Math.min(steps.length - 1, guidedStepIdx + dir));
    setGuidedStepIdx(nextIdx);
    const st = steps[nextIdx];
    if (st?.highlightStage) {
      setSelectedStage(st.highlightStage);
      if (!visibleStages.includes(st.highlightStage)) {
        setVisibleStages((prev) => [...prev, st.highlightStage]);
      }
    }
  };

  const runDiagnosticAudit = () => {
    setDiagAuditReport({
      timestamp: new Date().toLocaleTimeString(),
      ...simData.diagnostics,
    });
  };

  const handleChallengeSelect = (optIdx) => {
    if (selectedChoice !== null) return;
    setSelectedChoice(optIdx);
    const q = CHALLENGE_QUESTIONS[challengeIdx];
    setChallengeScore((prev) => ({
      correct: prev.correct + (optIdx === q.correctIndex ? 1 : 0),
      answered: prev.answered + 1,
    }));
  };

  const triggerChallengeDemo = (q) => {
    if (!q?.demoAction) return;
    const { moduleId, domain: dom, patch } = q.demoAction;
    if (patch.Am !== undefined) setAm(patch.Am);
    if (patch.fm !== undefined) setFm(patch.fm);
    if (patch.fc !== undefined) setFc(patch.fc);
    if (patch.Ac !== undefined) setAc(patch.Ac);
    if (patch.phiDeg !== undefined) setPhiDeg(patch.phiDeg);
    if (patch.deltaF !== undefined) setDeltaF(patch.deltaF);
    if (patch.noiseEnabled !== undefined) setNoiseEnabled(patch.noiseEnabled);
    if (patch.snrDb !== undefined) setSnrDb(patch.snrDb);
    if (patch.lpfCutoff !== undefined) setLpfCutoff(patch.lpfCutoff);
    if (patch.waveform !== undefined) setWaveform(patch.waveform);
    selectModule(moduleId);
    if (dom) setDomain(dom);
    setIsPlaying(true);
  };

  // Stage HUD calculations
  const activeStageMeta =
    SIGNAL_STAGES.find((s) => s.key === selectedStage) || SIGNAL_STAGES[2];
  const cursorSampleIdx = Math.min(
    simData.numPoints - 1,
    Math.max(0, Math.round(cursorNorm * (simData.numPoints - 1)))
  );
  const stageSampleArray =
    selectedStage === 'm'
      ? simData.mValues
      : selectedStage === 'c'
      ? simData.cValues
      : selectedStage === 's'
      ? simData.sValues
      : selectedStage === 'r'
      ? simData.rValues
      : selectedStage === 'v'
      ? simData.vScaledValues
      : simData.mRecValues;
  const cursorAmp = stageSampleArray?.[cursorSampleIdx] ?? 0;
  const cursorTimeMs = (simData.tValues?.[cursorSampleIdx] ?? 0) * 1000;
  const stageFreqSummary =
    selectedStage === 'm' || selectedStage === 'y'
      ? `${simData.effFm} Hz`
      : selectedStage === 'c'
      ? `${(fc / 1000).toFixed(1)} kHz`
      : selectedStage === 's' || selectedStage === 'r'
      ? `${((fc - simData.effFm) / 1000).toFixed(2)}–${((fc + simData.effFm) / 1000).toFixed(2)} kHz`
      : `Baseband + 2f_c (${((2 * fc) / 1000).toFixed(1)} kHz)`;

  const activeEqHtml = useMemo(
    () => katex.renderToString(activeModule.equationLatex, { throwOnError: false, displayMode: false }),
    [activeModule.equationLatex]
  );

  const labSummary = useMemo(
    () =>
      buildAutoLabSummary(
        { Am, fm, Ac, fc, phiDeg, deltaF, noiseEnabled, snrDb, lpfCutoff, waveform },
        simData,
        visitedModules.size
      ),
    [Am, fm, Ac, fc, phiDeg, deltaF, noiseEnabled, snrDb, lpfCutoff, waveform, simData, visitedModules.size]
  );

  const currentGuidedStep = activeModule.guidedSteps?.[guidedStepIdx] || null;
  const highlightStage = guidedMode ? currentGuidedStep?.highlightStage || null : null;
  const currentChallenge = CHALLENGE_QUESTIONS[challengeIdx] || CHALLENGE_QUESTIONS[0];

  const { diagnostics } = simData;

  return (
    <div className="fixed inset-0 z-50 bg-[#050B16] text-slate-100 flex flex-col overflow-hidden">
      {/* Top Laboratory Header */}
      <header className="shrink-0 bg-[#081224] border-b border-cyan-500/25 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-cyan-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold tracking-wide text-white truncate">
                3D EXPLAIN &amp; ENGINEERING INSTRUCTOR
              </h1>
              <span className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 font-mono text-[11px] text-violet-200">
                Module {activeModule.number} / 15 · {activeModule.id}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[11px] border ${
                  diagnostics.isSynchronized
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                }`}
              >
                {diagnostics.isSynchronized ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <AlertTriangle className="w-3 h-3" />
                )}
                {diagnostics.overallStatus}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{activeModule.title}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Domain Switch */}
          <div className="inline-flex bg-[#050B16] p-0.5 rounded border border-slate-700">
            <button
              type="button"
              onClick={() => setDomain('time')}
              className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                domain === 'time'
                  ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              TIME DOMAIN (3D)
            </button>
            <button
              type="button"
              onClick={() => setDomain('frequency')}
              className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors ${
                domain === 'frequency'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              FREQUENCY DOMAIN
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
              showLabels
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                : 'bg-[#0B172B] border-slate-700 text-slate-400'
            }`}
          >
            Labels {showLabels ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setShowEquations((v) => !v)}
            className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
              showEquations
                ? 'bg-violet-500/15 border-violet-400/40 text-violet-200'
                : 'bg-[#0B172B] border-slate-700 text-slate-400'
            }`}
          >
            Equations {showEquations ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setGuidedMode((v) => !v)}
            className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
              guidedMode
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-[#0B172B] border-slate-700 text-slate-400'
            }`}
          >
            Guided {guidedMode ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-100 text-xs font-semibold cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>EXIT / BACK TO SIMULATION</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Laboratory Body */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        {/* LEFT RAIL: 15-Module Curriculum + Signal & Channel Controls */}
        <aside className="lg:w-80 shrink-0 bg-[#081224] border-b lg:border-b-0 lg:border-r border-cyan-500/20 overflow-y-auto p-3 space-y-4">
          {/* Curriculum List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono tracking-wider text-cyan-300 font-semibold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                15-Module Curriculum ({visitedModules.size}/15)
              </span>
              <button
                type="button"
                onClick={resetIdealSync}
                className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono hover:bg-emerald-500/25 cursor-pointer"
              >
                IDEAL SYNC
              </button>
            </div>

            {MODULE_GROUPS.map((group) => (
              <div key={group} className="space-y-1">
                <div className="text-[10px] font-mono tracking-wider text-slate-400 px-1 pt-1">
                  {group}
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {CURRICULUM_MODULES.filter((m) => m.group === group).map((mod) => {
                    const isActive = mod.id === activeModuleId;
                    const isVisited = visitedModules.has(mod.id);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => selectModule(mod.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-cyan-500/20 border-cyan-400 text-white'
                            : 'bg-[#0B172B] border-slate-800 text-slate-300 hover:border-cyan-500/40'
                        }`}
                      >
                        <span className="truncate">
                          <span className="font-mono text-cyan-300 mr-1.5">{mod.id}</span>
                          {mod.shortTitle}
                        </span>
                        {isVisited && (
                          <span className="text-[10px] font-mono text-emerald-400 shrink-0">✓</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Signal Parameters */}
          <div className="bg-[#060E1E] border border-slate-800 rounded-lg p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono tracking-wider text-cyan-300 font-semibold flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                TX &amp; Baseband Controls
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {['sine', 'triangle', 'square', 'voice'].map((wf) => {
                const disabled = wf === 'voice' && !initialParams?.voiceData;
                return (
                  <button
                    key={wf}
                    type="button"
                    disabled={disabled}
                    onClick={() => setWaveform(wf)}
                    className={`py-1 rounded text-[11px] font-mono border capitalize cursor-pointer disabled:opacity-35 ${
                      waveform === wf
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-[#0B172B] border-slate-700 text-slate-300'
                    }`}
                  >
                    {wf}
                  </button>
                );
              })}
            </div>

            <SliderField
              label="Message Amplitude A_m"
              valueDisplay={`${Am.toFixed(2)} V`}
              min={0.2}
              max={2.5}
              step={0.1}
              value={Am}
              onChange={setAm}
              accent="accent-cyan-400"
            />
            <SliderField
              label="Message Freq f_m"
              valueDisplay={`${fm} Hz`}
              min={100}
              max={1500}
              step={20}
              value={fm}
              onChange={setFm}
              accent="accent-cyan-400"
            />
            <SliderField
              label="Message Phase θ_m"
              valueDisplay={`${thetaMDeg}°`}
              min={-180}
              max={180}
              step={15}
              value={thetaMDeg}
              onChange={setThetaMDeg}
              accent="accent-cyan-400"
            />
            <SliderField
              label="Carrier Amplitude A_c"
              valueDisplay={`${Ac.toFixed(2)} V`}
              min={0.5}
              max={2.5}
              step={0.1}
              value={Ac}
              onChange={setAc}
              accent="accent-violet-400"
            />
            <SliderField
              label="Carrier Freq f_c"
              valueDisplay={`${(fc / 1000).toFixed(1)} kHz`}
              min={5000}
              max={50000}
              step={1000}
              value={fc}
              onChange={setFc}
              accent="accent-violet-400"
            />
          </div>

          {/* Receiver & Channel Lab */}
          <div className="bg-[#060E1E] border border-slate-800 rounded-lg p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono tracking-wider text-emerald-300 font-semibold">
                RX Sync, Channel &amp; LPF
              </span>
              <button
                type="button"
                onClick={resetIdealSync}
                className="text-[10px] font-mono text-cyan-300 hover:underline cursor-pointer"
              >
                Reset Sync
              </button>
            </div>

            <SliderField
              label="LO Phase Offset φ"
              valueDisplay={`${phiDeg}° (cos=${Math.cos((phiDeg * Math.PI) / 180).toFixed(2)})`}
              min={-180}
              max={180}
              step={5}
              value={phiDeg}
              onChange={setPhiDeg}
              accent="accent-rose-400"
            />
            <div className="grid grid-cols-4 gap-1">
              {[0, 60, 90, 180].map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setPhiDeg(deg)}
                  className={`py-1 rounded text-[10px] font-mono border cursor-pointer ${
                    phiDeg === deg
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-[#0B172B] border-slate-700 text-slate-300'
                  }`}
                >
                  {deg}°
                </button>
              ))}
            </div>

            <SliderField
              label="Frequency Drift Δf"
              valueDisplay={`${deltaF > 0 ? '+' : ''}${deltaF} Hz`}
              min={-250}
              max={250}
              step={10}
              value={deltaF}
              onChange={setDeltaF}
              accent="accent-amber-400"
            />

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-slate-300">
                <span>AWGN Channel Noise</span>
                <span className="text-amber-300">
                  {noiseEnabled ? `${snrDb} dB SNR` : 'CLEAN'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[
                  { label: 'Clean', en: false, snr: 20 },
                  { label: 'Low', en: true, snr: 22 },
                  { label: 'Med', en: true, snr: 14 },
                  { label: 'High', en: true, snr: 6 },
                ].map((np) => {
                  const active = (!noiseEnabled && !np.en) || (noiseEnabled && np.en && snrDb === np.snr);
                  return (
                    <button
                      key={np.label}
                      type="button"
                      onClick={() => {
                        setNoiseEnabled(np.en);
                        setSnrDb(np.snr);
                      }}
                      className={`py-1 rounded text-[10px] font-mono border cursor-pointer ${
                        active
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-[#0B172B] border-slate-700 text-slate-300'
                      }`}
                    >
                      {np.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <SliderField
              label="LPF Cutoff f_LPF"
              valueDisplay={`${lpfCutoff} Hz`}
              min={150}
              max={12000}
              step={50}
              value={lpfCutoff}
              onChange={setLpfCutoff}
              accent="accent-emerald-400"
            />

            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">LPF Butterworth Order</span>
              <div className="flex gap-1">
                {[2, 6].map((ord) => (
                  <button
                    key={ord}
                    type="button"
                    onClick={() => setLpfOrder(ord)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      lpfOrder === ord
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#0B172B] border-slate-700 text-slate-400'
                    }`}
                  >
                    {ord}th
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER STAGE: Interactive 3D Viewport / 2D Spectrum + Contextual Labs */}
        <main className="flex-1 min-w-0 flex flex-col overflow-y-auto p-3 gap-3 bg-[#050B16]">
          {/* Viewport Control Strip */}
          <div className="bg-[#081224] border border-cyan-500/20 rounded-lg p-2 flex flex-wrap items-center justify-between gap-2">
            {/* Layer Modes & Individual Stage Toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex bg-[#050B16] p-0.5 rounded border border-slate-800 mr-1">
                <button
                  type="button"
                  onClick={() => applyLayerMode('one')}
                  className="px-2 py-1 rounded text-[10px] font-mono text-slate-300 hover:text-white cursor-pointer"
                >
                  1 Signal
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerMode('two')}
                  className="px-2 py-1 rounded text-[10px] font-mono text-slate-300 hover:text-white cursor-pointer"
                >
                  Compare 2
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerMode('all')}
                  className="px-2 py-1 rounded text-[10px] font-mono text-cyan-300 hover:text-white cursor-pointer"
                >
                  Full 6-Stage Flow
                </button>
              </div>

              {SIGNAL_STAGES.map((st) => {
                const active = visibleStages.includes(st.key);
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => toggleStageVisibility(st.key)}
                    style={{
                      borderColor: active ? st.colorHex : undefined,
                      color: active ? st.colorHex : undefined,
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold border cursor-pointer transition-opacity ${
                      active ? 'bg-[#0B172B]' : 'bg-[#060E1E] border-slate-800 text-slate-500 opacity-65'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Playback & Camera Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[11px] font-mono cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setAnimTime(0)}
                className="p-1.5 rounded bg-[#0B172B] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                title="Restart waveform animation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <select
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                className="bg-[#0B172B] border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-slate-200"
              >
                <option value={0.25}>0.25x</option>
                <option value={0.5}>0.5x</option>
                <option value={1}>1.0x</option>
                <option value={2}>2.0x</option>
              </select>

              {domain === 'time' && (
                <div className="flex flex-wrap items-center gap-1 pl-1 border-l border-slate-700">
                  {['overview', 'modulation', 'demod', 'side', 'top'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setCameraCommand({ type: 'preset', value: preset, ts: Date.now() })
                      }
                      className="px-2 py-1 rounded bg-[#0B172B] border border-slate-700 text-[10px] font-mono capitalize text-slate-300 hover:border-cyan-400 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setCameraCommand({ type: 'preset', value: 'overview', ts: Date.now() })
                    }
                    className="px-2 py-1 rounded bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-mono text-cyan-200 cursor-pointer"
                    title="Reset Camera"
                  >
                    Reset Cam
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCameraCommand({ type: 'zoom', value: 0.85, ts: Date.now() })
                    }
                    className="p-1 rounded bg-[#0B172B] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCameraCommand({ type: 'zoom', value: 1.18, ts: Date.now() })
                    }
                    className="p-1 rounded bg-[#0B172B] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Primary Visualization Box */}
          <div className="relative h-[380px] sm:h-[430px] shrink-0 rounded-xl border border-cyan-500/30 bg-[#060D1A] overflow-hidden">
            {domain === 'time' ? (
              <>
                <Dsb3DInstructorViewport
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
                  highlightStage={highlightStage}
                />

                {/* Top-Left Conceptual Space & Stage Note (no backdrop-blur over WebGL) */}
                <div className="pointer-events-none absolute top-2.5 left-2.5 max-w-xs bg-[#060D1A]/90 border border-cyan-500/30 rounded-lg px-2.5 py-2 space-y-1">
                  <div className="text-[10px] font-mono tracking-wider text-cyan-300 font-semibold">
                    Conceptual 3D Signal Space
                  </div>
                  <div className="text-[10px] text-slate-300 leading-snug">
                    X: Time · Y: Amplitude · Z: Processing Stage (mathematical stage separation, not physical EM space)
                  </div>
                </div>

                {/* Top-Right Stage Inspector HUD */}
                <div className="absolute top-2.5 right-2.5 w-60 bg-[#060D1A]/92 border border-cyan-500/35 rounded-lg p-2.5 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span
                      className="font-mono font-bold"
                      style={{ color: activeStageMeta.colorHex }}
                    >
                      {activeStageMeta.name}
                    </span>
                    <Compass className="w-3.5 h-3.5 text-cyan-400" />
                  </div>
                  {showEquations && (
                    <div className="font-mono text-[10px] text-slate-300 bg-[#0A162B] px-1.5 py-1 rounded border border-slate-800">
                      {activeStageMeta.equation}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1 font-mono text-[10px] tabular-nums">
                    <div>
                      <span className="text-slate-400">Amp@Cursor:</span>{' '}
                      <span className="text-white font-semibold">{cursorAmp.toFixed(3)} V</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Time:</span>{' '}
                      <span className="text-cyan-300">{cursorTimeMs.toFixed(2)} ms</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400">Band:</span>{' '}
                      <span className="text-emerald-300">{stageFreqSummary}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[10px] font-mono text-slate-400">Cursor</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={cursorNorm}
                      onChange={(e) => setCursorNorm(Number(e.target.value))}
                      className="flex-1 accent-cyan-400"
                    />
                  </div>
                </div>

                {/* Bottom Guided Mode Overlay */}
                {guidedMode && currentGuidedStep && (
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-[#071326]/95 border border-emerald-400/50 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-mono text-emerald-300 font-semibold">
                        Guided Lesson · Step {guidedStepIdx + 1} / {activeModule.guidedSteps.length}:{' '}
                        {currentGuidedStep.title}
                      </div>
                      <p className="text-xs text-slate-200 mt-0.5">{currentGuidedStep.explanation}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={guidedStepIdx === 0}
                        onClick={() => stepGuided(-1)}
                        className="px-2 py-1 rounded text-[11px] font-mono bg-[#0B172B] border border-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={guidedStepIdx >= activeModule.guidedSteps.length - 1}
                        onClick={() => stepGuided(1)}
                        className="px-2 py-1 rounded text-[11px] font-mono bg-emerald-500/20 border border-emerald-400 text-emerald-200 disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <DarkSpectrumAnalyzerCanvas
                simData={simData}
                fc={fc}
                fm={fm}
                Am={Am}
                Ac={Ac}
                noiseEnabled={noiseEnabled}
                snrDb={snrDb}
              />
            )}
          </div>

          {/* Active Module Equation Strip */}
          {showEquations && (
            <div className="bg-[#081224] border border-violet-500/30 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-300">{activeModule.summary}</div>
              <div
                className="text-sm text-cyan-200 overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: activeEqHtml }}
              />
            </div>
          )}

          {/* Contextual Module-Specific Interactive Lab Panels */}
          {activeModuleId === 'M4' && (
            <AnimatedDerivationPanel
              stepIndex={derivationStepIdx}
              onStepChange={setDerivationStepIdx}
            />
          )}

          {activeModuleId === 'M6' && <EnvelopeInversionPanel simData={simData} />}

          {(activeModuleId === 'M9' || activeModuleId === 'M13') && (
            <PowerAnalysisPanel simData={simData} Am={Am} Ac={Ac} waveform={waveform} />
          )}

          {activeModuleId === 'M14' && (
            <LpfAnalyzerPanel
              simData={simData}
              lpfCutoff={lpfCutoff}
              lpfOrder={lpfOrder}
              onSelectLpfPreset={handleSelectLpfPreset}
            />
          )}

          {activeModuleId === 'M8' && (
            <div className="bg-[#091529] border border-cyan-500/25 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-cyan-300">
                  Bandwidth Computation &amp; Worked Example (B = 2W = 2f_m)
                </span>
                <span className="font-mono text-emerald-300">
                  Live: B = 2 × {simData.effFm} Hz = {simData.bandwidthHz.toLocaleString()} Hz
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="bg-[#050B16] border border-slate-800 rounded p-2.5">
                  <div className="font-mono text-[10px] text-slate-400">WORKED EXAMPLE</div>
                  <p className="text-slate-200 mt-1">
                    If single-tone message frequency <span className="font-mono text-cyan-300">f_m = 2 kHz</span>, then{' '}
                    <span className="font-mono text-emerald-300">B = 2 × 2 kHz = 4 kHz</span> regardless of carrier{' '}
                    <span className="font-mono text-violet-300">f_c</span>.
                  </p>
                </div>
                <div className="bg-[#050B16] border border-slate-800 rounded p-2.5">
                  <div className="font-mono text-[10px] text-slate-400">LIVE SIDEBAND EDGES</div>
                  <p className="font-mono text-slate-200 mt-1">
                    LSB: {(simData.metrics.lsbFreq / 1000).toFixed(2)} kHz · USB:{' '}
                    {(simData.metrics.usbFreq / 1000).toFixed(2)} kHz
                  </p>
                </div>
              </div>
            </div>
          )}

          {(activeModuleId === 'M1' || activeModuleId === 'M2') && activeModule.keyQAs && (
            <div className="bg-[#091529] border border-cyan-500/25 rounded-lg p-3 space-y-2">
              <div className="text-xs font-semibold text-cyan-300">
                Core Concept Q&amp;A &amp; Physical Context
              </div>
              {activeModule.realExample && (
                <p className="text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/25 rounded px-2.5 py-1.5">
                  Real-World Signal Example: {activeModule.realExample}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeModule.keyQAs.map((item) => (
                  <div
                    key={item.q}
                    className="bg-[#050B16] border border-slate-800 rounded p-2.5 text-xs space-y-1"
                  >
                    <div className="font-semibold text-cyan-200">{item.q}</div>
                    <div className="text-slate-300 leading-relaxed">{item.a}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* RIGHT WORKBENCH: Instructor | Diagnostics | Challenge | Apps/Sum */}
        <aside className="lg:w-96 shrink-0 bg-[#081224] border-t lg:border-t-0 lg:border-l border-cyan-500/20 flex flex-col overflow-hidden">
          {/* 4-Tab Bar */}
          <div className="shrink-0 grid grid-cols-4 border-b border-slate-800 bg-[#060E1E]">
            {[
              { id: 'instructor', label: 'Instructor', Icon: GraduationCap },
              { id: 'diagnostics', label: 'Diagnostics', Icon: Wrench },
              { id: 'challenge', label: 'Challenge', Icon: Award },
              { id: 'apps', label: 'Apps/Sum', Icon: Layers },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setRightTab(id)}
                className={`py-2.5 px-1 text-[11px] font-mono flex items-center justify-center gap-1 border-b-2 cursor-pointer transition-colors ${
                  rightTab === id
                    ? 'border-cyan-400 text-cyan-200 bg-[#0A162B]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* TAB 1: INSTRUCTOR MODE */}
            {rightTab === 'instructor' && (
              <>
                <div className="bg-[#0B172B] border border-cyan-500/35 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4" />
                      4th-Year ECE Instructor
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{activeModule.id}</span>
                  </div>

                  <button
                    type="button"
                    onClick={startTeachStepByStep}
                    className="w-full py-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 text-xs font-mono font-semibold cursor-pointer"
                  >
                    TEACH ME THIS STEP BY STEP
                  </button>

                  {guidedMode && activeModule.guidedSteps?.length > 0 && (
                    <div className="grid grid-cols-4 gap-1 pt-1">
                      <button
                        type="button"
                        disabled={guidedStepIdx === 0}
                        onClick={() => stepGuided(-1)}
                        className="py-1 rounded text-[10px] font-mono bg-[#060E1E] border border-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-0.5"
                      >
                        <ChevronLeft className="w-3 h-3" /> PREV
                      </button>
                      <button
                        type="button"
                        disabled={guidedStepIdx >= activeModule.guidedSteps.length - 1}
                        onClick={() => stepGuided(1)}
                        className="py-1 rounded text-[10px] font-mono bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-0.5"
                      >
                        NEXT <ChevronRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="py-1 rounded text-[10px] font-mono bg-[#060E1E] border border-slate-700 text-amber-200 cursor-pointer"
                      >
                        {isPlaying ? 'PAUSE' : 'PLAY'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGuidedStepIdx(0);
                          setAnimTime(0);
                        }}
                        className="py-1 rounded text-[10px] font-mono bg-[#060E1E] border border-slate-700 text-slate-300 cursor-pointer"
                      >
                        RESTART
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  {INSTRUCTOR_FIELDS.map((field) => {
                    const isOpen = openInstructorKeys.has(field.key);
                    const val = activeModule.instructor?.[field.key];
                    if (!val) return null;
                    return (
                      <div
                        key={field.key}
                        className="bg-[#060E1E] border border-slate-800 rounded-lg overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleInstructorKey(field.key)}
                          className="w-full px-3 py-2 flex items-center justify-between text-left text-xs font-semibold text-slate-200 hover:bg-[#0B172B] cursor-pointer"
                        >
                          <span>{field.label}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-cyan-400 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-2.5 text-xs text-slate-300 leading-relaxed border-t border-slate-800/70 pt-2">
                            {val}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 2: SIGNAL DIAGNOSTICS (M15) */}
            {rightTab === 'diagnostics' && (
              <div className="space-y-3">
                <div
                  className={`p-3 rounded-lg border ${
                    diagnostics.isSynchronized
                      ? 'bg-emerald-500/10 border-emerald-400/40'
                      : 'bg-rose-500/10 border-rose-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-white">
                      {diagnostics.overallStatus}
                    </span>
                    <Activity className="w-4 h-4 text-cyan-300" />
                  </div>
                  <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                    {diagnostics.recoveryVerdict}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                  <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
                    <div className="text-slate-400">CORRELATION (r)</div>
                    <div className="text-cyan-300 font-bold text-sm">
                      {diagnostics.correlation.toFixed(4)}
                    </div>
                  </div>
                  <div className="bg-[#060E1E] border border-slate-800 rounded p-2">
                    <div className="text-slate-400">RMSE</div>
                    <div className="text-amber-300 font-bold text-sm">
                      {diagnostics.rmse.toFixed(4)} V
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <DiagRow label="Phase Sync" value={diagnostics.phaseStatus} sev={diagnostics.phaseSeverity} />
                  <DiagRow label="Freq Lock" value={diagnostics.freqStatus} sev={diagnostics.freqSeverity} />
                  <DiagRow label="Channel SNR" value={diagnostics.noiseStatus} sev={diagnostics.noiseSeverity} />
                  <DiagRow label="LPF Calibration" value={diagnostics.lpfStatus} sev={diagnostics.lpfSeverity} />
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={runDiagnosticAudit}
                    className="w-full py-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 text-xs font-mono font-semibold cursor-pointer"
                  >
                    ANALYZE SYSTEM
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDiagDetail((v) => !v)}
                    className="w-full py-1.5 rounded bg-[#0B172B] border border-slate-700 text-slate-200 text-xs font-mono cursor-pointer"
                  >
                    {showDiagDetail ? 'HIDE' : 'SHOW'} ENGINEERING EXPLANATION
                  </button>
                </div>

                {diagAuditReport && (
                  <div className="bg-[#050B16] border border-cyan-500/30 rounded p-2.5 text-[11px] space-y-1">
                    <div className="font-mono text-cyan-300">
                      Audit Executed @ {diagAuditReport.timestamp}
                    </div>
                    <div className="text-slate-300">
                      Fault Count: {diagAuditReport.faults.length} · Verdict: {diagAuditReport.recoveryVerdict}
                    </div>
                  </div>
                )}

                {showDiagDetail && (
                  <div className="bg-[#060E1E] border border-slate-800 rounded p-2.5 text-xs text-slate-300 space-y-1.5 leading-relaxed">
                    <p>
                      Deterministic BIST compares live receiver telemetry against synchronous bounds: |φ| ≤ 12°, |Δf| ≤ 2 Hz,
                      adequate AWGN SNR, and f_m &lt; f_LPF ≪ 2f_c.
                    </p>
                    <p className="text-amber-200">
                      Engineering Note: When two or more impairments occur simultaneously, individual metric degradation overlaps—always isolate phase, drift, noise, and LPF sequentially.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CHALLENGE MODE */}
            {rightTab === 'challenge' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 font-mono text-[10px] text-violet-200">
                    {currentChallenge.difficulty}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300">
                    Score: {challengeScore.correct} / {challengeScore.answered}
                  </span>
                </div>

                <div className="bg-[#060E1E] border border-slate-800 rounded-lg p-3 space-y-2.5">
                  <div className="font-mono text-[10px] text-slate-400">
                    QUESTION {challengeIdx + 1} OF {CHALLENGE_QUESTIONS.length}
                  </div>
                  <p className="text-xs font-medium text-white leading-relaxed">
                    {currentChallenge.question}
                  </p>

                  <div className="space-y-1.5">
                    {currentChallenge.options.map((opt, idx) => {
                      const isAnswered = selectedChoice !== null;
                      const isCorrect = idx === currentChallenge.correctIndex;
                      const isPicked = idx === selectedChoice;
                      let cls = 'bg-[#0B172B] border-slate-700 text-slate-200 hover:border-cyan-400';
                      if (isAnswered) {
                        if (isCorrect) cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                        else if (isPicked) cls = 'bg-rose-500/20 border-rose-400 text-rose-100';
                        else cls = 'bg-[#060E1E] border-slate-800 text-slate-500';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleChallengeSelect(idx)}
                          className={`w-full text-left px-2.5 py-2 rounded border text-xs cursor-pointer transition-colors ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {selectedChoice !== null && (
                    <div className="bg-[#050B16] border border-cyan-500/30 rounded p-2.5 space-y-2 text-xs">
                      <div
                        className="text-cyan-200 overflow-x-auto"
                        dangerouslySetInnerHTML={{
                          __html: katex.renderToString(currentChallenge.equation, {
                            throwOnError: false,
                            displayMode: false,
                          }),
                        }}
                      />
                      <p className="text-slate-300 leading-relaxed">{currentChallenge.explanation}</p>
                      <button
                        type="button"
                        onClick={() => triggerChallengeDemo(currentChallenge)}
                        className="w-full py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 text-[11px] font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        ANIMATE THIS CONCEPT IN 3D
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChoice(null);
                      setChallengeIdx(
                        (i) => (i - 1 + CHALLENGE_QUESTIONS.length) % CHALLENGE_QUESTIONS.length
                      );
                    }}
                    className="flex-1 py-1.5 rounded bg-[#0B172B] border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer"
                  >
                    Previous Q
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChoice(null);
                      setChallengeIdx((i) => (i + 1) % CHALLENGE_QUESTIONS.length);
                    }}
                    className="flex-1 py-1.5 rounded bg-violet-500/20 border border-violet-400/50 text-xs font-mono text-violet-100 cursor-pointer"
                  >
                    Next Q
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: APPLICATIONS & AUTO LAB SUMMARY */}
            {rightTab === 'apps' && (
              <div className="space-y-3">
                <div className="bg-[#060E1E] border border-cyan-500/30 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-300">Automatic Lab Summary</span>
                    <span className="font-mono text-[10px] text-emerald-300">
                      {labSummary.modulesExplored}/15 Modules
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc pl-4">
                    {labSummary.takeaways.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-1 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={resetIdealSync}
                      className="w-full py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-mono cursor-pointer"
                    >
                      REPEAT EXPERIMENT (IDEAL SYNC)
                    </button>
                    <button
                      type="button"
                      onClick={restartWholeLab}
                      className="w-full py-1.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px] font-mono cursor-pointer"
                    >
                      RESTART 3D EXPLANATION
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full py-1.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-mono cursor-pointer"
                    >
                      BACK TO DSB-SC SIMULATION
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-violet-300">
                    Real-World DSB-SC Hardware &amp; Subsystems
                  </div>
                  <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded p-2 leading-relaxed">
                    Engineering Perspective: Standalone DSB-SC is foundational for balanced mixing and coherent recovery theory rather than being used directly everywhere in modern digital wireless links (which extend DSB-SC into quadrature I/Q QAM and OFDM).
                  </p>
                  {REAL_WORLD_APPS.map((app) => (
                    <div
                      key={app.title}
                      className="bg-[#060E1E] border border-slate-800 rounded p-2.5 space-y-1"
                    >
                      <div className="text-xs font-semibold text-white">{app.title}</div>
                      <div className="text-[10px] font-mono text-cyan-300">{app.domain}</div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{app.role}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function SliderField({ label, valueDisplay, min, max, step, value, onChange, accent }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px] font-mono">
        <span className="text-slate-300">{label}</span>
        <span className="text-cyan-200 tabular-nums">{valueDisplay}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full ${accent}`}
      />
    </div>
  );
}

function DiagRow({ label, value, sev }) {
  const badgeCls =
    sev === 'critical'
      ? 'border-rose-400/50 text-rose-300 bg-rose-500/10'
      : sev === 'warn'
      ? 'border-amber-400/50 text-amber-300 bg-amber-500/10'
      : 'border-emerald-400/40 text-emerald-300 bg-emerald-500/10';
  return (
    <div className={`px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 ${badgeCls}`}>
      <span className="font-mono text-[10px] opacity-80 shrink-0">{label}</span>
      <span className="text-[11px] font-medium text-right">{value}</span>
    </div>
  );
}
