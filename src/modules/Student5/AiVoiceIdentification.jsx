import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mic,
  Square,
  RotateCcw,
  ChevronDown,
  AlertCircle,
  HelpCircle,
  Loader2,
  AudioLines,
  RefreshCw,
  VolumeX,
} from 'lucide-react';
import {
  preparePcmVoiceForAnalysis,
  prepareRecordedVoiceForAnalysis,
  MIN_RECORDING_SECONDS,
} from './voiceAnalysis.js';

import malePortrait from '../../assets/images/voice_portrait_male_1795253912522.jpg';
import femalePortrait from '../../assets/images/voice_portrait_female_1795253912546.jpg';
import childPortrait from '../../assets/images/voice_portrait_child_1795253911970.jpg';
import robotPortrait from '../../assets/images/voice_portrait_robot_1795253912373.jpg';

const MAX_RECORD_SECONDS = 20;
const FETCH_TIMEOUT_MS = 30000;

const VOICE_CATEGORY_META = {
  adult_male: {
    label: 'Adult male-like voice',
    portrait: malePortrait,
    alt: 'Realistic portrait of an adult man speaking',
    description: 'Lower fundamental vocal pitch and resonant chest-register formant spacing.',
  },
  adult_female: {
    label: 'Adult female-like voice',
    portrait: femalePortrait,
    alt: 'Realistic portrait of an adult woman speaking',
    description: 'Higher adult vocal fold pitch with brighter upper-formant harmonics.',
  },
  child: {
    label: 'Child-like voice',
    portrait: childPortrait,
    alt: 'Realistic portrait of a child speaking',
    description: 'Elevated fundamental frequency and shorter vocal tract formant spacing.',
  },
  synthetic_robotic: {
    label: 'Synthetic/robotic voice',
    portrait: robotPortrait,
    alt: 'Photorealistic portrait of a futuristic speaking robot',
    description: 'Synthetic vocoder timbre, robotic modulation, or artificial speech cadence.',
  },
  uncertain: {
    label: 'Voice type uncertain',
    portrait: null,
    alt: 'Uncertain voice classification',
    description: 'Speech was ambiguous or confidence fell below the classification threshold.',
  },
};

const STATE_LABELS = {
  idle: 'Idle',
  listening: 'Listening',
  recording: 'Recording',
  processing: 'Processing',
  result: 'Result',
  no_voice: 'No Voice Detected',
  uncertain: 'Uncertain',
  error: 'Error',
};

// Preload and decode all four character portraits once so appearance after detection is instant
let portraitsPreloaded = false;
const preloadedImages = [];
function preloadPortraits() {
  if (portraitsPreloaded || typeof window === 'undefined') return;
  portraitsPreloaded = true;
  [malePortrait, femalePortrait, childPortrait, robotPortrait].forEach((src) => {
    const img = new Image();
    img.src = src;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
    preloadedImages.push(img);
  });
}

function formatDurationSec(sec) {
  return `${Number(sec || 0).toFixed(1)}s`;
}

export default function AiVoiceIdentification({
  defaultExpanded = true,
  onVoiceRecorded = null,
  onVoiceReset = null,
}) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  // Explicit Pipeline State Machine:
  // 'idle' | 'listening' | 'recording' | 'processing' | 'result' | 'no_voice' | 'uncertain' | 'error'
  const [pipelineState, setPipelineState] = useState('idle');
  const [micActive, setMicActive] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState('Ready · Click Start Listening');
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [voiceActivityLevel, setVoiceActivityLevel] = useState(0);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [detectionResult, setDetectionResult] = useState(null);
  const [selectedPortrait, setSelectedPortrait] = useState(null);
  const [confidence, setConfidence] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [recordedPreviewSamples, setRecordedPreviewSamples] = useState(null);
  const [portraitLoadFailed, setPortraitLoadFailed] = useState(false);
  const [canRetryClassification, setCanRetryClassification] = useState(false);

  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const processorRef = useRef(null);
  const muteGainRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const pcmChunksRef = useRef([]);
  const blobChunksRef = useRef([]);
  const sampleRateRef = useRef(48000);
  const rafRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const recordStartMsRef = useRef(0);
  const stoppingRef = useRef(false);
  const abortControllerRef = useRef(null);
  const lastPreparedPayloadRef = useRef(null);
  const pipelineStateRef = useRef('idle');
  const isMountedRef = useRef(true);

  useEffect(() => {
    pipelineStateRef.current = pipelineState;
  }, [pipelineState]);

  useEffect(() => {
    preloadPortraits();
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const stopLiveAudioPipeline = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (muteGainRef.current) {
      try {
        muteGainRef.current.disconnect();
      } catch {
        // ignore
      }
      muteGainRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setMicActive(false);
    setIsVoiceActive(false);
    setVoiceActivityLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopLiveAudioPipeline();
    };
  }, [stopLiveAudioPipeline]);

  const drawStaticWaveform = useCallback((samples) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 480;
    const height = canvas.clientHeight || 92;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    const midY = height / 2;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    if (samples && samples.length > 0) {
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      const stepX = width / Math.max(1, samples.length - 1);
      for (let i = 0; i < samples.length; i++) {
        const x = i * stepX;
        const y = midY - Math.max(-1, Math.min(1, samples[i])) * (height * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }, []);

  const isRecording = pipelineState === 'recording';
  const isListening = pipelineState === 'listening';
  const isProcessing = pipelineState === 'processing';

  useEffect(() => {
    if (!isRecording && isExpanded) {
      drawStaticWaveform(recordedPreviewSamples);
    }
  }, [isRecording, isExpanded, recordedPreviewSamples, drawStaticWaveform]);

  const classifyPreparedPayload = useCallback(async (prepared) => {
    if (!isMountedRef.current) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      setPipelineState('processing');
      setAnalysisStatus('Classifying voice profile...');
      setErrorMessage(null);

      const response = await fetch('/api/voice-identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          audioBase64: prepared.wavBase64,
          mimeType: prepared.mimeType,
          durationSec: prepared.metrics.durationSec,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!isMountedRef.current) return;

      if (!response.ok) {
        throw new Error(
          payload?.error || `Voice classifier error (${response.status}).`
        );
      }

      if (payload.status === 'no_voice' || payload.isSpeechDetected === false) {
        setPipelineState('no_voice');
        setDetectionResult({
          category: 'uncertain',
          label: 'No Voice Detected',
          reasoning:
            payload.reasoning ||
            'No clear speech or vocal activity was detected in the recording.',
          metrics: prepared.metrics,
        });
        setSelectedPortrait(null);
        setConfidence(null);
        setCanRetryClassification(false);
        setAnalysisStatus('No clear speech detected');
        return;
      }

      const categoryKey = VOICE_CATEGORY_META[payload.category]
        ? payload.category
        : 'uncertain';
      const meta = VOICE_CATEGORY_META[categoryKey];
      const modelConf =
        typeof payload.confidence === 'number' && Number.isFinite(payload.confidence)
          ? Math.max(0, Math.min(1, payload.confidence))
          : null;

      if (categoryKey === 'uncertain' || payload.status === 'uncertain') {
        setPipelineState('uncertain');
        setDetectionResult({
          category: 'uncertain',
          label: meta.label,
          transcript: typeof payload.transcript === 'string' ? payload.transcript.trim() : '',
          reasoning: payload.reasoning || meta.description,
          metrics: prepared.metrics,
          model: payload.model || null,
        });
        setSelectedPortrait(null);
        setConfidence(null);
        setCanRetryClassification(true);
        setAnalysisStatus('Voice type uncertain');
        return;
      }

      setPipelineState('result');
      setDetectionResult({
        category: categoryKey,
        label: meta.label,
        transcript: typeof payload.transcript === 'string' ? payload.transcript.trim() : '',
        reasoning: payload.reasoning || meta.description,
        metrics: prepared.metrics,
        model: payload.model || null,
      });
      setSelectedPortrait(meta.portrait);
      setConfidence(modelConf);
      setCanRetryClassification(false);
      setAnalysisStatus(`Identified · ${meta.label}`);
    } catch (err) {
      if (!isMountedRef.current) return;
      const isTimeout = err?.name === 'AbortError';
      setPipelineState('error');
      setErrorMessage(
        isTimeout
          ? 'Voice classification timed out after 30 seconds. Click Retry Analysis to try again.'
          : err?.message || 'Unable to classify recorded voice.'
      );
      setCanRetryClassification(Boolean(lastPreparedPayloadRef.current?.wavBase64));
      setAnalysisStatus(isTimeout ? 'Classification timed out' : 'Classification failed');
    } finally {
      clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, []);

  const finalizeAndAnalyzeCapture = useCallback(
    async (pcmChunks, sampleRate, backupBlob, elapsedSec) => {
      if (!isMountedRef.current) return;
      setPipelineState('processing');
      setAnalysisStatus('Preprocessing & checking voice activity...');
      setErrorMessage(null);
      setPortraitLoadFailed(false);

      try {
        let prepared;
        if (pcmChunks && pcmChunks.length > 0) {
          prepared = preparePcmVoiceForAnalysis(pcmChunks, sampleRate);
        } else if (backupBlob && backupBlob.size > 0) {
          prepared = await prepareRecordedVoiceForAnalysis(backupBlob);
        } else {
          throw new Error('No audio samples were captured from the microphone.');
        }

        if (!isMountedRef.current) return;

        const finalDuration = prepared.metrics.durationSec || elapsedSec;
        setRecordingDuration(finalDuration);
        setRecordedPreviewSamples(prepared.previewSamples);

        if (prepared.noVoiceDetected) {
          lastPreparedPayloadRef.current = null;
          setCanRetryClassification(false);
          setPipelineState('no_voice');
          setDetectionResult({
            category: 'uncertain',
            label: 'No Voice Detected',
            reasoning: prepared.tooShort
              ? `Recording duration (${finalDuration.toFixed(1)}s) is shorter than the ${MIN_RECORDING_SECONDS}s minimum. Please speak for at least 1–2 seconds.`
              : 'Only silence or low-level background noise was captured. Please speak clearly closer to your microphone.',
            metrics: prepared.metrics,
          });
          setSelectedPortrait(null);
          setConfidence(null);
          setAnalysisStatus(
            prepared.tooShort ? 'Recording too short' : 'No voice detected (silence/noise)'
          );
          return;
        }

        // Load recorded listening voice into the Original & Recovered playback cards
        if (onVoiceRecorded && prepared.playbackAudio) {
          onVoiceRecorded(prepared.playbackAudio);
        }

        lastPreparedPayloadRef.current = prepared;
        await classifyPreparedPayload(prepared);
      } catch (err) {
        if (!isMountedRef.current) return;
        setPipelineState('error');
        setErrorMessage(err?.message || 'Failed to process captured microphone audio.');
        setCanRetryClassification(false);
        setAnalysisStatus('Audio processing failed');
      }
    },
    [classifyPreparedPayload, onVoiceRecorded]
  );

  const handleStopListening = useCallback(() => {
    if (stoppingRef.current || pipelineStateRef.current !== 'recording') return;
    stoppingRef.current = true;

    const elapsedSec = Math.max(0, (performance.now() - recordStartMsRef.current) / 1000);
    const capturedPcm = pcmChunksRef.current.slice();
    const capturedRate = sampleRateRef.current;

    let pcmMaxAbs = 0;
    for (let c = 0; c < capturedPcm.length; c++) {
      const chunk = capturedPcm[c];
      for (let i = 0; i < chunk.length; i++) {
        const a = Math.abs(chunk[i]);
        if (a > pcmMaxAbs) pcmMaxAbs = a;
      }
    }

    const recorder = mediaRecorderRef.current;
    if (capturedPcm.length > 0 && (pcmMaxAbs > 1e-6 || !recorder || recorder.state === 'inactive')) {
      // Primary deterministic path: non-silent PCM samples already collected cleanly
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      stopLiveAudioPipeline();
      finalizeAndAnalyzeCapture(capturedPcm, capturedRate, null, elapsedSec);
      return;
    }

    // Fallback to MediaRecorder blob if PCM callback didn't capture audio
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        stopLiveAudioPipeline();
        const blob = new Blob(blobChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        finalizeAndAnalyzeCapture([], capturedRate, blob, elapsedSec);
      };
      try {
        recorder.stop();
      } catch {
        stopLiveAudioPipeline();
        finalizeAndAnalyzeCapture(capturedPcm, capturedRate, null, elapsedSec);
      }
    } else {
      stopLiveAudioPipeline();
      finalizeAndAnalyzeCapture(capturedPcm, capturedRate, null, elapsedSec);
    }
  }, [stopLiveAudioPipeline, finalizeAndAnalyzeCapture]);

  const handleStartListening = async () => {
    if (isListening || isRecording || isProcessing) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPipelineState('error');
      setErrorMessage('Microphone access is not supported in this browser.');
      setAnalysisStatus('Microphone unavailable');
      return;
    }

    stoppingRef.current = false;
    lastPreparedPayloadRef.current = null;
    setCanRetryClassification(false);
    setErrorMessage(null);
    setDetectionResult(null);
    setSelectedPortrait(null);
    setConfidence(null);
    setRecordedPreviewSamples(null);
    setRecordingDuration(0);
    setPortraitLoadFailed(false);
    if (onVoiceReset) onVoiceReset();

    setPipelineState('listening');
    setAnalysisStatus('Requesting microphone permission...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      setMicActive(true);

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      audioCtxRef.current = audioCtx;
      sampleRateRef.current = audioCtx.sampleRate || 48000;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Direct PCM capture node (keeps audio strictly in memory, zero speaker output via muteGain=0)
      pcmChunksRef.current = [];
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      const muteGain = audioCtx.createGain();
      muteGain.gain.value = 0;

      processor.onaudioprocess = (ev) => {
        if (stoppingRef.current) return;
        const input = ev.inputBuffer.getChannelData(0);
        if (input && input.length > 0) {
          pcmChunksRef.current.push(new Float32Array(input));
        }
      };

      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(audioCtx.destination);
      processorRef.current = processor;
      muteGainRef.current = muteGain;

      // Backup MediaRecorder in case a browser restricts ScriptProcessorNode
      blobChunksRef.current = [];
      if (typeof MediaRecorder !== 'undefined') {
        try {
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              blobChunksRef.current.push(ev.data);
            }
          };
          recorder.start(250);
          mediaRecorderRef.current = recorder;
        } catch {
          mediaRecorderRef.current = null;
        }
      }

      recordStartMsRef.current = performance.now();
      setPipelineState('recording');
      setAnalysisStatus('Recording · Speak clearly into your microphone');

      timerIntervalRef.current = setInterval(() => {
        const elapsed = (performance.now() - recordStartMsRef.current) / 1000;
        if (isMountedRef.current) {
          setRecordingDuration(elapsed);
        }
        if (elapsed >= MAX_RECORD_SECONDS && !stoppingRef.current) {
          handleStopListening();
        }
      }, 100);

      const timeDomain = new Float32Array(analyser.fftSize);
      const renderLive = () => {
        if (!analyserRef.current || !isMountedRef.current) return;
        analyserRef.current.getFloatTimeDomainData(timeDomain);

        let sumSq = 0;
        for (let i = 0; i < timeDomain.length; i++) {
          sumSq += timeDomain[i] * timeDomain[i];
        }
        const rms = Math.sqrt(sumSq / timeDomain.length);
        const normalizedLevel = Math.min(1, rms * 6.5);
        setVoiceActivityLevel(normalizedLevel);
        setIsVoiceActive(rms > 0.014);

        const canvas = canvasRef.current;
        if (canvas) {
          const dpr = window.devicePixelRatio || 1;
          const width = canvas.clientWidth || 480;
          const height = canvas.clientHeight || 92;
          if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
            canvas.width = width * dpr;
            canvas.height = height * dpr;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);

            const midY = height / 2;
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, midY);
            ctx.lineTo(width, midY);
            ctx.stroke();

            ctx.strokeStyle = rms > 0.014 ? '#2563EB' : '#94A3B8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const stride = Math.max(1, Math.floor(timeDomain.length / 200));
            const count = Math.floor(timeDomain.length / stride);
            const stepX = width / Math.max(1, count - 1);
            for (let i = 0; i < count; i++) {
              const x = i * stepX;
              const sample = timeDomain[i * stride];
              const y = midY - Math.max(-1, Math.min(1, sample * 1.8)) * (height * 0.42);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();
          }
        }

        rafRef.current = window.requestAnimationFrame(renderLive);
      };
      rafRef.current = window.requestAnimationFrame(renderLive);
    } catch (err) {
      stopLiveAudioPipeline();
      setPipelineState('error');
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setErrorMessage(
          'Microphone permission was denied. Allow microphone access in your browser site settings and try again.'
        );
        setAnalysisStatus('Permission denied');
      } else if (err?.name === 'NotFoundError') {
        setErrorMessage('No microphone input device was found. Connect a microphone and try again.');
        setAnalysisStatus('No microphone found');
      } else {
        setErrorMessage(err?.message || 'Unable to start microphone listening.');
        setAnalysisStatus('Microphone error');
      }
    }
  };

  const handleRetryAnalysis = () => {
    if (isProcessing || isRecording) return;
    if (lastPreparedPayloadRef.current?.wavBase64) {
      classifyPreparedPayload(lastPreparedPayloadRef.current);
    } else {
      handleStartListening();
    }
  };

  const handleReset = () => {
    stoppingRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopLiveAudioPipeline();
    pcmChunksRef.current = [];
    blobChunksRef.current = [];
    lastPreparedPayloadRef.current = null;
    setCanRetryClassification(false);
    setPipelineState('idle');
    setRecordingDuration(0);
    setVoiceActivityLevel(0);
    setIsVoiceActive(false);
    setDetectionResult(null);
    setSelectedPortrait(null);
    setConfidence(null);
    setErrorMessage(null);
    setRecordedPreviewSamples(null);
    setPortraitLoadFailed(false);
    setAnalysisStatus('Ready · Click Start Listening');
    if (onVoiceReset) onVoiceReset();
  };

  const stateDisplay = STATE_LABELS[pipelineState] || 'Idle';
  const isUncertain = pipelineState === 'uncertain';
  const isNoVoice = pipelineState === 'no_voice';

  return (
    <section
      aria-label="AI Voice Identification"
      className="glass-panel rounded-2xl overflow-hidden text-[#0F172A]"
    >
      {/* Button-form header that expands and collapses independently */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left bg-transparent hover:bg-[#F1F5F9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7C3AED]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#7C3AED] text-[#FFFFFF] flex items-center justify-center shrink-0">
            <AudioLines className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-title text-[17px] font-semibold text-[#334155]">
                AI Voice Identification
              </span>
              <span className="text-[14px] font-mono font-medium text-[#7C3AED]">· {stateDisplay}</span>
            </div>
            <p className="text-[14px] text-[#64748B] mt-0.5 truncate">
              Independent microphone voice classifier · Idle → Listening → Recording → Processing → Result
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#CBD5E1] text-[14px] font-medium text-[#0F172A] whitespace-nowrap shrink-0">
          <span>{isExpanded ? 'Collapse' : 'Open AI Voice ID'}</span>
          <ChevronDown
            className={`w-4 h-4 text-[#7C3AED] transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-[#E2E8F0] p-4 sm:p-5 space-y-4">
          {/* Controls & Live State Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartListening}
                disabled={isListening || isRecording || isProcessing}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <Mic className="w-4 h-4" />
                <span>Start Listening</span>
              </button>

              <button
                type="button"
                onClick={handleStopListening}
                disabled={!isRecording}
                className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-[#FFFFFF] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
              >
                <Square className="w-4 h-4" />
                <span>Stop Listening</span>
              </button>

              {(pipelineState === 'error' || pipelineState === 'uncertain') &&
                canRetryClassification && (
                  <button
                    type="button"
                    onClick={handleRetryAnalysis}
                    disabled={isProcessing}
                    className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#7C3AED] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retry Analysis</span>
                  </button>
                )}

              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <RotateCcw className="w-4 h-4 text-[#7C3AED]" />
                <span>Reset</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[14px] text-[#475569]">
              <span>
                State: <strong className="font-medium text-[#0F172A]">{stateDisplay}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Mic: <strong className="font-medium text-[#0F172A]">{micActive ? 'Active' : 'Inactive'}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Duration:{' '}
                <strong className="font-mono font-medium text-[#7C3AED] tabular-nums">
                  {formatDurationSec(recordingDuration)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Status: <strong className="font-medium text-[#7C3AED]">{analysisStatus}</strong>
              </span>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 border border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B] rounded-2xl px-4 py-3 text-[14px] font-medium"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-[#991B1B] shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              {canRetryClassification && (
                <button
                  type="button"
                  onClick={handleRetryAnalysis}
                  className="px-3 py-1 rounded-lg bg-[#FFFFFF] border border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEF2F2] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Main 2-column Responsive Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left: Audio Waveform & Voice Activity Visualization */}
            <div className="lg:col-span-7 glass-row rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-title text-[17px] font-semibold text-[#334155]">
                  Microphone Waveform &amp; Voice Activity
                </h4>
                <span className="text-[14px] font-medium text-[#7C3AED]">
                  {isRecording
                    ? isVoiceActive
                      ? 'Speech Detected'
                      : 'Listening (Quiet)'
                    : isProcessing
                    ? 'Processing Audio'
                    : recordedPreviewSamples
                    ? 'Captured Waveform'
                    : 'Awaiting Input'}
                </span>
              </div>

              <div className="w-full h-24 rounded-xl overflow-hidden border border-[#E2E8F0] plot-stage-light">
                <canvas
                  ref={canvasRef}
                  className="w-full h-full block"
                  aria-label="Live microphone audio waveform"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[14px]">
                  <span className="text-[#475569] font-medium">Voice Activity Level</span>
                  <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                    {isRecording
                      ? `${Math.round(voiceActivityLevel * 100)}%`
                      : detectionResult?.metrics
                      ? `${Math.round(detectionResult.metrics.voicedRatio * 100)}% voiced`
                      : '0%'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      isVoiceActive ? 'bg-[#7C3AED]' : 'bg-[#94A3B8]'
                    }`}
                    style={{
                      width: `${
                        isRecording
                          ? Math.round(voiceActivityLevel * 100)
                          : detectionResult?.metrics
                          ? Math.min(100, Math.round(detectionResult.metrics.voicedRatio * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Right: Detection Result Panel */}
            <div className="lg:col-span-5 glass-row rounded-2xl p-4 flex flex-col justify-between min-h-[220px]">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
                <h4 className="font-title text-[17px] font-semibold text-[#334155]">
                  Detection Result
                </h4>
                <span className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
                  {recordingDuration > 0 ? formatDurationSec(recordingDuration) : '--'}
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center py-3">
                <AnimatePresence mode="wait">
                  {isProcessing ? (
                    <motion.div
                      key="processing"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="flex flex-col items-center text-center gap-2.5 py-4"
                    >
                      <Loader2 className="w-7 h-7 text-[#7C3AED] animate-spin" />
                      <div className="text-[15px] font-semibold text-[#0F172A]">
                        {analysisStatus}
                      </div>
                      <p className="text-[14px] text-[#64748B] max-w-xs">
                        Running voice activity validation and acoustic classification...
                      </p>
                    </motion.div>
                  ) : detectionResult ? (
                    <motion.div
                      key={`${pipelineState}-${detectionResult.category}`}
                      initial={{ opacity: 0, scale: 0.94, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full flex flex-col sm:flex-row items-center gap-4"
                    >
                      {selectedPortrait && !portraitLoadFailed ? (
                        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-[#CBD5E1] bg-[#F8FAFC] shrink-0 shadow-xs">
                          <img
                            src={selectedPortrait}
                            alt={
                              VOICE_CATEGORY_META[detectionResult.category]?.alt ||
                              'Detected speaker portrait'
                            }
                            referrerPolicy="no-referrer"
                            onError={() => setPortraitLoadFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] flex flex-col items-center justify-center gap-1.5 shrink-0 text-[#475569] p-3 text-center">
                          {isNoVoice ? (
                            <VolumeX className="w-8 h-8 text-[#7C3AED]" />
                          ) : (
                            <HelpCircle className="w-8 h-8 text-[#7C3AED]" />
                          )}
                          <span className="text-[14px] font-medium text-[#334155]">
                            {isNoVoice ? 'No Voice' : isUncertain ? 'Uncertain' : 'Speaker'}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                        <div>
                          <div className="text-[14px] font-medium text-[#7C3AED]">
                            {isNoVoice
                              ? 'Silence / Insufficient Speech'
                              : isUncertain
                              ? 'Classification Uncertain'
                              : 'Detected Voice Category'}
                          </div>
                          <div className="font-title text-[17px] font-semibold text-[#0F172A] mt-0.5">
                            {detectionResult.label}
                          </div>
                        </div>

                        <p className="text-[14px] text-[#475569] leading-[1.5]">
                          {detectionResult.reasoning}
                        </p>

                        {detectionResult.transcript && (
                          <p className="text-[14px] text-[#334155] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 italic line-clamp-2">
                            Heard: &ldquo;{detectionResult.transcript}&rdquo;
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-[14px] text-[#475569] pt-1 border-t border-[#E2E8F0]">
                          {confidence !== null && (
                            <span className="tabular-nums">
                              Confidence:{' '}
                              <strong className="font-mono font-medium text-[#7C3AED]">
                                {Math.round(confidence * 100)}%
                              </strong>
                            </span>
                          )}
                          <span className="tabular-nums">
                            Duration:{' '}
                            <strong className="font-mono font-medium text-[#7C3AED]">
                              {formatDurationSec(recordingDuration)}
                            </strong>
                          </span>
                          {detectionResult.metrics?.medianPitchHz && (
                            <span className="tabular-nums">
                              Est. Pitch:{' '}
                              <strong className="font-mono font-medium text-[#7C3AED]">
                                {detectionResult.metrics.medianPitchHz} Hz
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center space-y-1.5 py-4 px-2"
                    >
                      <div className="text-[15px] font-semibold text-[#0F172A]">
                        {isRecording
                          ? 'Recording microphone audio...'
                          : isListening
                          ? 'Requesting microphone...'
                          : 'No voice analyzed yet'}
                      </div>
                      <p className="text-[14px] text-[#64748B] max-w-xs mx-auto">
                        {isRecording
                          ? `Speak naturally for at least ${MIN_RECORDING_SECONDS}s, then click Stop Listening.`
                          : 'Click Start Listening, speak into your microphone, then click Stop Listening.'}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
