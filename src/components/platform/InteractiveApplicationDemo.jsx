import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import katex from 'katex';
import {
  ArrowLeft,
  RotateCcw,
  ArrowUpRight,
  SlidersHorizontal,
  Activity,
  Waves,
  Radio,
  Cpu,
} from 'lucide-react';

function KatexFormula({ tex }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: false });
    } catch {
      return tex;
    }
  }, [tex]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

function deterministicNoise(idx, seed = 1) {
  const s1 = Math.sin((idx + seed * 31) * 12.9898) * 43758.5453;
  const s2 = Math.sin((idx + seed * 17 + 7) * 78.233) * 29431.1234;
  const u1 = Math.max(1e-6, s1 - Math.floor(s1));
  const u2 = s2 - Math.floor(s2);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Simple Radix-2 FFT magnitude spectrum on real Float64Array (power-of-2 length).
 */
function computeMagnitudeSpectrum(samples, sampleRate, maxFreqHz) {
  const n = 512;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const len = Math.min(n, samples.length);
  for (let i = 0; i < len; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, len - 1)));
    re[i] = samples[i] * hann;
  }

  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const ang = (-2 * Math.PI) / l;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += l) {
      let wRe = 1;
      let wIm = 0;
      const half = l >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  const binHz = sampleRate / n;
  const maxBin = Math.min(n / 2 - 1, Math.max(8, Math.ceil(maxFreqHz / binHz)));
  const freqs = new Float64Array(maxBin);
  const mags = new Float64Array(maxBin);
  const scale = 4.0 / len;
  for (let k = 0; k < maxBin; k++) {
    freqs[k] = k * binHz;
    mags[k] = Math.hypot(re[k], im[k]) * scale;
  }
  return { freqs, mags };
}

function applyBiquadFilter(samples, sampleRate, type, cutoffHz, bandwidthHz = 600) {
  const n = samples.length;
  const out = new Float64Array(n);
  const safeFc = Math.max(1, Math.min(cutoffHz, sampleRate * 0.45));
  const w0 = (2 * Math.PI * safeFc) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const q = type === 'bandpass' ? Math.max(0.5, safeFc / Math.max(40, bandwidthHz)) : Math.SQRT1_2;
  const alpha = sinW0 / (2 * q);

  let b0, b1, b2, a0, a1, a2;
  if (type === 'highpass') {
    b0 = (1 + cosW0) / 2;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === 'bandpass') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else {
    // lowpass
    b0 = (1 - cosW0) / 2;
    b1 = 1 - cosW0;
    b2 = (1 - cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  }

  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < n; i++) {
    const x = samples[i];
    const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/**
 * HiDPI engineering signal plotter for interactive application demos.
 */
function DemoSignalCanvas({
  xValues,
  primaryValues,
  secondaryValues = null,
  primaryLabel = 'Signal',
  secondaryLabel = null,
  primaryColor = '#2563EB',
  secondaryColor = '#EA580C',
  xLabel = 'Time (s)',
  yLabel = 'Amplitude',
  yMin = -2,
  yMax = 2,
  height = 175,
}) {
  const canvasRef = useRef(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !xValues || !primaryValues) return;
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
    const padR = 16;
    const padT = 12;
    const padB = 38;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    if (plotW <= 20 || plotH <= 20) return;

    const xMin = xValues[0];
    const xMax = xValues[xValues.length - 1];
    const xSpan = Math.max(1e-9, xMax - xMin);
    const mapX = (x) => padL + ((x - xMin) / xSpan) * plotW;
    const mapY = (y) => padT + ((yMax - y) / Math.max(1e-6, yMax - yMin)) * plotH;

    // Gridlines
    for (let i = 0; i < 5; i++) {
      const frac = i / 4;
      const py = padT + frac * plotH;
      const val = yMax - frac * (yMax - yMin);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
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
      ctx.fillText(val.toFixed(1), padL - 7, py);
    }

    for (let i = 0; i < 5; i++) {
      const frac = i / 4;
      const px = padL + frac * plotW;
      const xVal = xMin + frac * xSpan;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#334155';
      ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(xVal >= 100 ? Math.round(xVal).toString() : xVal.toFixed(2), px, h - padB + 4);
    }

    // Axes
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    if (yMin < 0 && yMax > 0) {
      const zeroY = mapY(0);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.20)';
      ctx.beginPath();
      ctx.moveTo(padL, zeroY);
      ctx.lineTo(w - padR, zeroY);
      ctx.stroke();
    }

    // Labels
    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(xLabel, padL + plotW / 2, h - 16);

    ctx.save();
    ctx.translate(13, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    if (secondaryValues && secondaryValues.length === xValues.length) {
      ctx.strokeStyle = secondaryColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < xValues.length; i++) {
        const px = mapX(xValues[i]);
        const py = mapY(secondaryValues[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i < xValues.length; i++) {
      const px = mapX(xValues[i]);
      const py = mapY(primaryValues[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }, [xValues, primaryValues, secondaryValues, primaryColor, secondaryColor, xLabel, yLabel, yMin, yMax]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-[14px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
            <span className="w-3 h-0.5 inline-block rounded" style={{ backgroundColor: primaryColor }} />
            <span>{primaryLabel}</span>
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
              <span
                className="w-3 h-0.5 inline-block border-t-2 border-dashed"
                style={{ borderColor: secondaryColor }}
              />
              <span>{secondaryLabel}</span>
            </span>
          )}
        </div>
      </div>
      <div
        className="w-full plot-stage-light overflow-hidden"
        style={{ height }}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
}

const DEMO_META = {
  'ecg-heartbeat': {
    title: 'ECG / Heartbeat Signals',
    subtitle: 'Natural Example · Biomedical Periodic Signal & Filtering',
    equation: 'y_{\\text{ECG}}(t) = \\bigl[x_{\\text{P-QRS-T}}(t) + n_{60\\text{Hz}}(t) + w(t)\\bigr] * h_{\\text{LPF}}(t)',
    summary:
      'Cardiac depolarization produces a periodic P–QRS–T pulse train whose sharp R-wave spikes rely on 10–40 Hz harmonics while clinical monitors suppress 60 Hz powerline hum and muscle tremor noise.',
  },
  'earthquake-seismic': {
    title: 'Earthquake Signals',
    subtitle: 'Natural Example · Transient Seismic Waves & Frequency Analysis',
    equation: 's(t) = A_p e^{-\\alpha_p (t-t_p)}\\sin(2\\pi f_p t)\\,u(t-t_p) + A_s e^{-\\alpha_s (t-t_s)}\\sin(2\\pi f_s t)\\,u(t-t_s)',
    summary:
      'Seismographs record transient events starting with fast low-amplitude P-waves followed by destructive low-frequency S/surface waves that decay exponentially.',
  },
  'natural-sound': {
    title: 'Natural Sound Signals',
    subtitle: 'Natural Example · Harmonic Audio Waveforms & Spectral Filtering',
    equation: 'x(t) = \\sum_{k=1}^{K} \\frac{A}{k}\\sin(2\\pi k f_0 t) + n_{\\text{wind}}(t)',
    summary:
      'Natural vocal and acoustic instruments combine a fundamental pitch f₀ with integer harmonics; low-pass or band-pass filters remove broadband wind noise while preserving harmonic structure.',
  },
  'ocean-waves': {
    title: 'Ocean Wave Signals',
    subtitle: 'Natural Example · Wave Superposition & Changing Amplitudes',
    equation: '\\eta(t) = A_1\\cos(2\\pi f_1 t) + A_2\\cos(2\\pi f_2 t) + n_{\\text{chop}}(t)',
    summary:
      'Ocean surface elevation forms through linear superposition of long-period swells and shorter wind-driven wave trains, producing constructive beats and rogue wave peaks.',
  },
  'radio-comm': {
    title: 'Radio Communication',
    subtitle: 'Man-Made Application · AM, DSB-SC Modulation, Coherent Recovery & Noise',
    equation: "s_{\\text{DSB}}(t) = A_c m(t)\\cos(2\\pi f_c t),\\quad y(t) = \\text{LPF}\\{s(t)\\,A'_c\\cos(2\\pi f_c t + \\phi)\\} = \\frac{1}{2}\\big[A_c A'_c\\cos(\\phi)\\,m(t)\\big]",
    summary:
      'Compare carrier-heavy Conventional AM with power-efficient DSB-SC modulation, and observe how local oscillator phase error φ and AWGN channel noise impact coherent demodulation.',
  },
  'radar-systems': {
    title: 'Radar Systems',
    subtitle: 'Man-Made Application · Transmitted Pulses, Reflected Delay & Detection',
    equation: 'r(t) = \\alpha\\,x_{\\text{tx}}(t - \\tau) + w(t),\\quad \\tau = \\frac{2R}{c}',
    summary:
      'Pulse radar transmits short high-energy bursts and measures the round-trip echo delay τ to compute target range R; matched filtering compresses noisy echoes into sharp detection peaks.',
  },
  'audio-dsp': {
    title: 'Audio Signal Processing',
    subtitle: 'Man-Made Application · Low-Pass, High-Pass & Band-Pass Filtering',
    equation: 'Y(j\\omega) = H(j\\omega)\\,X(j\\omega),\\quad H_{\\text{LPF}}(j\\omega) = \\frac{1}{1 + j(\\omega/\\omega_c)}',
    summary:
      'Audio equalizers and crossovers shape bass, midrange, and treble components in real time by sculpting the frequency response H(jω) across low-pass, high-pass, and band-pass bands.',
  },
  'wireless-comm': {
    title: 'Wireless Communication',
    subtitle: 'Man-Made Application · Carrier Transmission, Channel Noise & Recovery',
    equation: 'r(t) = \\alpha\\,m(t)\\cos(2\\pi f_c t) + w(t) \\;\\xrightarrow{\\text{Rx + LPF}}\\; y(t) \\approx \\alpha\\,m(t)',
    summary:
      'Wireless links suffer path-loss attenuation α and additive white Gaussian noise w(t); coherent carrier mixing followed by sharp baseband filtering restores the transmitted information signal.',
  },
};

export default function InteractiveApplicationDemo({
  demoId,
  categoryItems = [],
  onSelectDemo,
  onBack,
  onLoadInSimulator = null,
}) {
  // Interactive parameter state shared cleanly & reset per demoId
  const [p1, setP1] = useState(72); // primary rate / freq / range / mode
  const [p2, setP2] = useState(1.2); // amplitude / secondary amp
  const [p3, setP3] = useState(0.25); // noise / secondary freq
  const [p4, setP4] = useState(35); // cutoff / phase / damping
  const [modeA, setModeA] = useState('filtered'); // mode / filter toggle

  useEffect(() => {
    if (demoId === 'ecg-heartbeat') {
      setP1(72); // BPM
      setP2(1.4); // QRS amp mV
      setP3(0.32); // 60Hz + EMG noise
      setP4(35); // LPF Hz
      setModeA('bandpass');
    } else if (demoId === 'earthquake-seismic') {
      setP1(6.5); // S-wave / P-wave freq factor
      setP2(2.0); // Magnitude scale
      setP3(0.18); // Ambient tremor noise
      setP4(0.85); // Damping
      setModeA('filtered');
    } else if (demoId === 'natural-sound') {
      setP1(260); // Pitch Hz
      setP2(4); // Harmonics count
      setP3(0.28); // Wind noise
      setP4(1200); // Filter cutoff Hz
      setModeA('lowpass');
    } else if (demoId === 'ocean-waves') {
      setP1(1.2); // Primary swell amp (m)
      setP2(0.25); // Primary swell freq (Hz)
      setP3(0.75); // Secondary swell amp (m)
      setP4(0.42); // Secondary swell freq (Hz)
      setModeA('superposition');
    } else if (demoId === 'radio-comm') {
      setP1(300); // Message freq Hz
      setP2(1.2); // Message amp
      setP3(0.15); // AWGN noise
      setP4(0); // Phase error deg
      setModeA('dsb');
    } else if (demoId === 'radar-systems') {
      setP1(135); // Target range km
      setP2(1.0); // Echo reflection gain
      setP3(0.32); // Clutter noise
      setP4(6); // Pulse width us
      setModeA('matched');
    } else if (demoId === 'audio-dsp') {
      setP1(900); // Cutoff / center Hz
      setP2(1.2); // Input gain
      setP3(0.18); // Broadband hiss
      setP4(600); // Bandwidth Hz
      setModeA('lowpass');
    } else if (demoId === 'wireless-comm') {
      setP1(0.75); // Channel path gain alpha
      setP2(1.3); // Carrier / signal power
      setP3(0.25); // Channel AWGN noise
      setP4(1400); // Receiver LPF Hz
      setModeA('recovered');
    }
  }, [demoId]);

  const sim = useMemo(() => {
    const N = 512;

    if (demoId === 'ecg-heartbeat') {
      const dur = 3.0;
      const fs = N / dur;
      const t = new Float64Array(N);
      const clean = new Float64Array(N);
      const raw = new Float64Array(N);
      const bpm = p1;
      const period = 60 / bpm;

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * dur;
        t[i] = ti;
        const phase = (ti % period) / period;
        // Realistic P-QRS-T synthetic template
        const pWave = 0.16 * Math.exp(-Math.pow((phase - 0.18) / 0.032, 2));
        const qWave = -0.18 * Math.exp(-Math.pow((phase - 0.28) / 0.012, 2));
        const rWave = p2 * Math.exp(-Math.pow((phase - 0.31) / 0.014, 2));
        const sWave = -0.28 * Math.exp(-Math.pow((phase - 0.34) / 0.013, 2));
        const tWave = 0.32 * Math.exp(-Math.pow((phase - 0.52) / 0.05, 2));
        const ecg = pWave + qWave + rWave + sWave + tWave;
        clean[i] = ecg;
        const hum = p3 * 0.7 * Math.sin(2 * Math.PI * 60 * ti);
        const emg = p3 * 0.45 * deterministicNoise(i, 2);
        raw[i] = ecg + hum + emg;
      }

      const filtered =
        modeA === 'raw'
          ? raw
          : applyBiquadFilter(raw, fs, 'lowpass', Math.min(45, p4));
      const specRaw = computeMagnitudeSpectrum(raw, fs, 75);
      const specFilt = computeMagnitudeSpectrum(filtered, fs, 75);

      return {
        topTitle: 'Before Filtering (Noisy ECG) vs After Filtering (Clean ECG)',
        xValues: t,
        primaryTop: filtered,
        secondaryTop: raw,
        primaryLabel: modeA === 'raw' ? 'Raw Noisy ECG' : 'Filtered ECG Output',
        secondaryLabel: 'Unfiltered Input (60 Hz + EMG Noise)',
        xLabelTop: 'Time (s)',
        yLabelTop: 'Voltage (mV)',
        yMinTop: -1.2,
        yMaxTop: 2.2,
        bottomTitle: 'ECG Frequency Spectrum |X(f)| vs |Y(f)|',
        xSpec: specFilt.freqs,
        primarySpec: specFilt.mags,
        secondarySpec: specRaw.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 0.6,
        metrics: [
          { label: 'Heart Rate', value: `${bpm} BPM` },
          { label: 'Beat Period', value: `${period.toFixed(2)} s` },
          { label: 'Filter Cutoff', value: modeA === 'raw' ? 'Bypass' : `${p4} Hz` },
        ],
      };
    }

    if (demoId === 'earthquake-seismic') {
      const dur = 10.0;
      const fs = N / dur;
      const t = new Float64Array(N);
      const raw = new Float64Array(N);
      const cleanSignal = new Float64Array(N);

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * dur;
        t[i] = ti;
        const pWave =
          ti >= 1.0
            ? 0.45 * p2 * Math.exp(-1.1 * (ti - 1.0)) * Math.sin(2 * Math.PI * (p1 * 1.4) * (ti - 1.0))
            : 0;
        const sWave =
          ti >= 3.2
            ? p2 * Math.exp(-p4 * (ti - 3.2)) * Math.sin(2 * Math.PI * (p1 * 0.35) * (ti - 3.2))
            : 0;
        const sig = pWave + sWave;
        cleanSignal[i] = sig;
        raw[i] = sig + p3 * deterministicNoise(i, 5);
      }

      const analyzed =
        modeA === 'raw' ? raw : applyBiquadFilter(raw, fs, 'lowpass', Math.max(2, p1 * 0.55));
      const specRaw = computeMagnitudeSpectrum(raw, fs, 16);
      const specClean = computeMagnitudeSpectrum(analyzed, fs, 16);

      return {
        topTitle: 'Transient Seismogram: Raw Sensor vs Filtered S-Wave Isolation',
        xValues: t,
        primaryTop: analyzed,
        secondaryTop: raw,
        primaryLabel: modeA === 'raw' ? 'Raw Seismogram' : 'Filtered Seismic Signal',
        secondaryLabel: 'Raw Sensor + Tremor Noise',
        xLabelTop: 'Time (s)',
        yLabelTop: 'Ground Vel. (cm/s)',
        yMinTop: -2.8,
        yMaxTop: 2.8,
        bottomTitle: 'Seismic Spectral Content (P-Wave & S-Wave Bands)',
        xSpec: specClean.freqs,
        primarySpec: specClean.mags,
        secondarySpec: specRaw.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 1.0,
        metrics: [
          { label: 'P-Wave Arrival', value: '1.00 s' },
          { label: 'S-Wave Surge', value: '3.20 s' },
          { label: 'S–P Lag (Δt)', value: '2.20 s' },
        ],
      };
    }

    if (demoId === 'natural-sound') {
      const dur = 0.025; // 25 ms audio slice
      const fs = N / dur;
      const t = new Float64Array(N);
      const clean = new Float64Array(N);
      const noisy = new Float64Array(N);
      const harmonics = Math.round(p2);

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * dur;
        t[i] = ti * 1000; // ms
        let s = 0;
        for (let k = 1; k <= harmonics; k++) {
          s += (1.0 / k) * Math.sin(2 * Math.PI * k * p1 * ti);
        }
        clean[i] = s;
        noisy[i] = s + p3 * deterministicNoise(i, 9);
      }

      const filtered =
        modeA === 'bypass'
          ? noisy
          : applyBiquadFilter(noisy, fs, modeA === 'bandpass' ? 'bandpass' : 'lowpass', p4, 500);
      const specNoisy = computeMagnitudeSpectrum(noisy, fs, 3000);
      const specFilt = computeMagnitudeSpectrum(filtered, fs, 3000);

      return {
        topTitle: 'Acoustic Sound Waveform: Before vs After Filtering',
        xValues: t,
        primaryTop: filtered,
        secondaryTop: noisy,
        primaryLabel: modeA === 'bypass' ? 'Unfiltered Sound' : 'Filtered Acoustic Output',
        secondaryLabel: 'Input Sound + Wind Noise',
        xLabelTop: 'Time (ms)',
        yLabelTop: 'Pressure (Pa)',
        yMinTop: -2.0,
        yMaxTop: 2.0,
        bottomTitle: 'Harmonic Audio Spectrum |X(f)|',
        xSpec: specFilt.freqs,
        primarySpec: specFilt.mags,
        secondarySpec: specNoisy.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 1.2,
        metrics: [
          { label: 'Fundamental f₀', value: `${p1} Hz` },
          { label: 'Harmonics', value: `${harmonics}` },
          { label: 'Filter Cutoff', value: modeA === 'bypass' ? 'Bypass' : `${p4} Hz` },
        ],
      };
    }

    if (demoId === 'ocean-waves') {
      const dur = 20.0;
      const fs = N / dur;
      const t = new Float64Array(N);
      const wave1 = new Float64Array(N);
      const wave2 = new Float64Array(N);
      const total = new Float64Array(N);

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * dur;
        t[i] = ti;
        const w1 = p1 * Math.cos(2 * Math.PI * p2 * ti);
        const w2 = p3 * Math.cos(2 * Math.PI * p4 * ti + 0.6);
        wave1[i] = w1;
        wave2[i] = w2;
        total[i] = w1 + w2 + 0.08 * Math.sin(2 * Math.PI * 1.4 * ti);
      }

      const specTotal = computeMagnitudeSpectrum(total, fs, 1.5);
      const specW1 = computeMagnitudeSpectrum(wave1, fs, 1.5);

      return {
        topTitle:
          modeA === 'superposition'
            ? 'Ocean Surface Superposition η(t) = η₁(t) + η₂(t)'
            : 'Component Swells Comparison: Primary Swell vs Secondary Swell',
        xValues: t,
        primaryTop: modeA === 'superposition' ? total : wave1,
        secondaryTop: modeA === 'superposition' ? wave1 : wave2,
        primaryLabel: modeA === 'superposition' ? 'Resultant Wave η(t)' : 'Primary Swell η₁(t)',
        secondaryLabel: modeA === 'superposition' ? 'Primary Swell Component' : 'Secondary Swell η₂(t)',
        xLabelTop: 'Time (s)',
        yLabelTop: 'Elevation (m)',
        yMinTop: -3.2,
        yMaxTop: 3.2,
        bottomTitle: 'Ocean Swell Frequency Spectrum',
        xSpec: specTotal.freqs,
        primarySpec: specTotal.mags,
        secondarySpec: specW1.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 2.0,
        metrics: [
          { label: 'Swell 1', value: `${p1.toFixed(1)} m @ ${p2.toFixed(2)} Hz` },
          { label: 'Swell 2', value: `${p3.toFixed(1)} m @ ${p4.toFixed(2)} Hz` },
          { label: 'Peak Sum', value: `${(p1 + p3).toFixed(2)} m` },
        ],
      };
    }

    if (demoId === 'radio-comm') {
      const dur = 0.01; // 10 ms
      const fs = N / dur;
      const t = new Float64Array(N);
      const msg = new Float64Array(N);
      const modulated = new Float64Array(N);
      const mixerOut = new Float64Array(N);
      const visualFc = 4800;
      const phiRad = (p4 * Math.PI) / 180;

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * dur;
        t[i] = ti * 1000;
        const m = p2 * Math.cos(2 * Math.PI * p1 * ti);
        msg[i] = m;
        const carrier = Math.cos(2 * Math.PI * visualFc * ti);
        const s = modeA === 'am' ? (1 + 0.65 * m) * carrier : m * carrier;
        const noisyS = s + p3 * deterministicNoise(i, 11);
        modulated[i] = noisyS;

        if (modeA === 'am') {
          mixerOut[i] = Math.abs(noisyS) - 1.0;
        } else {
          mixerOut[i] = 2 * noisyS * Math.cos(2 * Math.PI * visualFc * ti + phiRad);
        }
      }

      const recovered = applyBiquadFilter(mixerOut, fs, 'lowpass', 2200);
      const specMod = computeMagnitudeSpectrum(modulated, fs, 9000);
      const specRec = computeMagnitudeSpectrum(recovered, fs, 9000);

      return {
        topTitle:
          modeA === 'am'
            ? 'Conventional AM Signal s(t) vs Envelope-Recovered Message'
            : 'DSB-SC Modulated Waveform s(t) vs Coherently Demodulated Output',
        xValues: t,
        primaryTop: recovered,
        secondaryTop: msg,
        primaryLabel: 'Recovered Output y(t)',
        secondaryLabel: 'Original Baseband Message m(t)',
        xLabelTop: 'Time (ms)',
        yLabelTop: 'Voltage (V)',
        yMinTop: -2.4,
        yMaxTop: 2.4,
        bottomTitle: 'Modulated Carrier Spectrum |S(f)| vs Recovered |Y(f)|',
        xSpec: specMod.freqs,
        primarySpec: specMod.mags,
        secondarySpec: specRec.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 1.6,
        metrics: [
          { label: 'Scheme', value: modeA === 'am' ? 'Conventional AM' : 'DSB-SC' },
          { label: 'Phase Offset φ', value: modeA === 'am' ? 'Envelope' : `${p4}°` },
          { label: 'cos(φ) Gain', value: modeA === 'am' ? '1.00×' : `${Math.cos(phiRad).toFixed(2)}×` },
        ],
      };
    }

    if (demoId === 'radar-systems') {
      const maxRangeKm = 300;
      const cKmPerMs = 300; // c = 3e5 km/s = 300 km/ms
      const tauMs = (2 * p1) / cKmPerMs; // 0.2 ms .. 2.0 ms
      const durMs = 2.4;
      const fs = N / durMs; // samples per ms
      const t = new Float64Array(N);
      const tx = new Float64Array(N);
      const rx = new Float64Array(N);
      const pwMs = p4 * 0.02; // scaled pulse width

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * durMs;
        t[i] = ti;
        const txPulse = ti >= 0.08 && ti <= 0.08 + pwMs ? 1.5 : 0;
        const echoCenter = 0.08 + tauMs;
        const rxEcho =
          ti >= echoCenter && ti <= echoCenter + pwMs
            ? 0.9 * p2
            : 0;
        tx[i] = txPulse;
        rx[i] = rxEcho + p3 * deterministicNoise(i, 17);
      }

      // Matched-filter moving correlation across pulse width
      const winSamples = Math.max(3, Math.round(pwMs * fs));
      const matched = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        let sum = 0;
        for (let k = 0; k < winSamples && i - k >= 0; k++) {
          sum += rx[i - k];
        }
        matched[i] = sum / winSamples;
      }

      const displayPrimary = modeA === 'raw' ? rx : matched;
      const specRx = computeMagnitudeSpectrum(rx, fs * 1000, 120000);
      const specMatched = computeMagnitudeSpectrum(matched, fs * 1000, 120000);

      return {
        topTitle: 'Transmitted Pulse x(t) vs Delayed Reflected Echo & Matched Detection',
        xValues: t,
        primaryTop: displayPrimary,
        secondaryTop: tx,
        primaryLabel: modeA === 'raw' ? 'Raw Noisy Echo r(t)' : 'Matched Filter Output',
        secondaryLabel: 'Transmitted Pulse x_tx(t)',
        xLabelTop: 'Round-Trip Delay (ms)',
        yLabelTop: 'Amplitude (V)',
        yMinTop: -0.8,
        yMaxTop: 1.8,
        bottomTitle: 'Pulse Spectral Density (Raw Echo vs Matched Filter)',
        xSpec: specMatched.freqs,
        primarySpec: specMatched.mags,
        secondarySpec: specRx.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 0.6,
        metrics: [
          { label: 'Target Range R', value: `${p1} km` },
          { label: 'Echo Delay τ', value: `${tauMs.toFixed(2)} ms` },
          { label: 'Detection Mode', value: modeA === 'raw' ? 'Raw Echo' : 'Matched Filter' },
        ],
      };
    }

    if (demoId === 'audio-dsp') {
      const dur = 0.015; // 15 ms
      const fs = N / dur;
      const t = new Float64Array(N);
      const input = new Float64Array(N);

      for (let i = 0; i < N; i++) {
        const ti = (i / N) * dur;
        t[i] = ti * 1000;
        const bass = 0.85 * Math.sin(2 * Math.PI * 180 * ti);
        const mid = 0.65 * Math.sin(2 * Math.PI * 950 * ti);
        const treble = 0.55 * Math.sin(2 * Math.PI * 2800 * ti);
        const hiss = p3 * deterministicNoise(i, 23);
        input[i] = p2 * (bass + mid + treble) + hiss;
      }

      const filtered = applyBiquadFilter(input, fs, modeA, p1, p4);
      const specIn = computeMagnitudeSpectrum(input, fs, 4500);
      const specOut = computeMagnitudeSpectrum(filtered, fs, 4500);

      return {
        topTitle: `Before vs After ${modeA.toUpperCase()} Filtering (fc = ${p1} Hz)`,
        xValues: t,
        primaryTop: filtered,
        secondaryTop: input,
        primaryLabel: `Filtered Output (${modeA})`,
        secondaryLabel: 'Original Multi-Band Audio Input',
        xLabelTop: 'Time (ms)',
        yLabelTop: 'Level (V)',
        yMinTop: -2.8,
        yMaxTop: 2.8,
        bottomTitle: 'Frequency Response Shaping |X(f)| vs |Y(f)|',
        xSpec: specOut.freqs,
        primarySpec: specOut.mags,
        secondarySpec: specIn.mags,
        xLabelSpec: 'Frequency (Hz)',
        yMaxSpec: 1.5,
        metrics: [
          { label: 'Filter Type', value: modeA.toUpperCase() },
          { label: 'Cutoff / Center', value: `${p1} Hz` },
          { label: 'Input Mix', value: '180 + 950 + 2800 Hz' },
        ],
      };
    }

    // 'wireless-comm'
    const dur = 0.012;
    const fs = N / dur;
    const t = new Float64Array(N);
    const msg = new Float64Array(N);
    const rxNoisy = new Float64Array(N);
    const mixer = new Float64Array(N);
    const fcVisual = 4200;

    for (let i = 0; i < N; i++) {
      const ti = (i / N) * dur;
      t[i] = ti * 1000;
      const m = p2 * (0.7 * Math.sin(2 * Math.PI * 220 * ti) + 0.4 * Math.cos(2 * Math.PI * 520 * ti));
      msg[i] = m;
      const sTx = m * Math.cos(2 * Math.PI * fcVisual * ti);
      const rChannel = p1 * sTx + p3 * deterministicNoise(i, 29);
      rxNoisy[i] = rChannel;
      mixer[i] = 2 * rChannel * Math.cos(2 * Math.PI * fcVisual * ti);
    }

    const recovered = applyBiquadFilter(mixer, fs, 'lowpass', p4);
    const primaryTrace = modeA === 'channel' ? rxNoisy : recovered;
    const specChannel = computeMagnitudeSpectrum(rxNoisy, fs, 7000);
    const specRecovered = computeMagnitudeSpectrum(recovered, fs, 7000);

    return {
      topTitle:
        modeA === 'channel'
          ? 'Noisy Wireless Channel Signal r(t) vs Transmitted Baseband m(t)'
          : 'Recovered Wireless Signal y(t) vs Original Transmitted Message m(t)',
      xValues: t,
      primaryTop: primaryTrace,
      secondaryTop: msg,
      primaryLabel: modeA === 'channel' ? 'Noisy Channel r(t)' : 'Recovered Signal y(t)',
      secondaryLabel: 'Original Transmitted m(t)',
      xLabelTop: 'Time (ms)',
      yLabelTop: 'Amplitude (V)',
      yMinTop: -2.4,
      yMaxTop: 2.4,
      bottomTitle: 'Channel Spectrum |R(f)| vs Recovered Baseband |Y(f)|',
      xSpec: specRecovered.freqs,
      primarySpec: specRecovered.mags,
      secondarySpec: specChannel.mags,
      xLabelSpec: 'Frequency (Hz)',
      yMaxSpec: 1.4,
      metrics: [
        { label: 'Channel Gain α', value: p1.toFixed(2) },
        { label: 'AWGN Noise σ', value: p3.toFixed(2) },
        { label: 'Rx LPF Cutoff', value: `${p4} Hz` },
      ],
    };
  }, [demoId, p1, p2, p3, p4, modeA]);

  const meta = DEMO_META[demoId];
  if (!meta) return null;

  return (
    <div className="space-y-4">
      {/* Header + Quick Switcher */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.05)] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] font-sans text-[14px] font-medium text-[#0F172A] cursor-pointer shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <p className="text-[13px] font-mono text-[#7C3AED] font-medium truncate">
              {meta.subtitle}
            </p>
            <h3 className="font-title text-[17px] font-semibold leading-[1.25] text-[#0F172A] truncate">
              {meta.title}
            </h3>
          </div>
        </div>

        {onLoadInSimulator && demoId === 'radio-comm' && (
          <button
            type="button"
            onClick={() =>
              onLoadInSimulator({
                waveform: 'sine',
                Am: p2,
                fm: p1,
                fc: 10000,
                phiDeg: p4,
                noiseEnabled: p3 > 0.05,
                snrDb: Math.max(6, Math.round(20 - p3 * 25)),
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FFFFFF] font-sans text-[14px] font-medium cursor-pointer shrink-0 transition-colors"
          >
            <span>Open in DSB-SC Simulator</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Category Sibling Quick Switcher */}
      {categoryItems.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {categoryItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectDemo(item.demoId || item.id)}
              className={`px-3.5 py-1.5 rounded-full font-sans text-[14px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                (item.demoId || item.id) === demoId
                  ? 'bg-[#EDE9FE] text-[#6D28D9] border border-[#C4B5FD]'
                  : 'bg-[#FFFFFF] text-[#334155] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-[#CBD5E1]'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}

      {/* Main Split: Left Charts | Right Interactive Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="glass-panel rounded-2xl p-4 space-y-2 text-[#0F172A]">
            <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              {sim.topTitle}
            </h4>
            <DemoSignalCanvas
              xValues={sim.xValues}
              primaryValues={sim.primaryTop}
              secondaryValues={sim.secondaryTop}
              primaryLabel={sim.primaryLabel}
              secondaryLabel={sim.secondaryLabel}
              xLabel={sim.xLabelTop}
              yLabel={sim.yLabelTop}
              yMin={sim.yMinTop}
              yMax={sim.yMaxTop}
              height={195}
            />
          </div>

          <div className="glass-panel rounded-2xl p-4 space-y-2 text-[#0F172A]">
            <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
              {sim.bottomTitle}
            </h4>
            <DemoSignalCanvas
              xValues={sim.xSpec}
              primaryValues={sim.primarySpec}
              secondaryValues={sim.secondarySpec}
              primaryLabel="Output / Filtered Spectrum"
              secondaryLabel="Input / Unfiltered Spectrum"
              primaryColor="#16A34A"
              secondaryColor="#2563EB"
              xLabel={sim.xLabelSpec}
              yLabel="Mag"
              yMin={0}
              yMax={sim.yMaxSpec}
              height={165}
            />
          </div>
        </div>

        {/* Right: Interactive Controls & Metrics */}
        <div className="lg:col-span-4 glass-panel rounded-2xl p-4 space-y-4 text-[#0F172A]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#7C3AED]" />
              <h4 className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
                Interactive Controls
              </h4>
            </div>
            <button
              type="button"
              onClick={() => {
                if (demoId === 'ecg-heartbeat') { setP1(72); setP2(1.4); setP3(0.32); setP4(35); setModeA('bandpass'); }
                else if (demoId === 'earthquake-seismic') { setP1(6.5); setP2(2.0); setP3(0.18); setP4(0.85); setModeA('filtered'); }
                else if (demoId === 'natural-sound') { setP1(260); setP2(4); setP3(0.28); setP4(1200); setModeA('lowpass'); }
                else if (demoId === 'ocean-waves') { setP1(1.2); setP2(0.25); setP3(0.75); setP4(0.42); setModeA('superposition'); }
                else if (demoId === 'radio-comm') { setP1(300); setP2(1.2); setP3(0.15); setP4(0); setModeA('dsb'); }
                else if (demoId === 'radar-systems') { setP1(135); setP2(1.0); setP3(0.32); setP4(6); setModeA('matched'); }
                else if (demoId === 'audio-dsp') { setP1(900); setP2(1.2); setP3(0.18); setP4(600); setModeA('lowpass'); }
                else if (demoId === 'wireless-comm') { setP1(0.75); setP2(1.3); setP3(0.25); setP4(1400); setModeA('recovered'); }
              }}
              className="font-sans text-[14px] font-medium text-[#7C3AED] hover:text-[#6D28D9] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          {demoId === 'ecg-heartbeat' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'bandpass', label: 'Filtered ECG' },
                  { id: 'raw', label: 'Raw Unfiltered' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Heart Rate" value={`${p1} BPM`} min={45} max={140} step={1} num={p1} onChange={setP1} />
              <ControlSlider label="QRS Amplitude" value={`${p2.toFixed(2)} mV`} min={0.6} max={2.0} step={0.05} num={p2} onChange={setP2} />
              <ControlSlider label="60 Hz + EMG Noise" value={p3.toFixed(2)} min={0} max={0.6} step={0.02} num={p3} onChange={setP3} />
              <ControlSlider label="LPF Cutoff" value={`${p4} Hz`} min={15} max={45} step={1} num={p4} onChange={setP4} />
            </div>
          )}

          {demoId === 'earthquake-seismic' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'filtered', label: 'Filtered S-Wave' },
                  { id: 'raw', label: 'Raw Seismogram' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Wave Frequency" value={`${p1.toFixed(1)} Hz`} min={2.5} max={12} step={0.5} num={p1} onChange={setP1} />
              <ControlSlider label="Peak Magnitude" value={`${p2.toFixed(1)} cm/s`} min={0.5} max={2.6} step={0.1} num={p2} onChange={setP2} />
              <ControlSlider label="Ambient Noise" value={p3.toFixed(2)} min={0} max={0.5} step={0.02} num={p3} onChange={setP3} />
              <ControlSlider label="Damping Rate α" value={p4.toFixed(2)} min={0.3} max={1.8} step={0.05} num={p4} onChange={setP4} />
            </div>
          )}

          {demoId === 'natural-sound' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'lowpass', label: 'Low-Pass' },
                  { id: 'bandpass', label: 'Band-Pass' },
                  { id: 'bypass', label: 'Raw' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Fundamental Pitch f₀" value={`${p1} Hz`} min={140} max={550} step={10} num={p1} onChange={setP1} />
              <ControlSlider label="Harmonics Count" value={`${Math.round(p2)}`} min={1} max={7} step={1} num={p2} onChange={setP2} />
              <ControlSlider label="Wind / Breath Noise" value={p3.toFixed(2)} min={0} max={0.6} step={0.02} num={p3} onChange={setP3} />
              <ControlSlider label="Filter Cutoff" value={`${p4} Hz`} min={300} max={2500} step={50} num={p4} onChange={setP4} />
            </div>
          )}

          {demoId === 'ocean-waves' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'superposition', label: 'Superposition' },
                  { id: 'components', label: 'Swell 1 vs 2' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Primary Swell Amp A₁" value={`${p1.toFixed(2)} m`} min={0.3} max={2.0} step={0.05} num={p1} onChange={setP1} />
              <ControlSlider label="Primary Swell Freq f₁" value={`${p2.toFixed(2)} Hz`} min={0.1} max={0.6} step={0.02} num={p2} onChange={setP2} />
              <ControlSlider label="Secondary Swell Amp A₂" value={`${p3.toFixed(2)} m`} min={0} max={1.5} step={0.05} num={p3} onChange={setP3} />
              <ControlSlider label="Secondary Swell Freq f₂" value={`${p4.toFixed(2)} Hz`} min={0.15} max={1.0} step={0.02} num={p4} onChange={setP4} />
            </div>
          )}

          {demoId === 'radio-comm' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'dsb', label: 'DSB-SC' },
                  { id: 'am', label: 'Conventional AM' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Message Freq fm" value={`${p1} Hz`} min={150} max={900} step={25} num={p1} onChange={setP1} />
              <ControlSlider label="Message Amp Am" value={`${p2.toFixed(2)} V`} min={0.4} max={1.8} step={0.05} num={p2} onChange={setP2} />
              <ControlSlider label="Channel Noise" value={p3.toFixed(2)} min={0} max={0.6} step={0.02} num={p3} onChange={setP3} />
              {modeA === 'dsb' && (
                <ControlSlider label="Phase Error φ" value={`${p4}°`} min={0} max={180} step={5} num={p4} onChange={setP4} />
              )}
            </div>
          )}

          {demoId === 'radar-systems' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'matched', label: 'Matched Filter' },
                  { id: 'raw', label: 'Raw Echo' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Target Range R" value={`${p1} km`} min={30} max={280} step={5} num={p1} onChange={setP1} />
              <ControlSlider label="Reflection Strength" value={`${p2.toFixed(2)}`} min={0.3} max={1.5} step={0.05} num={p2} onChange={setP2} />
              <ControlSlider label="Clutter & Noise" value={p3.toFixed(2)} min={0} max={0.6} step={0.02} num={p3} onChange={setP3} />
              <ControlSlider label="Pulse Width" value={`${p4} µs`} min={3} max={12} step={1} num={p4} onChange={setP4} />
            </div>
          )}

          {demoId === 'audio-dsp' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'lowpass', label: 'Low-Pass' },
                  { id: 'highpass', label: 'High-Pass' },
                  { id: 'bandpass', label: 'Band-Pass' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Cutoff / Center Freq" value={`${p1} Hz`} min={200} max={3200} step={50} num={p1} onChange={setP1} />
              <ControlSlider label="Input Gain" value={`${p2.toFixed(2)}×`} min={0.4} max={1.8} step={0.05} num={p2} onChange={setP2} />
              <ControlSlider label="Broadband Hiss" value={p3.toFixed(2)} min={0} max={0.5} step={0.02} num={p3} onChange={setP3} />
              {modeA === 'bandpass' && (
                <ControlSlider label="Pass Bandwidth" value={`${p4} Hz`} min={250} max={1400} step={50} num={p4} onChange={setP4} />
              )}
            </div>
          )}

          {demoId === 'wireless-comm' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-full border border-[#E2E8F0]">
                {[
                  { id: 'recovered', label: 'Recovered Rx' },
                  { id: 'channel', label: 'Noisy Channel' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeA(m.id)}
                    className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      modeA === m.id ? 'bg-[#7C3AED] text-[#FFFFFF]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <ControlSlider label="Path Gain α" value={p1.toFixed(2)} min={0.2} max={1.0} step={0.05} num={p1} onChange={setP1} />
              <ControlSlider label="Tx Signal Amp" value={`${p2.toFixed(2)} V`} min={0.5} max={1.8} step={0.05} num={p2} onChange={setP2} />
              <ControlSlider label="Channel AWGN σ" value={p3.toFixed(2)} min={0} max={0.7} step={0.02} num={p3} onChange={setP3} />
              <ControlSlider label="Receiver LPF" value={`${p4} Hz`} min={500} max={3500} step={100} num={p4} onChange={setP4} />
            </div>
          )}

          {/* Live Calculated Metrics */}
          <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#E2E8F0]">
            {sim.metrics.map((m) => (
              <div
                key={m.label}
                className="flex items-center justify-between glass-row rounded-2xl px-3.5 py-2"
              >
                <span className="font-sans text-[14px] font-medium text-[#475569]">{m.label}</span>
                <span className="font-mono text-[14px] font-medium text-[#7C3AED] tabular-nums">{m.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom: Relevant Equation & Engineering Explanation */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 text-[#0F172A]">
        <div className="lg:col-span-6 space-y-1.5">
          <div className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            Signal Model &amp; Equation
          </div>
          <div className="glass-row rounded-2xl px-3.5 py-2.5 text-[14px] overflow-x-auto text-[#0F172A]">
            <KatexFormula tex={meta.equation} />
          </div>
        </div>
        <div className="lg:col-span-6 space-y-1.5 lg:pl-4 lg:border-l border-[#E2E8F0]">
          <div className="font-title text-[17px] font-semibold leading-[1.25] text-[#334155]">
            Engineering Explanation
          </div>
          <p className="font-sans text-[14px] text-[#334155] leading-[1.5]">{meta.summary}</p>
        </div>
      </div>
    </div>
  );
}

function ControlSlider({ label, value, min, max, step, num, onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center gap-2">
        <span className="font-sans text-[14px] font-medium text-[#475569]">{label}</span>
        <span className="font-mono text-[14px] font-medium text-[#7C3AED] tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={num}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
        aria-label={label}
      />
    </div>
  );
}
