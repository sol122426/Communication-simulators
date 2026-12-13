import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  Pause,
  Volume2,
  Radio,
  Waves,
  SlidersHorizontal,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';

function formatTime(seconds) {
  const safe = Math.max(0, seconds || 0);
  if (safe < 10) {
    return `${safe.toFixed(1)}s`;
  }
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function sampleBufferAtTime(samples, sampleRate, tSec) {
  if (!samples || samples.length === 0) return 0;
  const pos = tSec * sampleRate;
  if (pos < 0 || pos >= samples.length - 1) {
    if (pos >= 0 && pos < samples.length) return samples[Math.floor(pos)];
    return 0;
  }
  const i0 = Math.floor(pos);
  const frac = pos - i0;
  return samples[i0] + (samples[i0 + 1] - samples[i0]) * frac;
}

/**
 * Compute accurate 30 ms time-domain slice of m(t) and coherently demodulated y(t)
 * around cursorSec, matching all active Voice Regulation parameters.
 */
function computeVoiceWaveformWindow({
  samples,
  sampleRate,
  duration,
  cursorSec,
  Am,
  Ac,
  phiDeg,
  signalMode,
  lpfCutoffHz,
  noiseEnabled,
  snrDb,
  noiseSeedOffset = 0,
}) {
  const windowSec = 0.03; // 30 ms oscilloscope window
  const warmupSec = 0.015; // 15 ms filter warm-up before window start
  const numPts = 512;
  const warmupPts = 256;
  const totalPts = warmupPts + numPts;
  const dt = windowSec / numPts;

  const maxStart = Math.max(0, duration - windowSec);
  const winStart = Math.max(0, Math.min(maxStart, cursorSec - windowSec * 0.25));

  const polarity = signalMode === 'invert' ? -1 : 1;
  const isCrisp = signalMode === 'crisp';

  // 1st-order HPF coefficient for crisp voice mode (~300 Hz)
  const rcHpf = 1 / (2 * Math.PI * 300);
  const alphaHpf = rcHpf / (rcHpf + dt);

  // 2nd-order Butterworth LPF coefficients for demodulated recovery
  const fsSim = 1 / dt;
  const safeFc = Math.min(lpfCutoffHz, fsSim * 0.45);
  const omega = Math.tan((Math.PI * safeFc) / fsSim);
  const omega2 = omega * omega;
  const denom = 1 + Math.SQRT2 * omega + omega2;
  const b0 = omega2 / denom;
  const b1 = (2 * omega2) / denom;
  const b2 = omega2 / denom;
  const a1 = (2 * (omega2 - 1)) / denom;
  const a2 = (1 - Math.SQRT2 * omega + omega2) / denom;

  const phiRad = (phiDeg * Math.PI) / 180;
  const demodGain = Ac * Math.cos(phiRad);

  const tValues = new Float64Array(numPts);
  const mValues = new Float64Array(numPts);
  const yValues = new Float64Array(numPts);
  const refOverlay = new Float64Array(numPts);

  let prevRaw = 0;
  let prevHpf = 0;
  let lpfX1 = 0;
  let lpfX2 = 0;
  let lpfY1 = 0;
  let lpfY2 = 0;

  const noiseStd =
    noiseEnabled && snrDb >= 0
      ? Math.max(0, 0.35 * Am * Ac * Math.pow(10, -snrDb / 20))
      : 0;

  for (let i = 0; i < totalPts; i++) {
    const tAbs = winStart - warmupSec + i * dt;
    const raw = sampleBufferAtTime(samples, sampleRate, tAbs);

    // Apply Message Signal regulation
    let regulated = raw * Am * polarity;
    if (isCrisp) {
      const hp = alphaHpf * (prevHpf + regulated - prevRaw);
      prevRaw = regulated;
      prevHpf = hp;
      regulated = hp * 1.15;
    }

    // Coherent demodulated input before LPF: Ac * cos(phi) * m(t) + optional AWGN
    let demodInput = regulated * demodGain;
    if (noiseEnabled && noiseStd > 0) {
      // Deterministic pseudo-random noise seeded by sample index + playback offset
      const s1 = Math.sin((i + noiseSeedOffset * 97) * 12.9898) * 43758.5453;
      const s2 = Math.sin((i + noiseSeedOffset * 53 + 19) * 78.233) * 29431.1234;
      const u1 = Math.max(1e-6, s1 - Math.floor(s1));
      const u2 = s2 - Math.floor(s2);
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      demodInput += z * noiseStd;
    }

    const yFiltered =
      b0 * demodInput + b1 * lpfX1 + b2 * lpfX2 - a1 * lpfY1 - a2 * lpfY2;
    lpfX2 = lpfX1;
    lpfX1 = demodInput;
    lpfY2 = lpfY1;
    lpfY1 = yFiltered;

    if (i >= warmupPts) {
      const outIdx = i - warmupPts;
      tValues[outIdx] = winStart + outIdx * dt;
      mValues[outIdx] = regulated;
      yValues[outIdx] = yFiltered;
      refOverlay[outIdx] = regulated * Ac;
    }
  }

  return { tValues, mValues, yValues, refOverlay, winStart, windowSec };
}

/**
 * HiDPI live oscilloscope canvas styled to match the simulator's WaveformCanvas.
 */
function LiveVoiceWaveformCanvas({
  tValues,
  yValues,
  overlayValues = null,
  yMin = -2.2,
  yMax = 2.2,
  color = '#0369A1',
  yAxisLabel = 'Amplitude (V)',
  isActive = false,
  emptyText = 'Listen with microphone above to view waveform',
}) {
  const canvasRef = useRef(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w <= 0 || h <= 0) return;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const padL = 56;
    const padR = 14;
    const padT = 10;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    if (plotW <= 20 || plotH <= 20) return;

    const mapY = (val) =>
      padT + ((yMax - val) / Math.max(1e-6, yMax - yMin)) * plotH;
    const zeroY = mapY(0);

    // Y gridlines
    const yTicks = 5;
    for (let i = 0; i < yTicks; i++) {
      const frac = i / (yTicks - 1);
      const yVal = yMax - frac * (yMax - yMin);
      const py = padT + frac * plotH;

      ctx.strokeStyle = 'rgba(59, 41, 35, 0.12)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(w - padR, py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#334155';
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(yVal.toFixed(1), padL - 7, py);
    }

    const tMin = tValues && tValues.length > 0 ? tValues[0] : 0;
    const tMax = tValues && tValues.length > 0 ? tValues[tValues.length - 1] : 0.03;
    const tSpan = Math.max(1e-6, tMax - tMin);

    // X gridlines (ms)
    const xTicks = 4;
    for (let i = 0; i < xTicks; i++) {
      const frac = i / (xTicks - 1);
      const px = padL + frac * plotW;
      const tValMs = (tMin + frac * tSpan) * 1000;

      ctx.strokeStyle = 'rgba(59, 41, 35, 0.12)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#334155';
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = i === 0 ? 'left' : i === xTicks - 1 ? 'right' : 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${tValMs.toFixed(0)} ms`, px, h - padB + 5);
    }

    // L-frame axes + zero baseline
    ctx.strokeStyle = 'rgba(59, 41, 35, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(59, 41, 35, 0.25)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(w - padR, zeroY);
    ctx.stroke();

    // Y-axis label
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "Inter", system-ui, sans-serif';
    ctx.translate(12, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText(yAxisLabel, 0, 0);
    ctx.restore();

    if (!tValues || !yValues || tValues.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.font = '500 14px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emptyText, padL + plotW / 2, padT + plotH / 2);
      return;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    const mapX = (t) => padL + ((t - tMin) / tSpan) * plotW;

    // Optional dashed reference overlay
    if (overlayValues && overlayValues.length === tValues.length) {
      ctx.strokeStyle = 'rgba(3, 105, 161, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < tValues.length; i++) {
        const px = mapX(tValues[i]);
        const py = mapY(overlayValues[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active signal trace
    ctx.strokeStyle = color;
    ctx.lineWidth = isActive ? 2.0 : 1.7;
    ctx.beginPath();
    for (let i = 0; i < tValues.length; i++) {
      const px = mapX(tValues[i]);
      const py = mapY(yValues[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.restore();
  }, [tValues, yValues, overlayValues, yMin, yMax, color, yAxisLabel, isActive, emptyText]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  return (
    <div className="w-full h-[148px] plot-stage-light border border-[#CBD5E1] rounded-2xl overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}

/**
 * Independent Audio Playback Cards + Voice Regulation Controls driven directly
 * from the listening microphone recording inside AI Voice Identification.
 */
export default function IndependentAudioPlayers({ listeningVoice = null }) {
  // Independent Voice Regulation states (never touch the main DSB-SC Simulation)
  const [Am, setAm] = useState(1.0);
  const [Ac, setAc] = useState(1.0);
  const [phiDeg, setPhiDeg] = useState(0);
  const [signalMode, setSignalMode] = useState('normal'); // 'normal' | 'invert' | 'crisp'
  const [lpfCutoffHz, setLpfCutoffHz] = useState(3400);
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [snrDb, setSnrDb] = useState(18);

  // Independent player states for Original Message Audio
  const [origPlaying, setOrigPlaying] = useState(false);
  const [origTime, setOrigTime] = useState(0);
  const [origVolume, setOrigVolume] = useState(0.8);

  // Independent player states for Recovered Demodulated Audio
  const [recPlaying, setRecPlaying] = useState(false);
  const [recTime, setRecTime] = useState(0);
  const [recVolume, setRecVolume] = useState(0.8);

  const [loadError, setLoadError] = useState(null);

  const ctxRef = useRef(null);
  const bufferRef = useRef(null);
  const noiseBufferRef = useRef(null);

  // Active nodes for Original player
  const origNodeRef = useRef(null);
  const origHpfRef = useRef(null);
  const origGainRef = useRef(null);
  const origStartCtxRef = useRef(0);
  const origStartOffsetRef = useRef(0);

  // Active nodes for Recovered player
  const recNodeRef = useRef(null);
  const recNoiseNodeRef = useRef(null);
  const recHpfRef = useRef(null);
  const recLpfRef = useRef(null);
  const recVoiceGainRef = useRef(null);
  const recNoiseGainRef = useRef(null);
  const recMasterGainRef = useRef(null);
  const recStartCtxRef = useRef(0);
  const recStartOffsetRef = useRef(0);

  const audioDuration = listeningVoice?.duration || 0;
  const hasListeningVoice = Boolean(
    listeningVoice && listeningVoice.samples && listeningVoice.samples.length > 0
  );

  const ensureContext = useCallback(() => {
    if (ctxRef.current) return ctxRef.current;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      setLoadError('Web Audio API is not supported in this browser.');
      return null;
    }
    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const sr = ctx.sampleRate || 48000;
    const len = sr * 3;
    const nBuf = ctx.createBuffer(1, len, sr);
    const ch = nBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      let u = 0;
      let v = 0;
      while (u === 0) u = Math.random();
      while (v === 0) v = Math.random();
      const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
      ch[i] = Math.max(-1, Math.min(1, z * 0.28));
    }
    noiseBufferRef.current = nBuf;
    return ctx;
  }, []);

  const stopOriginalInternal = useCallback((preserveOffset = true) => {
    if (preserveOffset && ctxRef.current && origNodeRef.current) {
      const elapsed = Math.max(0, ctxRef.current.currentTime - origStartCtxRef.current);
      const dur = bufferRef.current?.duration || 0;
      setOrigTime(Math.min(dur, origStartOffsetRef.current + elapsed));
    }
    if (origNodeRef.current) {
      origNodeRef.current.onended = null;
      try {
        origNodeRef.current.stop();
      } catch {
        // ignore
      }
      try {
        origNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      origNodeRef.current = null;
    }
    [origHpfRef, origGainRef].forEach((ref) => {
      if (ref.current) {
        try {
          ref.current.disconnect();
        } catch {
          // ignore
        }
        ref.current = null;
      }
    });
    setOrigPlaying(false);
  }, []);

  const stopRecoveredInternal = useCallback((preserveOffset = true) => {
    if (preserveOffset && ctxRef.current && recNodeRef.current) {
      const elapsed = Math.max(0, ctxRef.current.currentTime - recStartCtxRef.current);
      const dur = bufferRef.current?.duration || 0;
      setRecTime(Math.min(dur, recStartOffsetRef.current + elapsed));
    }
    if (recNodeRef.current) {
      recNodeRef.current.onended = null;
      try {
        recNodeRef.current.stop();
      } catch {
        // ignore
      }
      try {
        recNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      recNodeRef.current = null;
    }
    if (recNoiseNodeRef.current) {
      try {
        recNoiseNodeRef.current.stop();
      } catch {
        // ignore
      }
      try {
        recNoiseNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      recNoiseNodeRef.current = null;
    }
    [recHpfRef, recLpfRef, recVoiceGainRef, recNoiseGainRef, recMasterGainRef].forEach((ref) => {
      if (ref.current) {
        try {
          ref.current.disconnect();
        } catch {
          // ignore
        }
        ref.current = null;
      }
    });
    setRecPlaying(false);
  }, []);

  // Build AudioBuffer from listeningVoice whenever user records a new voice or resets
  useEffect(() => {
    stopOriginalInternal(false);
    stopRecoveredInternal(false);
    setOrigTime(0);
    setRecTime(0);

    if (!listeningVoice || !listeningVoice.samples || !listeningVoice.sampleRate) {
      bufferRef.current = null;
      return;
    }

    const ctx = ensureContext();
    if (!ctx) return;
    const buf = ctx.createBuffer(1, listeningVoice.samples.length, listeningVoice.sampleRate);
    buf.copyToChannel(listeningVoice.samples, 0);
    bufferRef.current = buf;
    setLoadError(null);
  }, [listeningVoice, ensureContext, stopOriginalInternal, stopRecoveredInternal]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopOriginalInternal(false);
      stopRecoveredInternal(false);
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, [stopOriginalInternal, stopRecoveredInternal]);

  // Live audio parameter updates during playback
  useEffect(() => {
    if (!ctxRef.current || !origGainRef.current) return;
    const now = ctxRef.current.currentTime;
    const polarity = signalMode === 'invert' ? -1 : 1;
    const crispGain = signalMode === 'crisp' ? 1.15 : 1.0;
    const g = Math.max(-1.6, Math.min(1.6, Am * polarity * crispGain * 0.72 * origVolume));
    origGainRef.current.gain.setTargetAtTime(g, now, 0.02);
    if (origHpfRef.current) {
      origHpfRef.current.frequency.setTargetAtTime(signalMode === 'crisp' ? 300 : 10, now, 0.02);
    }
  }, [Am, signalMode, origVolume]);

  useEffect(() => {
    if (!ctxRef.current) return;
    const now = ctxRef.current.currentTime;
    if (recMasterGainRef.current) {
      recMasterGainRef.current.gain.setTargetAtTime(recVolume, now, 0.02);
    }
    if (recVoiceGainRef.current) {
      const phiRad = (phiDeg * Math.PI) / 180;
      const polarity = signalMode === 'invert' ? -1 : 1;
      const crispGain = signalMode === 'crisp' ? 1.15 : 1.0;
      const vGain = Math.max(
        -1.8,
        Math.min(1.8, Am * Ac * Math.cos(phiRad) * polarity * crispGain * 0.72)
      );
      recVoiceGainRef.current.gain.setTargetAtTime(vGain, now, 0.02);
    }
    if (recHpfRef.current) {
      recHpfRef.current.frequency.setTargetAtTime(signalMode === 'crisp' ? 300 : 10, now, 0.02);
    }
    if (recLpfRef.current) {
      recLpfRef.current.frequency.setTargetAtTime(lpfCutoffHz, now, 0.02);
    }
    if (recNoiseGainRef.current) {
      let nGain = 0;
      if (noiseEnabled && snrDb >= 0) {
        nGain = Math.min(1.0, 0.4 * Am * Ac * Math.pow(10, -snrDb / 20));
      }
      recNoiseGainRef.current.gain.setTargetAtTime(nGain, now, 0.02);
    }
  }, [Am, Ac, phiDeg, signalMode, lpfCutoffHz, noiseEnabled, snrDb, recVolume]);

  // Active 60fps clock for scrolling waveforms while playing
  useEffect(() => {
    if (!origPlaying && !recPlaying) return undefined;
    let rafId;
    const tick = () => {
      const ctx = ctxRef.current;
      const dur = bufferRef.current?.duration || audioDuration;
      if (ctx) {
        if (origPlaying && origNodeRef.current) {
          const pos = Math.min(
            dur,
            origStartOffsetRef.current + (ctx.currentTime - origStartCtxRef.current)
          );
          setOrigTime(pos);
        }
        if (recPlaying && recNodeRef.current) {
          const pos = Math.min(
            dur,
            recStartOffsetRef.current + (ctx.currentTime - recStartCtxRef.current)
          );
          setRecTime(pos);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [origPlaying, recPlaying, audioDuration]);

  const startOriginalAt = useCallback(
    async (offsetSec) => {
      const ctx = ensureContext();
      const buf = bufferRef.current;
      if (!ctx || !buf) return;

      stopRecoveredInternal(true);
      stopOriginalInternal(false);

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const startAt = offsetSec >= buf.duration - 0.04 ? 0 : Math.max(0, offsetSec);
      const source = ctx.createBufferSource();
      source.buffer = buf;

      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.value = signalMode === 'crisp' ? 300 : 10;

      const gain = ctx.createGain();
      const polarity = signalMode === 'invert' ? -1 : 1;
      const crispGain = signalMode === 'crisp' ? 1.15 : 1.0;
      gain.gain.setValueAtTime(
        Math.max(-1.6, Math.min(1.6, Am * polarity * crispGain * 0.72 * origVolume)),
        ctx.currentTime
      );

      source.connect(hpf);
      hpf.connect(gain);
      gain.connect(ctx.destination);

      source.onended = () => {
        if (origNodeRef.current === source) {
          origNodeRef.current = null;
          origHpfRef.current = null;
          origGainRef.current = null;
          setOrigPlaying(false);
          setOrigTime(0);
        }
      };

      origNodeRef.current = source;
      origHpfRef.current = hpf;
      origGainRef.current = gain;
      origStartCtxRef.current = ctx.currentTime;
      origStartOffsetRef.current = startAt;
      setOrigTime(startAt);
      setOrigPlaying(true);
      source.start(ctx.currentTime, startAt);
    },
    [Am, signalMode, origVolume, ensureContext, stopOriginalInternal, stopRecoveredInternal]
  );

  const startRecoveredAt = useCallback(
    async (offsetSec) => {
      const ctx = ensureContext();
      const buf = bufferRef.current;
      if (!ctx || !buf) return;

      stopOriginalInternal(true);
      stopRecoveredInternal(false);

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const startAt = offsetSec >= buf.duration - 0.04 ? 0 : Math.max(0, offsetSec);
      const source = ctx.createBufferSource();
      source.buffer = buf;

      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.value = signalMode === 'crisp' ? 300 : 10;

      const voiceGain = ctx.createGain();
      const phiRad = (phiDeg * Math.PI) / 180;
      const polarity = signalMode === 'invert' ? -1 : 1;
      const crispGain = signalMode === 'crisp' ? 1.15 : 1.0;
      voiceGain.gain.setValueAtTime(
        Math.max(
          -1.8,
          Math.min(1.8, Am * Ac * Math.cos(phiRad) * polarity * crispGain * 0.72)
        ),
        ctx.currentTime
      );

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = lpfCutoffHz;
      lpf.Q.value = 0.707;

      const noiseGain = ctx.createGain();
      let nGain = 0;
      if (noiseEnabled && snrDb >= 0) {
        nGain = Math.min(1.0, 0.4 * Am * Ac * Math.pow(10, -snrDb / 20));
      }
      noiseGain.gain.setValueAtTime(nGain, ctx.currentTime);

      let noiseSource = null;
      if (noiseBufferRef.current) {
        noiseSource = ctx.createBufferSource();
        noiseSource.buffer = noiseBufferRef.current;
        noiseSource.loop = true;
        noiseSource.connect(noiseGain);
      }

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(recVolume, ctx.currentTime);

      source.connect(hpf);
      hpf.connect(voiceGain);
      voiceGain.connect(lpf);
      noiseGain.connect(lpf);
      lpf.connect(masterGain);
      masterGain.connect(ctx.destination);

      source.onended = () => {
        if (recNodeRef.current === source) {
          if (recNoiseNodeRef.current) {
            try {
              recNoiseNodeRef.current.stop();
            } catch {
              // ignore
            }
            recNoiseNodeRef.current = null;
          }
          recNodeRef.current = null;
          setRecPlaying(false);
          setRecTime(0);
        }
      };

      recNodeRef.current = source;
      recNoiseNodeRef.current = noiseSource;
      recHpfRef.current = hpf;
      recLpfRef.current = lpf;
      recVoiceGainRef.current = voiceGain;
      recNoiseGainRef.current = noiseGain;
      recMasterGainRef.current = masterGain;
      recStartCtxRef.current = ctx.currentTime;
      recStartOffsetRef.current = startAt;
      setRecTime(startAt);
      setRecPlaying(true);

      source.start(ctx.currentTime, startAt);
      if (noiseSource) noiseSource.start(ctx.currentTime);
    },
    [
      Am,
      Ac,
      phiDeg,
      signalMode,
      lpfCutoffHz,
      noiseEnabled,
      snrDb,
      recVolume,
      ensureContext,
      stopOriginalInternal,
      stopRecoveredInternal,
    ]
  );

  const toggleOriginal = () => {
    if (!hasListeningVoice) return;
    if (origPlaying) {
      stopOriginalInternal(true);
    } else {
      startOriginalAt(origTime);
    }
  };

  const toggleRecovered = () => {
    if (!hasListeningVoice) return;
    if (recPlaying) {
      stopRecoveredInternal(true);
    } else {
      startRecoveredAt(recTime);
    }
  };

  const seekOriginal = (nextSec) => {
    if (!hasListeningVoice) return;
    const clamped = Math.max(0, Math.min(audioDuration, nextSec));
    setOrigTime(clamped);
    if (origPlaying) {
      startOriginalAt(clamped);
    }
  };

  const seekRecovered = (nextSec) => {
    if (!hasListeningVoice) return;
    const clamped = Math.max(0, Math.min(audioDuration, nextSec));
    setRecTime(clamped);
    if (recPlaying) {
      startRecoveredAt(clamped);
    }
  };

  const handleResetRegulation = () => {
    setAm(1.0);
    setAc(1.0);
    setPhiDeg(0);
    setSignalMode('normal');
    setLpfCutoffHz(3400);
    setNoiseEnabled(false);
    setSnrDb(18);
  };

  // Compute live time-domain waveforms around each player's active cursor
  const origWave = useMemo(() => {
    if (!hasListeningVoice) return null;
    return computeVoiceWaveformWindow({
      samples: listeningVoice.samples,
      sampleRate: listeningVoice.sampleRate,
      duration: listeningVoice.duration,
      cursorSec: origTime,
      Am,
      Ac,
      phiDeg,
      signalMode,
      lpfCutoffHz,
      noiseEnabled: false,
      snrDb,
    });
  }, [hasListeningVoice, listeningVoice, origTime, Am, Ac, phiDeg, signalMode, lpfCutoffHz, snrDb]);

  const recWave = useMemo(() => {
    if (!hasListeningVoice) return null;
    return computeVoiceWaveformWindow({
      samples: listeningVoice.samples,
      sampleRate: listeningVoice.sampleRate,
      duration: listeningVoice.duration,
      cursorSec: recTime,
      Am,
      Ac,
      phiDeg,
      signalMode,
      lpfCutoffHz,
      noiseEnabled,
      snrDb,
      noiseSeedOffset: Math.floor(recTime * 40),
    });
  }, [
    hasListeningVoice,
    listeningVoice,
    recTime,
    Am,
    Ac,
    phiDeg,
    signalMode,
    lpfCutoffHz,
    noiseEnabled,
    snrDb,
  ]);

  const isQuadratureNull = Math.abs(phiDeg - 90) <= 8;
  const demodCos = Math.cos((phiDeg * Math.PI) / 180);

  return (
    <div className="space-y-4">
      {/* Voice Regulation Control Deck (Phase, Message Signal, Carrier, Filter & Noise) */}
      <section
        aria-label="Voice Regulation Controls"
        className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3.5 text-[#0F172A]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal className="w-4 h-4 text-[#7C3AED]" />
            <h3 className="font-title text-[17px] font-semibold text-[#334155]">
              Voice Regulation Controls
            </h3>
            <span className="text-[14px] text-[#64748B]">
              · Regulates Message m(t) &amp; Coherent Demodulation y(t) from Listening Voice
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetRegulation}
            className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[14px] font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Reset Regulation</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Group 1: Message Signal Regulation */}
          <div className="glass-row rounded-2xl p-3.5 space-y-2.5">
            <div className="font-title text-[15px] font-semibold text-[#334155]">Message Signal m(t)</div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
              {[
                { id: 'normal', label: 'Normal' },
                { id: 'invert', label: 'Invert (-m)' },
                { id: 'crisp', label: 'Crisp HPF' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSignalMode(opt.id)}
                  className={`px-2 py-1 rounded-lg text-[13px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    signalMode === opt.id
                      ? 'bg-[#7C3AED] text-[#FFFFFF]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="text-[#475569] font-medium">Message Gain (A<sub>m</sub>)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {Am.toFixed(2)} V
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="2.0"
                step="0.05"
                value={Am}
                onChange={(e) => setAm(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Voice Regulation Message Amplitude"
              />
              <div className="flex items-center gap-1.5 pt-0.5">
                {[0.5, 1.0, 1.5].map((presetAm) => (
                  <button
                    key={presetAm}
                    type="button"
                    onClick={() => setAm(presetAm)}
                    className={`flex-1 py-1 rounded-lg border text-[14px] font-mono font-medium cursor-pointer transition-colors ${
                      Math.abs(Am - presetAm) < 0.03
                        ? 'bg-[#7C3AED] border-[#7C3AED] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {presetAm.toFixed(1)}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Group 2: Phase Error & Carrier Regulation */}
          <div className="glass-row rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-title text-[15px] font-semibold text-[#334155]">Phase &amp; Carrier</span>
              <span className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
                cos(φ) = {demodCos.toFixed(2)}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
              {[
                { deg: 0, label: '0°' },
                { deg: 45, label: '45°' },
                { deg: 90, label: '90° Null' },
                { deg: 180, label: '180°' },
              ].map((p) => (
                <button
                  key={p.deg}
                  type="button"
                  onClick={() => setPhiDeg(p.deg)}
                  className={`px-1.5 py-1 rounded-lg text-[13px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    phiDeg === p.deg
                      ? p.deg === 90
                        ? 'bg-[#DC2626] text-[#FFFFFF]'
                        : 'bg-[#7C3AED] text-[#FFFFFF]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className={`font-medium ${isQuadratureNull ? 'text-[#B91C1C]' : 'text-[#475569]'}`}>
                  Phase Offset (φ)
                </span>
                <span
                  className={`font-mono font-medium tabular-nums ${
                    isQuadratureNull ? 'text-[#B91C1C]' : 'text-[#7C3AED]'
                  }`}
                >
                  {phiDeg}°
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="180"
                step="1"
                value={phiDeg}
                onChange={(e) => setPhiDeg(parseInt(e.target.value, 10))}
                className="w-full"
                aria-label="Voice Regulation Phase Offset"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="text-[#475569] font-medium">Carrier Gain (A<sub>c</sub>)</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {Ac.toFixed(2)} V
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="2.0"
                step="0.05"
                value={Ac}
                onChange={(e) => setAc(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Voice Regulation Carrier Amplitude"
              />
            </div>
          </div>

          {/* Group 3: Receiver LPF & Channel Noise */}
          <div className="glass-row rounded-2xl p-3.5 space-y-2.5">
            <div className="font-title text-[15px] font-semibold text-[#334155]">Receiver LPF &amp; Channel</div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
              {[
                { hz: 1500, label: '1.5 kHz' },
                { hz: 3400, label: '3.4 kHz' },
                { hz: 5000, label: '5.0 kHz' },
              ].map((f) => (
                <button
                  key={f.hz}
                  type="button"
                  onClick={() => setLpfCutoffHz(f.hz)}
                  className={`px-2 py-1 rounded-lg text-[13px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    lpfCutoffHz === f.hz
                      ? 'bg-[#7C3AED] text-[#FFFFFF]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[14px]">
                <span className="text-[#475569] font-medium">LPF Cutoff</span>
                <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                  {(lpfCutoffHz / 1000).toFixed(1)} kHz
                </span>
              </div>
              <input
                type="range"
                min="1000"
                max="5000"
                step="100"
                value={lpfCutoffHz}
                onChange={(e) => setLpfCutoffHz(parseInt(e.target.value, 10))}
                className="w-full"
                aria-label="Demodulator Low Pass Filter Cutoff"
              />
            </div>

            <div className="space-y-1 pt-0.5">
              <label className="flex items-center justify-between text-[14px] font-medium text-[#475569] cursor-pointer">
                <span>AWGN Channel Noise</span>
                <input
                  type="checkbox"
                  checked={noiseEnabled}
                  onChange={(e) => setNoiseEnabled(e.target.checked)}
                  className="accent-[#7C3AED] w-4 h-4 rounded cursor-pointer"
                />
              </label>
              {noiseEnabled && (
                <div className="space-y-0.5">
                  <div className="flex justify-between text-[14px]">
                    <span className="text-[#475569] font-medium">Channel SNR</span>
                    <span className="font-mono text-[#7C3AED] font-medium tabular-nums">
                      {snrDb} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    step="1"
                    value={snrDb}
                    onChange={(e) => setSnrDb(parseInt(e.target.value, 10))}
                    className="w-full"
                    aria-label="Voice Regulation Channel SNR"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {isQuadratureNull && (
          <div className="flex items-center gap-2 border border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B] rounded-xl px-3 py-2 text-[14px] font-medium">
            <AlertTriangle className="w-4 h-4 text-[#991B1B] shrink-0" />
            <span>
              Quadrature Null Active (φ = {phiDeg}°): cos(φ) ≈ 0 — recovered demodulated voice waveform and audio vanish.
            </span>
          </div>
        )}
      </section>

      {/* Two Independent Audio Playback Cards with Active Live Waveforms */}
      <section
        aria-label="Independent Listening Voice Playback Cards"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4"
      >
        {/* Card 1: Original Message Audio + Active Waveform */}
        <div
          onClick={() => hasListeningVoice && toggleOriginal()}
          className={`glass-panel rounded-2xl p-4 sm:p-5 space-y-3 text-[#0F172A] transition-all ${
            hasListeningVoice ? 'cursor-pointer' : ''
          } ${
            origPlaying
              ? 'ring-2 ring-[#7C3AED]/70 border-[#7C3AED]/60'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#2563EB] shrink-0" />
                <h3 className="font-title text-[17px] font-semibold text-[#334155] truncate">
                  Original Message Audio
                </h3>
              </div>
              <p className="text-[14px] text-[#64748B] mt-0.5 truncate">
                {hasListeningVoice
                  ? `Listening Voice m(t) · A_m = ${Am.toFixed(2)} V · ${
                      signalMode === 'invert'
                        ? 'Inverted'
                        : signalMode === 'crisp'
                        ? 'Crisp HPF'
                        : 'Normal'
                    }`
                  : 'Waiting for listening voice recording above'}
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleOriginal();
              }}
              disabled={!hasListeningVoice}
              className={`px-3 py-1.5 rounded-xl text-[14px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                origPlaying
                  ? 'bg-[#7C3AED] text-[#FFFFFF] hover:bg-[#6D28D9]'
                  : 'bg-[#FFFFFF] text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
              }`}
            >
              {origPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 text-[#7C3AED]" />
              )}
              <span>{origPlaying ? 'Pause Original Voice' : 'Play Original Voice'}</span>
            </button>
          </div>

          {/* Accurate Active Message Waveform */}
          <LiveVoiceWaveformCanvas
            tValues={origWave?.tValues}
            yValues={origWave?.mValues}
            yMin={-2.2}
            yMax={2.2}
            color="#2563EB"
            yAxisLabel="m(t) (V)"
            isActive={origPlaying}
            emptyText="Click Start Listening above to capture m(t)"
          />

          <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-[14px] font-mono text-[#475569] tabular-nums">
              <span>
                {!hasListeningVoice
                  ? 'No listening voice yet'
                  : origPlaying
                  ? 'Playing & tracing m(t) actively'
                  : 'Paused · Scrub to inspect'}
              </span>
              <span className="text-[#7C3AED] font-medium">
                {formatTime(origTime)} / {formatTime(audioDuration)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, audioDuration)}
              step={0.05}
              disabled={!hasListeningVoice}
              value={Math.min(audioDuration || 0, origTime)}
              onChange={(e) => seekOriginal(parseFloat(e.target.value))}
              className="w-full"
              aria-label="Original Message Audio Progress"
            />

            <div className="flex items-center gap-2.5 pt-0.5">
              <Volume2 className="w-4 h-4 text-[#475569] shrink-0" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={origVolume}
                onChange={(e) => setOrigVolume(parseFloat(e.target.value))}
                className="w-28 sm:w-36"
                aria-label="Original Message Audio Volume"
              />
              <span className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
                {Math.round(origVolume * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Recovered Demodulated Audio + Active Waveform */}
        <div
          onClick={() => hasListeningVoice && toggleRecovered()}
          className={`glass-panel rounded-2xl p-4 sm:p-5 space-y-3 text-[#0F172A] transition-all ${
            hasListeningVoice ? 'cursor-pointer' : ''
          } ${
            recPlaying
              ? 'ring-2 ring-[#7C3AED]/70 border-[#7C3AED]/60'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Waves className="w-4 h-4 text-[#16A34A] shrink-0" />
                <h3 className="font-title text-[17px] font-semibold text-[#334155] truncate">
                  Recovered Demodulated Audio
                </h3>
              </div>
              <p className="text-[14px] text-[#64748B] mt-0.5 truncate">
                {hasListeningVoice
                  ? `Coherent y(t) · φ = ${phiDeg}° · LPF ${(lpfCutoffHz / 1000).toFixed(1)}kHz · ${
                      noiseEnabled ? `${snrDb} dB` : 'Clean'
                    }`
                  : 'Waiting for listening voice recording above'}
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleRecovered();
              }}
              disabled={!hasListeningVoice}
              className={`px-3 py-1.5 rounded-xl text-[14px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                recPlaying
                  ? 'bg-[#7C3AED] text-[#FFFFFF] hover:bg-[#6D28D9]'
                  : 'bg-[#FFFFFF] text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
              }`}
            >
              {recPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 text-[#16A34A]" />
              )}
              <span>{recPlaying ? 'Pause Recovered Voice' : 'Play Recovered Voice'}</span>
            </button>
          </div>

          {/* Accurate Active Recovered Demodulation Waveform */}
          <LiveVoiceWaveformCanvas
            tValues={recWave?.tValues}
            yValues={recWave?.yValues}
            overlayValues={recWave?.refOverlay}
            yMin={-3.6}
            yMax={3.6}
            color="#16A34A"
            yAxisLabel="y(t) (V)"
            isActive={recPlaying}
            emptyText="Click Start Listening above to demodulate y(t)"
          />

          <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-[14px] font-mono text-[#475569] tabular-nums">
              <span>
                {!hasListeningVoice
                  ? 'No listening voice yet'
                  : recPlaying
                  ? 'Playing & tracing y(t) actively'
                  : 'Paused · Scrub to inspect'}
              </span>
              <span className="text-[#7C3AED] font-medium">
                {formatTime(recTime)} / {formatTime(audioDuration)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, audioDuration)}
              step={0.05}
              disabled={!hasListeningVoice}
              value={Math.min(audioDuration || 0, recTime)}
              onChange={(e) => seekRecovered(parseFloat(e.target.value))}
              className="w-full"
              aria-label="Recovered Demodulated Audio Progress"
            />

            <div className="flex items-center gap-2.5 pt-0.5">
              <Volume2 className="w-4 h-4 text-[#475569] shrink-0" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={recVolume}
                onChange={(e) => setRecVolume(parseFloat(e.target.value))}
                className="w-28 sm:w-36"
                aria-label="Recovered Demodulated Audio Volume"
              />
              <span className="text-[14px] font-mono font-medium text-[#7C3AED] tabular-nums">
                {Math.round(recVolume * 100)}%
              </span>
            </div>
          </div>
        </div>
      </section>

      {loadError && (
        <div className="border border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B] rounded-2xl px-4 py-2.5 text-[14px] font-medium">
          {loadError}
        </div>
      )}
    </div>
  );
}
