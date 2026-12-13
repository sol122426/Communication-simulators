import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Square,
  Mic,
  Upload,
  AlertCircle,
} from 'lucide-react';
import TopicShell from '../../components/platform/TopicShell.jsx';
import {
  SimMainRow,
  SimGraphsColumn,
  SimAsidePanel,
  AsideSection,
  ParamSlider,
  MetricTile,
  FormulaMath,
} from '../../components/platform/SimulationLayout.jsx';
import ReferenceNotesView from '../../components/platform/ReferenceNotesView.jsx';
import VoiceWaveformCanvas from './VoiceWaveformCanvas.jsx';
import {
  VOICE_PRESETS,
  SNR_LEVELS,
  generateUnitGaussianNoise,
  mixVoiceWithAwgn,
  computeSafeHeadroomScale,
} from './voiceNoiseMath.js';
import { voiceAudioEngine } from './voiceAudioEngine.js';

function formatClock(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Smoothly scrolling window while playing so waveforms stream across screen at 60fps,
 * or full recording view when 'full' is selected.
 */
function computeScrollingWindow(duration, viewScope, timeSec) {
  if (!duration || viewScope === 'full') {
    return {
      windowStartSec: 0,
      windowDurationSec: Math.max(1, duration || 60),
    };
  }
  const span = Math.min(duration, 2.0);
  const anchor = timeSec - span * 0.65;
  const start = Math.max(0, Math.min(Math.max(0, duration - span), anchor));
  return {
    windowStartSec: start,
    windowDurationSec: span,
  };
}

export default function VoiceNoiseSimulation({ isExpanded = false, onToggleExpand }) {
  const [activeTab, setActiveTab] = useState('simulation');

  // Voice source state ('speaker2' -> Ted Talk, 'custom' -> mic/upload)
  const [voiceSourceId, setVoiceSourceId] = useState('speaker2');
  const [voiceBundle, setVoiceBundle] = useState(null);
  const [voiceLoading, setVoiceLoading] = useState(true);
  const [audioError, setAudioError] = useState(null);

  // Noise & SNR state
  const [selectedSnrId, setSelectedSnrId] = useState('20');
  const [lastNumericSnrDb, setLastNumericSnrDb] = useState(20);
  const [noiseEnabled, setNoiseEnabled] = useState(true);

  // Independent mutually-exclusive audio playback state (never play in parallel)
  const [activePlayer, setActivePlayer] = useState(null); // null | 'clean' | 'noisy'
  const [cleanTimeSec, setCleanTimeSec] = useState(0);
  const [noisyTimeSec, setNoisyTimeSec] = useState(0);
  const [volume, setVolume] = useState(0.85);

  // Live visual AWGN fluctuation counter when Noise is ON and noisy audio is paused
  const [liveNoiseVersion, setLiveNoiseVersion] = useState(0);

  // Waveform window mode ('window' = 2.0s smooth scrolling window, 'full' = full clip)
  const [viewScope, setViewScope] = useState('window');

  // Microphone recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const fileInputRef = useRef(null);

  const lastCleanSeekRef = useRef(0);
  const lastNoisySeekRef = useRef(0);

  const activeSnrOption = useMemo(
    () => SNR_LEVELS.find((opt) => opt.id === selectedSnrId) || SNR_LEVELS[0],
    [selectedSnrId]
  );

  const effectiveSnrDb =
    noiseEnabled && activeSnrOption.snrDb !== null ? activeSnrOption.snrDb : null;

  // Load default built-in voice on mount & clean up on unmount
  useEffect(() => {
    let cancelled = false;
    setVoiceLoading(true);
    voiceAudioEngine.loadVoicePreset('speaker2').then((bundle) => {
      if (cancelled) return;
      setVoiceLoading(false);
      if (bundle) {
        setVoiceBundle(bundle);
        const startPos = bundle.voiceData.firstSpeechSec || 0;
        setCleanTimeSec(startPos);
        setNoisyTimeSec(startPos);
        setAudioError(null);
      } else {
        setAudioError(voiceAudioEngine.lastError || 'Unable to load voice recording.');
      }
    });

    voiceAudioEngine.setOnEnded((finishedPlayer) => {
      setActivePlayer(null);
      if (finishedPlayer === 'clean') {
        setCleanTimeSec(0);
      } else if (finishedPlayer === 'noisy') {
        setNoisyTimeSec(0);
      }
    });

    return () => {
      cancelled = true;
      voiceAudioEngine.setOnEnded(null);
      voiceAudioEngine.stop();
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    voiceAudioEngine.setVolume(volume);
  }, [volume]);

  // Real-time 60fps playback clock updating ONLY the currently active channel
  useEffect(() => {
    if (!activePlayer) return undefined;
    let rafId;
    const tick = () => {
      if (voiceAudioEngine.isPlaying) {
        const pos = voiceAudioEngine.getPlaybackPosition();
        if (voiceAudioEngine.activePlayer === 'clean') {
          setCleanTimeSec(pos);
        } else if (voiceAudioEngine.activePlayer === 'noisy') {
          setNoisyTimeSec(pos);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activePlayer]);

  // Lively stochastic AWGN realization refresh when Noisy Voice has noise ON & is idle
  useEffect(() => {
    if (!voiceBundle?.voiceData || !noiseEnabled || effectiveSnrDb === null || activePlayer === 'noisy') {
      return undefined;
    }
    const timer = window.setInterval(() => {
      const len = voiceBundle.voiceData.samples.length;
      // Refresh an instantaneous slice of Gaussian noise around noisyTimeSec for lively visual behavior
      const sr = voiceBundle.voiceData.sampleRate || 24000;
      const start = Math.max(0, Math.floor((noisyTimeSec - 1.5) * sr));
      const count = Math.min(len - start, Math.floor(3.0 * sr));
      if (count > 0) {
        const fresh = generateUnitGaussianNoise(count);
        voiceBundle.unitNoise.set(fresh, start);
        setLiveNoiseVersion((v) => (v + 1) % 10000);
      }
    }, 160);
    return () => window.clearInterval(timer);
  }, [voiceBundle, noiseEnabled, effectiveSnrDb, activePlayer, noisyTimeSec]);

  // Mathematically compute noisy samples y[n] = x[n] + w[n] without altering original samples
  const noisyMix = useMemo(() => {
    if (!voiceBundle?.voiceData) {
      return {
        noisySamples: new Float32Array(0),
        noisePower: 0,
        noiseStd: 0,
        actualSnrDb: Infinity,
        noisyPeak: 0,
        noiseMean: 0,
      };
    }
    return mixVoiceWithAwgn(
      voiceBundle.voiceData.samples,
      voiceBundle.unitNoise,
      voiceBundle.voiceData.signalPower,
      noiseEnabled && effectiveSnrDb !== null,
      effectiveSnrDb
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceBundle, noiseEnabled, effectiveSnrDb, liveNoiseVersion]);

  const voiceData = voiceBundle?.voiceData || null;
  const duration = voiceData?.duration || 0;

  // Shared amplitude scale across both waveforms for direct visual comparison
  const sharedYBound = useMemo(() => {
    const cleanPk = voiceData?.cleanPeak || 0.85;
    const peak = Math.max(cleanPk, noisyMix.noisyPeak || 0.85);
    const padded = peak * 1.08;
    if (padded <= 1.0) return 1.0;
    return Math.ceil(padded * 4) / 4;
  }, [voiceData, noisyMix.noisyPeak]);

  const headroomScale = useMemo(() => {
    if (!voiceData) return 1;
    return computeSafeHeadroomScale(voiceData.cleanPeak, voiceData.signalPower, -5);
  }, [voiceData]);

  const cleanWindow = useMemo(
    () => computeScrollingWindow(duration, viewScope, cleanTimeSec),
    [duration, viewScope, cleanTimeSec]
  );

  const noisyWindow = useMemo(
    () => computeScrollingWindow(duration, viewScope, noisyTimeSec),
    [duration, viewScope, noisyTimeSec]
  );

  const stopCurrentAudioAndSaveTime = useCallback(() => {
    if (voiceAudioEngine.isPlaying) {
      const pos = voiceAudioEngine.getPlaybackPosition();
      if (voiceAudioEngine.activePlayer === 'clean') {
        setCleanTimeSec(pos);
      } else if (voiceAudioEngine.activePlayer === 'noisy') {
        setNoisyTimeSec(pos);
      }
    }
    voiceAudioEngine.stop();
    setActivePlayer(null);
  }, []);

  const playCleanVoice = useCallback(
    async (startOffset = cleanTimeSec) => {
      if (!voiceData) return;
      setAudioError(null);
      if (voiceAudioEngine.isPlaying && voiceAudioEngine.activePlayer === 'noisy') {
        setNoisyTimeSec(voiceAudioEngine.getPlaybackPosition());
      }
      const safeStart = startOffset >= Math.max(0, duration - 0.08) ? 0 : startOffset;
      const ok = await voiceAudioEngine.playClean(voiceData, safeStart);
      if (ok) {
        setActivePlayer('clean');
        setCleanTimeSec(safeStart);
      } else {
        setActivePlayer(null);
        setAudioError(voiceAudioEngine.lastError || 'Unable to play original voice.');
      }
    },
    [voiceData, duration, cleanTimeSec]
  );

  const playNoisyVoice = useCallback(
    async (
      nextNoiseEnabled = noiseEnabled,
      nextSnrDb = effectiveSnrDb,
      startOffset = noisyTimeSec
    ) => {
      if (!voiceBundle?.voiceData) return;
      setAudioError(null);
      if (voiceAudioEngine.isPlaying && voiceAudioEngine.activePlayer === 'clean') {
        setCleanTimeSec(voiceAudioEngine.getPlaybackPosition());
      }
      const safeStart = startOffset >= Math.max(0, duration - 0.08) ? 0 : startOffset;
      const res = await voiceAudioEngine.playNoisy(
        voiceBundle.voiceData,
        voiceBundle.unitNoise,
        nextNoiseEnabled,
        nextSnrDb,
        safeStart
      );
      if (res) {
        setActivePlayer('noisy');
        setNoisyTimeSec(safeStart);
      } else {
        setActivePlayer(null);
        setAudioError(voiceAudioEngine.lastError || 'Unable to play noisy received voice.');
      }
    },
    [voiceBundle, noiseEnabled, effectiveSnrDb, duration, noisyTimeSec]
  );

  const handleToggleCleanPlayer = useCallback(() => {
    if (activePlayer === 'clean') {
      stopCurrentAudioAndSaveTime();
    } else {
      playCleanVoice(cleanTimeSec);
    }
  }, [activePlayer, cleanTimeSec, playCleanVoice, stopCurrentAudioAndSaveTime]);

  const handleToggleNoisyPlayer = useCallback(() => {
    if (activePlayer === 'noisy') {
      stopCurrentAudioAndSaveTime();
    } else {
      playNoisyVoice(noiseEnabled, effectiveSnrDb, noisyTimeSec);
    }
  }, [
    activePlayer,
    noisyTimeSec,
    noiseEnabled,
    effectiveSnrDb,
    playNoisyVoice,
    stopCurrentAudioAndSaveTime,
  ]);

  const handleReplayClean = useCallback(() => {
    setCleanTimeSec(0);
    playCleanVoice(0);
  }, [playCleanVoice]);

  const handleReplayNoisy = useCallback(() => {
    setNoisyTimeSec(0);
    playNoisyVoice(noiseEnabled, effectiveSnrDb, 0);
  }, [noiseEnabled, effectiveSnrDb, playNoisyVoice]);

  const handleSelectSnr = useCallback(
    (option) => {
      setSelectedSnrId(option.id);
      const nextEnabled = option.snrDb !== null;
      setNoiseEnabled(nextEnabled);
      if (option.snrDb !== null) {
        setLastNumericSnrDb(option.snrDb);
      }
      const resumeNoisyPos =
        activePlayer === 'noisy' && voiceAudioEngine.isPlaying
          ? voiceAudioEngine.getPlaybackPosition()
          : noisyTimeSec;
      playNoisyVoice(nextEnabled, option.snrDb, resumeNoisyPos);
    },
    [activePlayer, noisyTimeSec, playNoisyVoice]
  );

  const handleToggleNoiseOnOff = useCallback(() => {
    const nextEnabled = !noiseEnabled;
    let nextSnrDb = effectiveSnrDb;
    if (nextEnabled) {
      if (selectedSnrId === 'clean') {
        setSelectedSnrId(String(lastNumericSnrDb));
        nextSnrDb = lastNumericSnrDb;
      } else {
        nextSnrDb = activeSnrOption.snrDb;
      }
    } else {
      setSelectedSnrId('clean');
      nextSnrDb = null;
    }
    setNoiseEnabled(nextEnabled);

    const resumeNoisyPos =
      activePlayer === 'noisy' && voiceAudioEngine.isPlaying
        ? voiceAudioEngine.getPlaybackPosition()
        : noisyTimeSec;
    playNoisyVoice(nextEnabled, nextSnrDb, resumeNoisyPos);
  }, [
    noiseEnabled,
    effectiveSnrDb,
    selectedSnrId,
    lastNumericSnrDb,
    activeSnrOption,
    activePlayer,
    noisyTimeSec,
    playNoisyVoice,
  ]);

  const handleSeekClean = useCallback(
    (targetSec, forceAudioRestart = false) => {
      const clamped = Math.max(0, Math.min(duration, Number(targetSec) || 0));
      setCleanTimeSec(clamped);
      if (activePlayer !== 'clean') return;
      const now = performance.now();
      if (!forceAudioRestart && now - lastCleanSeekRef.current < 90) {
        return;
      }
      lastCleanSeekRef.current = now;
      playCleanVoice(clamped);
    },
    [duration, activePlayer, playCleanVoice]
  );

  const handleSeekNoisy = useCallback(
    (targetSec, forceAudioRestart = false) => {
      const clamped = Math.max(0, Math.min(duration, Number(targetSec) || 0));
      setNoisyTimeSec(clamped);
      if (activePlayer !== 'noisy') return;
      const now = performance.now();
      if (!forceAudioRestart && now - lastNoisySeekRef.current < 90) {
        return;
      }
      lastNoisySeekRef.current = now;
      playNoisyVoice(noiseEnabled, effectiveSnrDb, clamped);
    },
    [duration, activePlayer, noiseEnabled, effectiveSnrDb, playNoisyVoice]
  );

  // Switch between built-in human voices
  const handleSelectVoicePreset = useCallback(async (presetKey) => {
    voiceAudioEngine.stop();
    setActivePlayer(null);
    setAudioError(null);
    setVoiceSourceId(presetKey);
    setVoiceLoading(true);
    const bundle = await voiceAudioEngine.loadVoicePreset(presetKey);
    setVoiceLoading(false);
    if (bundle) {
      setVoiceBundle(bundle);
      const startPos = bundle.voiceData.firstSpeechSec || 0;
      setCleanTimeSec(startPos);
      setNoisyTimeSec(startPos);
    } else {
      setAudioError(voiceAudioEngine.lastError || 'Failed to load voice recording.');
    }
  }, []);

  // Upload user's own audio file
  const handleFileChange = useCallback(async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    voiceAudioEngine.stop();
    setActivePlayer(null);
    setAudioError(null);
    setVoiceLoading(true);

    const bundle = await voiceAudioEngine.decodeBlob(file, file.name);
    setVoiceLoading(false);
    if (bundle) {
      setVoiceSourceId('custom');
      setVoiceBundle(bundle);
      const startPos = bundle.voiceData.firstSpeechSec || 0;
      setCleanTimeSec(startPos);
      setNoisyTimeSec(startPos);
    } else {
      setAudioError(voiceAudioEngine.lastError || 'Unable to decode uploaded audio file.');
    }
  }, []);

  // Microphone recording
  const stopMicrophoneRecording = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setIsRecording(false);
  }, []);

  const startMicrophoneRecording = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setAudioError('Microphone recording is not supported in this browser.');
      return;
    }

    voiceAudioEngine.stop();
    setActivePlayer(null);
    setAudioError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];

      const mimeCandidate = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(m));

      const recorder = mimeCandidate
        ? new MediaRecorder(stream, { mimeType: mimeCandidate })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          recordedChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;

        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        recordedChunksRef.current = [];

        if (blob.size < 256) {
          setAudioError('Recording was too short. Please speak for at least 1 second.');
          return;
        }

        setVoiceLoading(true);
        const bundle = await voiceAudioEngine.decodeBlob(blob, 'My Recorded Voice');
        setVoiceLoading(false);
        if (bundle) {
          setVoiceSourceId('custom');
          setVoiceBundle(bundle);
          const startPos = bundle.voiceData.firstSpeechSec || 0;
          setCleanTimeSec(startPos);
          setNoisyTimeSec(startPos);
        } else {
          setAudioError(
            voiceAudioEngine.lastError || 'Could not process recorded microphone audio.'
          );
        }
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev + 1 >= 20) {
            stopMicrophoneRecording();
            return 20;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      setIsRecording(false);
      setAudioError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow mic access or upload an audio file.'
          : err?.message || 'Unable to access microphone.'
      );
    }
  }, [stopMicrophoneRecording]);

  const handleReset = useCallback(() => {
    if (isRecording) stopMicrophoneRecording();
    voiceAudioEngine.stop();
    setActivePlayer(null);
    setSelectedSnrId('20');
    setLastNumericSnrDb(20);
    setNoiseEnabled(true);
    setVolume(0.85);
    setViewScope('window');
    handleSelectVoicePreset('speaker2');
  }, [isRecording, stopMicrophoneRecording, handleSelectVoicePreset]);

  const noisyStatusSummary =
    !noiseEnabled || effectiveSnrDb === null
      ? 'No Noise · Original clear voice'
      : `${effectiveSnrDb} dB · ${activeSnrOption.description}`;

  const inlineMeta = `${voiceData?.label || 'Loading audio'} · ${noisyStatusSummary}`;

  const simulationContent = (
    <div className="w-full flex flex-col gap-3.5">
      <SimMainRow className="lg:grid-cols-[minmax(0,1fr)_270px] xl:grid-cols-[minmax(0,1fr)_286px]">
        <SimGraphsColumn>
          {audioError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-sans text-[13px] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{audioError}</span>
            </div>
          )}

          {/* 1. INDEPENDENT AUDIO PLAYERS */}
          <section
            aria-label="Audio Comparison Players"
            className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
          >
            {/* Player 1: Original Clean Voice */}
            <div
              className={`bg-[#FFFFFF] border rounded-2xl p-4 space-y-3 transition-colors ${
                activePlayer === 'clean' ? 'border-[#7C3AED]' : 'border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
                    Original Clean Voice
                  </h2>
                  <p className="font-sans text-[12.5px] text-[#64748B] truncate">
                    {voiceLoading ? 'Loading voice recording...' : voiceData?.label}
                  </p>
                </div>
                <span className="font-mono text-[12px] font-semibold text-[#7C3AED] tabular-nums shrink-0">
                  {formatClock(cleanTimeSec)} / {formatClock(duration)}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0.1, duration)}
                step={0.05}
                value={Math.min(duration, cleanTimeSec)}
                onChange={(e) => handleSeekClean(parseFloat(e.target.value), true)}
                disabled={!voiceData || voiceLoading}
                aria-label="Original clean voice timeline"
                className="w-full cursor-pointer"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleCleanPlayer}
                  disabled={!voiceData || voiceLoading}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border font-sans text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    activePlayer === 'clean'
                      ? 'border-[#7C3AED] bg-[#7C3AED] text-[#FFFFFF]'
                      : 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
                  }`}
                >
                  {activePlayer === 'clean' ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" />
                      <span>Pause Original</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" />
                      <span>Play Original Voice</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReplayClean}
                  disabled={!voiceData || voiceLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] font-sans text-[13px] font-semibold text-[#334155] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Replay</span>
                </button>
              </div>
            </div>

            {/* Player 2: Noisy Received Voice */}
            <div
              className={`bg-[#FFFFFF] border rounded-2xl p-4 space-y-3 transition-colors ${
                activePlayer === 'noisy' ? 'border-[#EA580C]' : 'border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-title text-[15px] font-bold text-[#0F172A]">
                    Noisy Received Voice
                  </h2>
                  <p className="font-sans text-[12.5px] font-medium truncate text-[#EA580C]">
                    {noisyStatusSummary}
                  </p>
                </div>
                <span className="font-mono text-[12px] font-semibold text-[#0D9488] tabular-nums shrink-0">
                  {formatClock(noisyTimeSec)} / {formatClock(duration)}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0.1, duration)}
                step={0.05}
                value={Math.min(duration, noisyTimeSec)}
                onChange={(e) => handleSeekNoisy(parseFloat(e.target.value), true)}
                disabled={!voiceData || voiceLoading}
                aria-label="Noisy received voice timeline"
                className="w-full cursor-pointer"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleNoisyPlayer}
                  disabled={!voiceData || voiceLoading}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border font-sans text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    activePlayer === 'noisy'
                      ? 'border-[#EA580C] bg-[#EA580C] text-[#FFFFFF]'
                      : 'border-[#0D9488] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]'
                  }`}
                >
                  {activePlayer === 'noisy' ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" />
                      <span>Pause Noisy</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" />
                      <span>Play Noisy Voice</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReplayNoisy}
                  disabled={!voiceData || voiceLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] font-sans text-[13px] font-semibold text-[#334155] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Replay</span>
                </button>
              </div>
            </div>
          </section>

          {/* 2. SNR SELECTOR + NOISE ON/OFF */}
          <section
            aria-label="SNR Level Selection"
            className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-title text-[14.5px] font-bold text-[#0F172A]">
                Signal-to-Noise Ratio (SNR)
              </h2>

              <button
                type="button"
                onClick={handleToggleNoiseOnOff}
                disabled={!voiceData || voiceLoading}
                aria-pressed={noiseEnabled}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-sans text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  noiseEnabled
                    ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
                }`}
              >
                {noiseEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>Noise: {noiseEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {SNR_LEVELS.map((opt) => {
                const isSelected =
                  opt.snrDb === null
                    ? !noiseEnabled || selectedSnrId === 'clean'
                    : noiseEnabled && selectedSnrId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!voiceData || voiceLoading}
                    onClick={() => handleSelectSnr(opt)}
                    className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                      isSelected
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] shadow-[0_1px_2px_rgba(124,58,237,0.12)]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:border-[#C4B5FD] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="font-mono text-[13px] font-bold leading-tight tabular-nums">
                      {opt.label}
                    </div>
                    <div className="font-sans text-[11px] text-[#64748B] leading-snug mt-0.5 line-clamp-2">
                      {opt.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. LIVELY SCROLLING WAVEFORMS + 45MS OSCILLOSCOPE */}
          <section aria-label="Voice Waveforms" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-title text-[14.5px] font-bold text-[#0F172A]">
                  Voice Waveforms
                </h2>
                <span className="font-mono text-[12px] text-[#64748B] tabular-nums">
                  Amplitude ±{sharedYBound.toFixed(2)}
                </span>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setViewScope('window')}
                  className={`px-2.5 py-1 rounded-lg font-sans text-[12px] font-semibold transition-colors cursor-pointer ${
                    viewScope === 'window'
                      ? 'bg-[#7C3AED] text-[#FFFFFF]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Scrolling 2s
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope('full')}
                  className={`px-2.5 py-1 rounded-lg font-sans text-[12px] font-semibold transition-colors cursor-pointer ${
                    viewScope === 'full'
                      ? 'bg-[#7C3AED] text-[#FFFFFF]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Full Clip
                </button>
              </div>
            </div>

            <VoiceWaveformCanvas
              title="Original Voice"
              equationTag="x(t)"
              statusText={voiceData ? `${formatClock(cleanTimeSec)} / ${formatClock(duration)}` : 'Loading...'}
              samples={voiceData?.samples || null}
              sampleRate={voiceData?.sampleRate || 24000}
              duration={duration}
              windowStartSec={cleanWindow.windowStartSec}
              windowDurationSec={cleanWindow.windowDurationSec}
              currentTimeSec={cleanTimeSec}
              yBound={sharedYBound}
              strokeColor="#7C3AED"
              fillColor="rgba(124, 58, 237, 0.16)"
              playheadColor="#0F172A"
              isPlayingThis={activePlayer === 'clean'}
              oscilloscopeLabel="45ms Trace"
              onSeekTime={handleSeekClean}
            />

            <VoiceWaveformCanvas
              title="Noisy Voice"
              equationTag={
                noiseEnabled && effectiveSnrDb !== null ? 'y(t) = x(t) + w(t)' : 'y(t) = x(t)'
              }
              statusText={`${formatClock(noisyTimeSec)} / ${formatClock(duration)} · ${noisyStatusSummary}`}
              samples={noisyMix.noisySamples}
              sampleRate={voiceData?.sampleRate || 24000}
              duration={duration}
              windowStartSec={noisyWindow.windowStartSec}
              windowDurationSec={noisyWindow.windowDurationSec}
              currentTimeSec={noisyTimeSec}
              yBound={sharedYBound}
              strokeColor={noiseEnabled && effectiveSnrDb !== null ? '#EA580C' : '#0D9488'}
              fillColor={
                noiseEnabled && effectiveSnrDb !== null
                  ? 'rgba(234, 88, 12, 0.18)'
                  : 'rgba(13, 148, 136, 0.16)'
              }
              playheadColor="#0F172A"
              isPlayingThis={activePlayer === 'noisy'}
              oscilloscopeLabel={noiseEnabled && effectiveSnrDb !== null ? 'Live AWGN' : '45ms Trace'}
              onSeekTime={handleSeekNoisy}
            />
          </section>

          {/* 4. LIVE MATHEMATICAL MEASUREMENTS */}
          <section
            aria-label="Signal and Noise Measurements"
            className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-3.5"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <MetricTile
                label="Signal Power (Ps)"
                value={voiceData ? voiceData.signalPower.toFixed(4) : '—'}
                valueColor="#7C3AED"
              />
              <MetricTile
                label="Noise Power (Pn)"
                value={
                  noiseEnabled && effectiveSnrDb !== null
                    ? noisyMix.noisePower.toFixed(4)
                    : '0.0000'
                }
                valueColor="#EA580C"
              />
              <MetricTile
                label="Measured SNR"
                value={
                  !noiseEnabled || effectiveSnrDb === null || !Number.isFinite(noisyMix.actualSnrDb)
                    ? 'Clean (∞ dB)'
                    : `${noisyMix.actualSnrDb.toFixed(1)} dB`
                }
                valueColor="#0D9488"
              />
              <MetricTile
                label="Noise Std Dev (σn)"
                value={
                  noiseEnabled && effectiveSnrDb !== null
                    ? `${noisyMix.noiseStd.toFixed(4)} (${Math.round(headroomScale * 100)}% scale)`
                    : '0.0000'
                }
                valueColor="#0284C7"
              />
            </div>
          </section>
        </SimGraphsColumn>

        {/* RIGHT PARAMETER SIDEBAR */}
        <SimAsidePanel ariaLabel="Voice Source and Noise Controls">
          <AsideSection title="Voice Source">
            <div className="grid grid-cols-1 gap-1.5">
              {Object.values(VOICE_PRESETS).map((preset) => {
                const isActive = voiceSourceId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectVoicePreset(preset.id)}
                    className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:border-[#C4B5FD] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="font-sans text-[12.5px] font-semibold truncate">
                      {preset.label}
                    </div>
                    <div className="font-sans text-[11px] text-[#64748B]">{preset.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </AsideSection>

          <AsideSection divider title="Add Other Voice">
            <div className="space-y-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startMicrophoneRecording}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#7C3AED] bg-[#F5F3FF] hover:bg-[#EDE9FE] font-sans text-[12.5px] font-semibold text-[#6D28D9] transition-colors cursor-pointer"
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span>Record Voice</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopMicrophoneRecording}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] font-sans text-[12.5px] font-semibold text-[#B91C1C] transition-colors cursor-pointer tabular-nums"
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>Stop Recording ({formatClock(recordSeconds)})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] font-sans text-[12.5px] font-semibold text-[#334155] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Upload Audio File</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {voiceSourceId === 'custom' && voiceData && (
                <div className="px-2.5 py-1.5 rounded-xl bg-[#F0FDFA] border border-[#CCFBF1] font-sans text-[11.5px] font-medium text-[#0F766E] truncate">
                  Active: {voiceData.label} ({formatClock(voiceData.duration)})
                </div>
              )}
            </div>
          </AsideSection>

          <AsideSection divider title="Audio Controls">
            {activePlayer && (
              <button
                type="button"
                onClick={stopCurrentAudioAndSaveTime}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] font-sans text-[12.5px] font-semibold transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>
                  Stop {activePlayer === 'clean' ? 'Original Voice' : 'Noisy Voice'}
                </span>
              </button>
            )}

            <ParamSlider
              id="m4-voice-volume"
              label="Volume"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={setVolume}
              displayValue={`${Math.round(volume * 100)}%`}
            />

            <button
              type="button"
              onClick={handleReset}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9] font-sans text-[12.5px] font-semibold text-[#334155] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Reset Simulation</span>
            </button>
          </AsideSection>

          <AsideSection divider title="AWGN Model">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-2 text-[12px] text-[#334155]">
              <FormulaMath math="y(t) = x(t) + w(t)" display />
              <FormulaMath math="P_n = \frac{P_s}{10^{\mathrm{SNR}_{\mathrm{dB}}/10}},\ \sigma_n = \sqrt{P_n}" display />
            </div>
          </AsideSection>
        </SimAsidePanel>
      </SimMainRow>
    </div>
  );

  return (
    <TopicShell
      moduleLabel="Module 4 · Section 4.1"
      title="Human Voice and Interactive Noise Simulation"
      description="Switch between human voices or add your own recording, and observe live AWGN effects across SNR levels from No Noise down to -5 dB."
      topicInlineMeta={inlineMeta}
      onAcademicReset={handleReset}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      disableCircuitTab
      simulationContent={simulationContent}
      notesContent={<ReferenceNotesView topicId="4.1" />}
    />
  );
}
