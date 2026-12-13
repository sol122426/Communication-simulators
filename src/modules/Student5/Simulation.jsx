import React, { useState, useMemo, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import katex from 'katex';
import {
  Box,
  AlertTriangle,
  Volume2,
  Play,
  Pause,
  Upload,
  ChevronDown,
} from 'lucide-react';
import ModulationColumn from './ModulationColumn.jsx';
import StationarySimulation from './StationarySimulation.jsx';
import { generateModulationSignals } from './modulationMath.js';
import { audioEngine } from './audioSynthesizer.js';
import TopicShell from '../../components/platform/TopicShell.jsx';
import {
  SimMainRow,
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
import { usePlayheadAnimation } from '../../components/platform/PlayheadContext.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';

const Dsb3DExplainOverlay = lazy(() => import('./threeD/Dsb3DExplainOverlay.jsx'));

const TIMER_MAX_SECONDS = 60;

const WAVEFORM_OPTIONS = [
  { id: 'sine', label: 'Sinusoidal' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'square', label: 'Square' },
  { id: 'voice', label: 'Voice' },
];

function formatClock(sec) {
  const safe = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export default function Simulation({
  section = 'dsb',
  onTitleChange,
  isExpanded = false,
  onToggleExpand,
}) {
  useEffect(() => {
    if (onTitleChange) {
      onTitleChange(
        section === 'stationary' ? 'SSS vs WSS Stationarity' : 'DSB-SC Modulation'
      );
    }
  }, [section, onTitleChange]);

  const [activeTab, setActiveTab] = useState('simulation');
  const [is3DOpen, setIs3DOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [showVoiceChannelDrawer, setShowVoiceChannelDrawer] = useState(false);

  // Interactive DSB-SC Parameters
  const [Am, setAm] = useState(1.0);
  const [fm, setFm] = useState(280);
  const [Ac, setAc] = useState(1.0);
  const [fc, setFc] = useState(10000);
  const [phiDeg, setPhiDeg] = useState(0);
  const [waveform, setWaveform] = useState('sine');

  // Auxiliary Options
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [snrDb, setSnrDb] = useState(20);
  const [showOverlay] = useState(true);

  // Auto-play + playback speed
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [animTime, setAnimTime] = useState(0);

  // Synchronized playhead for waveforms
  const playheadNorm = usePlayheadAnimation(isPlaying, speed, 6.5);

  // 1-Minute Voice State (pre-loaded built-in speech; no microphone required)
  const [voicePreset, setVoicePreset] = useState('talk');
  const [voiceData, setVoiceData] = useState(null);
  const [voiceLoading, setVoiceLoading] = useState(true);
  const [voiceTime, setVoiceTime] = useState(0);

  const lastFrameRef = useRef(null);
  const fileInputRef = useRef(null);

  // Audio Playback State
  const [audioMode, setAudioMode] = useState(null);
  const [audioVolume, setAudioVolume] = useState(0.38);
  const [audioError, setAudioError] = useState(null);

  // Preload 1-minute real talk voice sample on mount for DSB-SC section
  useEffect(() => {
    if (section !== 'dsb') {
      setVoiceLoading(false);
      return undefined;
    }

    let cancelled = false;
    setVoiceLoading(true);
    audioEngine.loadDefaultVoice().then((loaded) => {
      if (cancelled) return;
      setVoiceLoading(false);
      if (loaded) {
        setVoiceData(loaded);
        setVoiceTime(loaded.firstSpeechSec || 0);
      } else if (audioEngine.lastError) {
        setAudioError(audioEngine.lastError);
      }
    });

    audioEngine.setOnVoiceEnded(() => {
      setAudioMode(null);
      const active = audioEngine.getActiveVoice();
      setVoiceTime(active?.firstSpeechSec || 0);
    });

    return () => {
      cancelled = true;
      audioEngine.setOnVoiceEnded(null);
    };
  }, [section]);

  useEffect(() => {
    audioEngine.setVolume(audioVolume);
  }, [audioVolume]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, []);

  const stopAllAudio = useCallback(() => {
    if (audioEngine.activeType === 'voice') {
      const pos = audioEngine.getVoicePosition();
      setVoiceTime(pos);
    }
    audioEngine.stop();
    setAudioMode(null);
    setAudioError(null);
  }, []);

  const playVoiceChannel = useCallback(
    async (channel) => {
      setWaveform('voice');
      const offsetArg =
        audioEngine.isPlaying && audioEngine.activeType === 'voice'
          ? null
          : voiceTime;
      const started = await audioEngine.playVoiceMode(
        channel,
        {
          Am,
          Ac,
          phiDeg,
          noiseEnabled,
          snrDb,
        },
        offsetArg
      );
      if (started) {
        const active = audioEngine.getActiveVoice();
        if (active) {
          setVoiceData(active);
          setVoiceLoading(false);
        }
        setAudioMode(channel === 'original' ? 'voice-original' : 'voice-recovered');
        setAudioError(null);
      } else {
        setAudioMode(null);
        setAudioError(audioEngine.lastError || 'Unable to play voice audio.');
      }
    },
    [Am, Ac, phiDeg, noiseEnabled, snrDb, voiceTime]
  );

  const toggleOriginalVoice = useCallback(() => {
    if (audioMode === 'voice-original') {
      stopAllAudio();
    } else {
      playVoiceChannel('original');
    }
  }, [audioMode, playVoiceChannel, stopAllAudio]);

  const toggleRecoveredVoice = useCallback(() => {
    if (audioMode === 'voice-recovered') {
      stopAllAudio();
    } else {
      playVoiceChannel('recovered');
    }
  }, [audioMode, playVoiceChannel, stopAllAudio]);

  const handleWaveformChange = useCallback(
    (nextWaveform) => {
      if (nextWaveform !== 'voice' && audioEngine.activeType === 'voice') {
        stopAllAudio();
      }
      if (nextWaveform === 'voice' && voiceTime === 0 && voiceData?.firstSpeechSec) {
        setVoiceTime(voiceData.firstSpeechSec);
      }
      if (nextWaveform !== waveform) {
        setWaveform(nextWaveform);
      }
    },
    [waveform, stopAllAudio, voiceTime, voiceData]
  );

  const handleSeekVoice = useCallback(
    (sec) => {
      const dur = voiceData?.duration || TIMER_MAX_SECONDS;
      const clamped = Math.max(0, Math.min(dur, sec));
      setVoiceTime(clamped);
      audioEngine.setVoiceOffset(clamped);
    },
    [voiceData]
  );

  const handleUploadVoiceFile = useCallback(
    async (file) => {
      stopAllAudio();
      setAudioError(null);
      const decoded = await audioEngine.decodeAudioBlob(file, file.name);
      if (decoded) {
        setVoiceData(decoded);
        setVoiceTime(decoded.firstSpeechSec || 0);
        setWaveform('voice');
      } else {
        setAudioError(audioEngine.lastError || 'Unable to decode selected audio file.');
      }
    },
    [stopAllAudio]
  );

  const handleSelectVoicePreset = useCallback(
    async (presetKey) => {
      stopAllAudio();
      setAudioError(null);
      setVoicePreset(presetKey);
      setVoiceLoading(true);
      const loaded = await audioEngine.loadVoicePreset(presetKey);
      setVoiceLoading(false);
      if (loaded) {
        setVoiceData(loaded);
        setVoiceTime(loaded.firstSpeechSec || 0);
      } else if (audioEngine.lastError) {
        setAudioError(audioEngine.lastError);
      }
    },
    [stopAllAudio]
  );

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleResetTimer = useCallback(() => {
    setIsPlaying(false);
    setAnimTime(0);
    setVoiceTime(0);
    audioEngine.setVoiceOffset(0);
  }, []);

  const voiceDuration = voiceData?.duration || TIMER_MAX_SECONDS;
  const isVoiceAudioActive = audioMode === 'voice-original' || audioMode === 'voice-recovered';

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return undefined;
    }

    let rafId;
    const stepFrame = (timestamp) => {
      const dtSec = lastFrameRef.current !== null ? Math.min(0.1, (timestamp - lastFrameRef.current) / 1000) : 0;
      lastFrameRef.current = timestamp;

      if (dtSec > 0) {
        if (waveform === 'voice' && !isVoiceAudioActive) {
          setVoiceTime((prev) => (prev + dtSec * 0.25 * speed) % Math.max(0.1, voiceDuration));
        } else {
          setAnimTime((prev) => prev + dtSec * 1.5 * speed);
        }
      }

      rafId = window.requestAnimationFrame(stepFrame);
    };

    rafId = window.requestAnimationFrame(stepFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, speed, waveform, isVoiceAudioActive, voiceDuration]);

  useEffect(() => {
    if (!isVoiceAudioActive) return undefined;
    let rafId;
    const syncVoiceClock = () => {
      if (audioEngine.isPlaying && audioEngine.activeType === 'voice') {
        setVoiceTime(audioEngine.getVoicePosition());
      }
      rafId = window.requestAnimationFrame(syncVoiceClock);
    };
    rafId = window.requestAnimationFrame(syncVoiceClock);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVoiceAudioActive]);

  const handleResetAll = useCallback(() => {
    stopAllAudio();
    const startSec = voiceData?.firstSpeechSec || 0;
    setAm(1.0);
    setFm(280);
    setAc(1.0);
    setFc(10000);
    setPhiDeg(0);
    setWaveform('sine');
    setNoiseEnabled(false);
    setSnrDb(20);
    setIsPlaying(true);
    setSpeed(1);
    setAnimTime(0);
    setVoiceTime(startSec);
    audioEngine.setVoiceOffset(startSec);
  }, [stopAllAudio, voiceData]);

  const effectiveVoiceTime = voiceTime;

  const simData = useMemo(() => {
    if (section === 'stationary') {
      return null;
    }
    return generateModulationSignals({
      Am,
      fm,
      Ac,
      fc,
      phiDeg,
      waveform,
      noiseEnabled,
      snrDb,
      animTime,
      voiceData,
      voiceTime: effectiveVoiceTime,
    });
  }, [section, Am, fm, Ac, fc, phiDeg, waveform, noiseEnabled, snrDb, animTime, voiceData, effectiveVoiceTime]);

  const {
    tValues,
    mValues,
    cValues,
    sDsbValues,
    envPosValues,
    yDsbValues,
    fMin,
    fMax,
    fFrequencies,
    fMagDsb,
    peakHeightDsb,
    basebandMaxF,
    basebandFrequencies,
    basebandMagRecovered,
    peakHeightBaseband,
    metrics,
    isQuadratureNull,
    isVoice,
  } = simData || {};

  useEffect(() => {
    if (audioEngine.isPlaying && audioEngine.activeType === 'voice') {
      audioEngine.updateVoiceParams({ Am, Ac, phiDeg, noiseEnabled, snrDb });
    }
  }, [Am, Ac, phiDeg, noiseEnabled, snrDb]);

  const demodGain = Ac * Math.cos((phiDeg * Math.PI) / 180);

  const modFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        's(t) = A_c\\,m(t)\\cos(2\\pi f_c t),\\quad \\mathrm{BW} = 2 B_m',
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const demodFormulaHtml = useMemo(
    () =>
      katex.renderToString(
        `y(t) = \\frac{1}{2}\\big[A_c A'_c\\cos(\\phi)\\,m(t)\\big]\\quad [\\cos(${phiDeg}^\\circ) = ${Math.cos((phiDeg * Math.PI) / 180).toFixed(2)}]`,
        { throwOnError: false, displayMode: false }
      ),
    [phiDeg]
  );

  if (section === 'stationary') {
    return (
      <StationarySimulation
        animTime={animTime}
        onResetTimer={handleResetTimer}
        isPlaying={isPlaying}
        onTogglePlayPause={togglePlayPause}
        speed={speed}
        onSpeedChange={setSpeed}
        isExpanded={isExpanded}
        onToggleExpand={onToggleExpand}
      />
    );
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleUploadVoiceFile(file);
    e.target.value = '';
  };

  const dsbExplanationSummary = isQuadratureNull
    ? `At receiver phase error φ = ${phiDeg}°, cos(${phiDeg}°) ≈ 0 collapses the baseband output y(t) to ${metrics?.recAmpPct.toFixed(1)}% of its synchronized peak — illustrating the Quadrature Null effect in coherent DSB-SC demodulation.`
    : `Multiplying message m(t) by carrier cos(2πfct) translates the baseband signal around fc = ${(fc / 1000).toFixed(1)} kHz with zero discrete carrier spike (BW = ${metrics?.bw.toLocaleString()} Hz) and phase-coherent recovery at φ = ${phiDeg}°.`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-5">
      <SimMainRow className="lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_296px]">
        <ModulationColumn
          tValues={tValues}
          mValues={mValues}
          cValues={cValues}
          sValues={sDsbValues}
          envPosValues={envPosValues}
          yValues={yDsbValues}
          showOverlay={showOverlay}
          fm={simData.fm}
          Ac={Ac}
          fc={fc}
          phiDeg={phiDeg}
          isVoice={isVoice}
          voiceLoading={voiceLoading}
          voiceTime={effectiveVoiceTime}
          fMin={fMin}
          fMax={fMax}
          fFrequencies={fFrequencies}
          fMagnitudes={fMagDsb}
          peakHeightDsb={peakHeightDsb}
          basebandMaxF={basebandMaxF}
          basebandFrequencies={basebandFrequencies}
          basebandMagRecovered={basebandMagRecovered}
          peakHeightBaseband={peakHeightBaseband}
          audioError={audioError}
          playheadNorm={playheadNorm}
        />

        <SimAsidePanel ariaLabel="DSB-SC Modulation Parameters">
          <AsideSection title="Message Waveform">
            <ParamChoiceGrid
              options={WAVEFORM_OPTIONS}
              value={waveform}
              onChange={handleWaveformChange}
              cols={2}
              ariaLabel="Message waveform selection"
            />
          </AsideSection>

          <AsideSection divider title="Parameters">
            <ParamSlider
              id="s5-dsb-fm"
              label="Message"
              symbol="fm"
              min={100}
              max={2000}
              step={10}
              value={fm}
              onChange={setFm}
              displayValue={`${fm} Hz`}
            />

            <ParamSlider
              id="s5-dsb-am"
              label="Message Amp"
              symbol="(Am)"
              min={0.2}
              max={2.0}
              step={0.05}
              value={Am}
              onChange={setAm}
              displayValue={`${Am.toFixed(2)} V`}
            />

            <ParamSlider
              id="s5-dsb-ac"
              label="Carrier Amp"
              symbol="(Ac)"
              min={0.2}
              max={2.0}
              step={0.05}
              value={Ac}
              onChange={setAc}
              displayValue={`${Ac.toFixed(2)} V`}
            />

            <ParamSlider
              id="s5-dsb-fc"
              label="Carrier Freq"
              symbol="(fc)"
              min={5000}
              max={50000}
              step={1000}
              value={fc}
              onChange={setFc}
              displayValue={`${(fc / 1000).toFixed(1)} kHz`}
            />

            <ParamSlider
              id="s5-dsb-phi"
              label={isQuadratureNull ? 'Phase Error · Null' : 'Phase Error'}
              symbol="φ"
              min={0}
              max={180}
              step={1}
              value={phiDeg}
              onChange={setPhiDeg}
              displayValue={`${phiDeg}°`}
            />

            {isQuadratureNull && (
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-2.5 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Quadrature Null: cos(φ) ≈ 0</span>
              </div>
            )}
          </AsideSection>

          <AsideSection divider title="Audio">
            <div className="grid grid-cols-2 gap-1.5">
              <ToggleChipButton
                active={audioMode === 'voice-original'}
                onClick={toggleOriginalVoice}
              >
                {audioMode === 'voice-original' ? (
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#7C3AED]" />
                )}
                <span className="tabular-nums truncate">
                  {audioMode === 'voice-original' ? formatClock(voiceTime) : 'Message Voice'}
                </span>
              </ToggleChipButton>

              <ToggleChipButton
                active={audioMode === 'voice-recovered'}
                onClick={toggleRecoveredVoice}
              >
                {audioMode === 'voice-recovered' ? (
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Play className="w-3.5 h-3.5 shrink-0 text-[#0D9488]" />
                )}
                <span className="tabular-nums truncate">
                  {audioMode === 'voice-recovered' ? formatClock(voiceTime) : 'Demod Voice'}
                </span>
              </ToggleChipButton>
            </div>

            <PlaybackControlRow
              isPlaying={isPlaying}
              onTogglePlay={togglePlayPause}
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </AsideSection>

          <MoreParamsSection isOpen={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            <div>
              <button
                type="button"
                onClick={() => setShowVoiceChannelDrawer((v) => !v)}
                className="w-full flex items-center justify-between text-[12.5px] font-semibold text-[#334155] hover:text-[#6D28D9] cursor-pointer py-1 transition-colors"
              >
                <span>Audio Source &amp; Channel Noise</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#64748B] transition-transform ${showVoiceChannelDrawer ? 'rotate-180' : ''}`}
                />
              </button>

              {showVoiceChannelDrawer && (
                <div className="pt-2.5 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-medium text-[#0F172A] truncate">
                        {voiceLoading ? 'Loading audio…' : voiceData?.label || 'Voice'}
                      </span>
                      <span className="font-mono text-[#6D28D9] font-semibold tabular-nums shrink-0">
                        {formatClock(effectiveVoiceTime)} / {formatClock(voiceDuration)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, voiceDuration)}
                      step={0.1}
                      value={Math.min(voiceDuration, effectiveVoiceTime)}
                      onChange={(e) => handleSeekVoice(parseFloat(e.target.value))}
                      className="w-full cursor-pointer"
                      aria-label="Audio Timeline"
                    />
                    <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      Gain {demodGain.toFixed(2)}× · LPF 3.4 kHz
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectVoicePreset('talk')}
                      className={`flex-1 px-2 py-1 rounded-lg border text-[11.5px] font-semibold cursor-pointer transition-colors ${
                        !voiceData?.isCustom && voicePreset === 'talk'
                          ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#6D28D9]'
                          : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155]'
                      }`}
                    >
                      Built-in Audio
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 px-2 py-1 rounded-lg bg-[#FFFFFF] hover:bg-[#F5F3FF] border border-[#E2E8F0] text-[11.5px] font-semibold text-[#334155] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Upload className="w-3 h-3 text-[#7C3AED]" />
                      <span>Upload Audio</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </div>

                  <ParamSlider
                    id="s5-dsb-vol"
                    label="Audio Volume"
                    min={0}
                    max={0.5}
                    step={0.02}
                    value={audioVolume}
                    onChange={setAudioVolume}
                    displayValue={`${Math.round((audioVolume / 0.5) * 100)}%`}
                  />

                  <label className="flex items-center justify-between text-[12.5px] font-medium text-[#334155] cursor-pointer">
                    <span>AWGN Channel Noise</span>
                    <input
                      type="checkbox"
                      checked={noiseEnabled}
                      onChange={(e) => setNoiseEnabled(e.target.checked)}
                      className="accent-[#7C3AED] w-4 h-4 rounded cursor-pointer"
                    />
                  </label>

                  {noiseEnabled && (
                    <ParamSlider
                      id="s5-dsb-snr"
                      label="Channel SNR"
                      min={0}
                      max={40}
                      step={1}
                      value={snrDb}
                      onChange={(val) => setSnrDb(Math.round(val))}
                      displayValue={`${snrDb} dB`}
                    />
                  )}
                </div>
              )}
            </div>

            {metrics && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9]">
                <MetricTile
                  label="Passband BW"
                  value={`${metrics.bw.toLocaleString()} Hz`}
                  valueColor="#7C3AED"
                />
                <MetricTile
                  label="Sideband Eff."
                  value={`${metrics.powerEfficiency}%`}
                  valueColor="#0D9488"
                />
                <MetricTile
                  label="Recovered"
                  value={`${metrics.recAmpPct.toFixed(1)}%`}
                  valueColor={isQuadratureNull ? '#DC2626' : '#0D9488'}
                />
                <MetricTile
                  label="Fidelity r"
                  value={metrics.correlation.toFixed(2)}
                  valueColor="#0284C7"
                />
              </div>
            )}

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[12px] space-y-1.5 overflow-x-auto">
              <div dangerouslySetInnerHTML={{ __html: modFormulaHtml }} />
              <div dangerouslySetInnerHTML={{ __html: demodFormulaHtml }} />
            </div>
          </MoreParamsSection>
        </SimAsidePanel>
      </SimMainRow>

      <ExplanationBox
        summary={dsbExplanationSummary}
        formulaHtml={demodFormulaHtml}
        cards={[
          {
            title: 'Suppressed Carrier & Phase Reversal',
            text: `Because s(t) = Ac·m(t)·cos(2πfct) carries no DC carrier term, 100% of transmitted power sits in the USB and LSB sidebands and the envelope inverts 180° whenever m(t) crosses zero.`,
            dotColor: '#0D9488',
          },
          {
            title: 'Coherent Product Demodulation',
            text: `Multiplying s(t) by cos(2πfct + φ) and low-pass filtering scales recovery by cos(φ). At φ = 90°, the recovered output vanishes completely (Quadrature Null).`,
            dotColor: '#7C3AED',
          },
          {
            title: 'Double-Sideband Bandwidth',
            text: `Symmetric modulation maps baseband frequency components up to fm into [fc − fm, fc + fm], requiring 2fm of passband channel bandwidth.`,
            dotColor: '#0284C7',
          },
        ]}
      />
    </div>
  );

  const combinedSimulationContent = (
    <div className="w-full flex flex-col">
      <div className={is3DOpen ? 'hidden' : 'w-full flex flex-col'}>
        {simulationContent}
      </div>

      {is3DOpen && (
        <Suspense
          fallback={
            <div className="w-full py-20 flex items-center justify-center bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl font-mono text-[14px] font-medium text-[#7C3AED]">
              Loading 3D Animated Mathematical Explanation...
            </div>
          }
        >
          <Dsb3DExplainOverlay
            initialParams={{
              Am,
              fm,
              Ac,
              fc,
              phiDeg,
              waveform,
              noiseEnabled,
              snrDb,
              voiceData,
              voiceTime,
            }}
            isExpanded={isExpanded}
            onToggleExpand={onToggleExpand}
            onClose={() => setIs3DOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );

  const dsbInlineMeta = metrics
    ? isQuadratureNull
      ? `φ = ${phiDeg}° Quadrature Null · Recovered ${metrics.recAmpPct.toFixed(0)}%`
      : `${WAVEFORM_OPTIONS.find((w) => w.id === waveform)?.label || waveform} · BW = ${metrics.bw.toLocaleString()} Hz · φ = ${phiDeg}° · r = ${metrics.correlation.toFixed(2)}`
    : null;

  return (
    <TopicShell
      moduleLabel="Module 2 · Section 2.2"
      title="DSB-SC Modulation & Coherent Recovery"
      description="Observe DSB-SC modulation s(t) = A_c·m(t)·cos(2πf_c t), coherent demodulation y(t), and real-time voice playback on m(t) and y(t)."
      topicInlineMeta={is3DOpen ? null : dsbInlineMeta}
      onAcademicReset={handleResetAll}
      activeTab={activeTab}
      onTabChange={(nextTab) => {
        setIs3DOpen(false);
        setActiveTab(nextTab);
      }}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      extraSimTabs={[
        {
          id: '3d-explain',
          label: '3D Explain',
          Icon: Box,
          isActive: is3DOpen,
          onSelect: () => {
            setActiveTab('simulation');
            setIs3DOpen(true);
          },
        },
      ]}
      simulationContent={combinedSimulationContent}
      notesContent={<ReferenceNotesView topicId="2.2" />}
      applicationsContent={null}
    />
  );
}
