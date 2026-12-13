/**
 * Mathematical DSP utilities for the Human Voice and Noise Simulation.
 * Implements zero-mean Gaussian noise generation (Box-Muller), exact signal/noise
 * power scaling from target SNR (dB), live RMS metering, and anti-clipping headroom.
 */

export const MAX_VOICE_SECONDS = 60;

export const VOICE_PRESETS = {
  speaker2: {
    id: 'speaker2',
    label: 'Ted Talk (Kevin Surace)',
    subtitle: 'Clear keynote speaker (1:00)',
    url: '/assets/dsb_voice_talk_60s.mp3',
  },
};

export const SNR_LEVELS = [
  { id: 'clean', snrDb: null, label: 'No Noise', description: 'Original clear voice' },
  { id: '30', snrDb: 30, label: '30 dB', description: 'Almost clear' },
  { id: '20', snrDb: 20, label: '20 dB', description: 'Slight background noise' },
  { id: '10', snrDb: 10, label: '10 dB', description: 'Noticeable noise' },
  { id: '5', snrDb: 5, label: '5 dB', description: 'Strong noise' },
  { id: '0', snrDb: 0, label: '0 dB', description: 'Very noisy' },
  { id: '-5', snrDb: -5, label: '-5 dB', description: 'Extremely noisy' },
];

/**
 * Downmix AudioBuffer to mono Float32Array while preserving original signal quality
 * (only scales down if peak > 0.95 to prevent clipping), and compute exact signal power P_s.
 */
export function extractCleanVoiceData(audioBuffer, meta = {}) {
  const sampleRate = audioBuffer.sampleRate || 24000;
  const maxFrames = Math.min(audioBuffer.length, Math.floor(sampleRate * MAX_VOICE_SECONDS));
  const numChannels = Math.max(1, audioBuffer.numberOfChannels || 1);
  const samples = new Float32Array(maxFrames);

  for (let ch = 0; ch < numChannels; ch++) {
    const chData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < maxFrames; i++) {
      samples[i] += chData[i] / numChannels;
    }
  }

  let peak = 0;
  for (let i = 0; i < maxFrames; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }

  if (peak > 0.95) {
    const normScale = 0.95 / peak;
    for (let i = 0; i < maxFrames; i++) {
      samples[i] *= normScale;
    }
    peak = 0.95;
  }

  let sumSq = 0;
  let firstSpeechSec = 0;
  let foundSpeech = false;
  for (let i = 0; i < maxFrames; i++) {
    const v = samples[i];
    sumSq += v * v;
    if (!foundSpeech && Math.abs(v) >= 0.05) {
      firstSpeechSec = i / sampleRate;
      foundSpeech = true;
    }
  }

  const signalPower = maxFrames > 0 ? sumSq / maxFrames : 0;
  const signalRms = Math.sqrt(signalPower);
  const duration = maxFrames / sampleRate;

  if (firstSpeechSec > Math.max(0, duration - 0.5)) {
    firstSpeechSec = 0;
  }

  return {
    samples,
    sampleRate,
    duration,
    firstSpeechSec,
    signalPower,
    signalRms,
    cleanPeak: peak,
    id: meta.id || VOICE_PRESETS.speaker2.id,
    label: meta.label || VOICE_PRESETS.speaker2.label,
    isCustom: Boolean(meta.isCustom),
  };
}

/**
 * Generate real zero-mean, unit-variance Gaussian noise w_0[n] ~ N(0, 1)
 * using the Box-Muller transform, then enforce exact zero sample mean and unit variance.
 */
export function generateUnitGaussianNoise(length) {
  const noise = new Float32Array(length);
  if (length <= 0) return noise;

  for (let i = 0; i < length; i += 2) {
    let u1 = 0;
    let u2 = 0;
    while (u1 <= 1e-12) u1 = Math.random();
    while (u2 <= 1e-12) u2 = Math.random();

    const mag = Math.sqrt(-2.0 * Math.log(u1));
    const angle = 2.0 * Math.PI * u2;
    noise[i] = mag * Math.cos(angle);
    if (i + 1 < length) {
      noise[i + 1] = mag * Math.sin(angle);
    }
  }

  let sum = 0;
  for (let i = 0; i < length; i++) {
    sum += noise[i];
  }
  const mean = sum / length;

  let sumSq = 0;
  for (let i = 0; i < length; i++) {
    const centered = noise[i] - mean;
    noise[i] = centered;
    sumSq += centered * centered;
  }

  const std = Math.sqrt(sumSq / length);
  if (std > 1e-9) {
    const invStd = 1 / std;
    for (let i = 0; i < length; i++) {
      noise[i] *= invStd;
    }
  }

  return noise;
}

/**
 * Mathematically compute noisy voice samples y[n] = x[n] + w[n],
 * where P_n = P_s / 10^(SNR_dB / 10) and w[n] = sqrt(P_n) * unitNoise[n].
 */
export function mixVoiceWithAwgn(cleanSamples, unitNoise, signalPower, noiseEnabled, snrDb) {
  const length = cleanSamples ? cleanSamples.length : 0;
  if (!cleanSamples || length === 0) {
    return {
      noisySamples: new Float32Array(0),
      noisePower: 0,
      noiseStd: 0,
      actualSnrDb: Infinity,
      noisyPeak: 0,
      noiseMean: 0,
    };
  }

  let cleanPeak = 0;
  for (let i = 0; i < length; i++) {
    const a = Math.abs(cleanSamples[i]);
    if (a > cleanPeak) cleanPeak = a;
  }

  if (!noiseEnabled || snrDb === null || snrDb === undefined) {
    return {
      noisySamples: cleanSamples,
      noisePower: 0,
      noiseStd: 0,
      actualSnrDb: Infinity,
      noisyPeak: cleanPeak,
      noiseMean: 0,
    };
  }

  const snrLinear = Math.pow(10, snrDb / 10);
  const targetNoisePower = signalPower > 0 ? signalPower / snrLinear : 0;
  const noiseStd = Math.sqrt(targetNoisePower);

  const noisySamples = new Float32Array(length);
  let noiseSum = 0;
  let noiseSumSq = 0;
  let noisyPeak = 0;

  for (let i = 0; i < length; i++) {
    const w = noiseStd * (unitNoise ? unitNoise[i] : 0);
    const y = cleanSamples[i] + w;
    noisySamples[i] = y;
    noiseSum += w;
    noiseSumSq += w * w;
    const absY = Math.abs(y);
    if (absY > noisyPeak) noisyPeak = absY;
  }

  const measuredNoisePower = noiseSumSq / length;
  const actualSnrDb =
    measuredNoisePower > 1e-15 && signalPower > 0
      ? 10 * Math.log10(signalPower / measuredNoisePower)
      : Infinity;

  return {
    noisySamples,
    noisePower: measuredNoisePower,
    noiseStd,
    actualSnrDb,
    noisyPeak,
    noiseMean: noiseSum / length,
  };
}

/**
 * Deterministic anti-clipping scale factor shared across clean and noisy playback.
 */
export function computeSafeHeadroomScale(cleanPeak, signalPower, minSnrDb = -5) {
  const maxSigma =
    signalPower > 0 ? Math.sqrt(signalPower / Math.pow(10, minSnrDb / 10)) : 0;
  const worstCasePeak = Math.max(0.95, cleanPeak + 4.2 * maxSigma);
  return Math.min(1.0, 0.94 / worstCasePeak);
}

/**
 * Compute instantaneous RMS energy in a short window around currentTimeSec
 * for lively speech-level metering.
 */
export function computeInstantaneousRms(samples, sampleRate, timeSec, windowMs = 60) {
  if (!samples || samples.length === 0 || !sampleRate) return 0;
  const winLen = Math.max(32, Math.floor((sampleRate * windowMs) / 1000));
  const centerIdx = Math.min(samples.length - 1, Math.max(0, Math.floor(timeSec * sampleRate)));
  const start = Math.max(0, centerIdx - Math.floor(winLen / 2));
  const end = Math.min(samples.length, start + winLen);
  if (end <= start) return 0;

  let sumSq = 0;
  for (let i = start; i < end; i++) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / (end - start));
}

/**
 * Extract min/max waveform envelope bins across [startSec, startSec + windowSec].
 */
export function extractWaveformEnvelope(
  samples,
  sampleRate,
  startSec,
  windowSec,
  numBins = 480
) {
  const minArr = new Float32Array(numBins);
  const maxArr = new Float32Array(numBins);

  if (!samples || samples.length === 0 || !sampleRate) {
    return { minArr, maxArr };
  }

  const totalSamples = samples.length;
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const spanSamples = Math.max(numBins, Math.floor(windowSec * sampleRate));
  const endIdx = Math.min(totalSamples, startIdx + spanSamples);
  const actualSpan = Math.max(1, endIdx - startIdx);

  for (let b = 0; b < numBins; b++) {
    const i0 = startIdx + Math.floor((b / numBins) * actualSpan);
    const i1 = Math.min(
      totalSamples,
      Math.max(i0 + 1, startIdx + Math.floor(((b + 1) / numBins) * actualSpan))
    );

    let lo = Infinity;
    let hi = -Infinity;
    for (let i = i0; i < i1; i++) {
      const v = samples[i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }

    if (lo === Infinity) {
      lo = 0;
      hi = 0;
    }
    minArr[b] = lo;
    maxArr[b] = hi;
  }

  return { minArr, maxArr };
}
