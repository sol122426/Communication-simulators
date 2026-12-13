/**
 * Independent audio preprocessing, VAD / silence detection, acoustic feature extraction,
 * normalization, and WAV encoding for AI Voice Identification.
 */

const TARGET_SAMPLE_RATE = 16000;
const MAX_ANALYZE_SECONDS = 20;
export const MIN_RECORDING_SECONDS = 0.8;
const MIN_VOICED_SECONDS = 0.15;
const MIN_RMS_THRESHOLD = 0.002;

/**
 * Remove DC offset from mono Float32Array.
 */
function removeDcOffset(samples) {
  const n = samples.length;
  if (n === 0) return samples;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += samples[i];
  const mean = sum / n;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = samples[i] - mean;
  }
  return out;
}

/**
 * Downsample mono Float32Array to TARGET_SAMPLE_RATE with box-filter anti-aliasing + linear interpolation.
 */
function resampleMono(samples, sourceRate, targetRate) {
  if (sourceRate === targetRate) {
    return samples;
  }
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLength);

  if (ratio > 1.2) {
    const halfWin = Math.max(1, Math.floor(ratio * 0.5));
    for (let i = 0; i < outLength; i++) {
      const center = Math.round(i * ratio);
      const start = Math.max(0, center - halfWin);
      const end = Math.min(samples.length - 1, center + halfWin);
      let acc = 0;
      for (let j = start; j <= end; j++) acc += samples[j];
      out[i] = acc / (end - start + 1);
    }
    return out;
  }

  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    const i0 = Math.floor(srcPos);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = srcPos - i0;
    out[i] = samples[i0] + (samples[i1] - samples[i0]) * frac;
  }
  return out;
}

/**
 * Compute RMS, Voice Activity Ratio, voiced duration, active speech bounds, and pitch metrics.
 */
function computeAcousticMetrics(samples, sampleRate) {
  const n = samples.length;
  const durationSec = n / sampleRate;

  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i];
    sumSq += v * v;
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
  }
  const rmsLevel = n > 0 ? Math.sqrt(sumSq / n) : 0;
  const rmsDb = rmsLevel > 1e-6 ? 20 * Math.log10(rmsLevel) : -120;

  const frameLen = Math.floor(sampleRate * 0.03); // 30 ms
  const hopLen = Math.floor(sampleRate * 0.015); // 15 ms
  const hopSec = hopLen / sampleRate;
  const minLag = Math.floor(sampleRate / 520);
  const maxLag = Math.floor(sampleRate / 65);

  let totalFrames = 0;
  let voicedFrames = 0;
  let firstActiveSample = -1;
  let lastActiveSample = -1;
  const pitches = [];

  const frameRmsThreshold = Math.max(0.0025, Math.min(0.01, peak * 0.12));

  for (let start = 0; start + frameLen <= n; start += hopLen) {
    totalFrames += 1;
    let frameEnergy = 0;
    for (let i = 0; i < frameLen; i++) {
      const s = samples[start + i];
      frameEnergy += s * s;
    }
    const frameRms = Math.sqrt(frameEnergy / frameLen);
    if (frameRms < frameRmsThreshold) continue;

    voicedFrames += 1;
    if (firstActiveSample === -1) firstActiveSample = start;
    lastActiveSample = Math.min(n, start + frameLen);

    let bestLag = -1;
    let bestCorr = 0;
    for (let lag = minLag; lag <= maxLag && lag < frameLen - 16; lag++) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      const limit = frameLen - lag;
      for (let i = 0; i < limit; i++) {
        const a = samples[start + i];
        const b = samples[start + i + lag];
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB);
      if (denom > 1e-8) {
        const corr = num / denom;
        if (corr > bestCorr) {
          bestCorr = corr;
          bestLag = lag;
        }
      }
    }

    if (bestLag > 0 && bestCorr >= 0.45) {
      pitches.push(sampleRate / bestLag);
    }
  }

  let medianPitchHz = null;
  if (pitches.length >= 3) {
    pitches.sort((a, b) => a - b);
    medianPitchHz = Math.round(pitches[Math.floor(pitches.length / 2)]);
  }

  const voicedRatio = totalFrames > 0 ? voicedFrames / totalFrames : 0;
  const voicedDurationSec = voicedFrames * hopSec;

  return {
    durationSec,
    rmsLevel,
    rmsDb,
    peakAmplitude: peak,
    voicedRatio,
    voicedDurationSec,
    firstActiveSample,
    lastActiveSample,
    medianPitchHz,
  };
}

/**
 * Trim leading/trailing silence (with 150ms padding) and normalize peak to 0.90 for classifier input.
 */
function preprocessForClassifier(samples, sampleRate, metrics) {
  const padSamples = Math.floor(sampleRate * 0.15);
  let startIdx = 0;
  let endIdx = samples.length;

  if (metrics.firstActiveSample >= 0 && metrics.lastActiveSample > metrics.firstActiveSample) {
    startIdx = Math.max(0, metrics.firstActiveSample - padSamples);
    endIdx = Math.min(samples.length, metrics.lastActiveSample + padSamples);
  }

  const trimmed = samples.subarray(startIdx, endIdx);
  let peak = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const a = Math.abs(trimmed[i]);
    if (a > peak) peak = a;
  }

  const normalized = new Float32Array(trimmed.length);
  const scale = peak > 1e-4 ? 0.9 / peak : 1.0;
  for (let i = 0; i < trimmed.length; i++) {
    normalized[i] = Math.max(-0.98, Math.min(0.98, trimmed[i] * scale));
  }
  return normalized;
}

/**
 * Encode mono Float32Array samples [-1, 1] into a 16-bit PCM RIFF WAV ArrayBuffer.
 */
function encodeWav16BitMono(samples, sampleRate) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function buildPreparedResult(monoRaw, sourceSampleRate) {
  const maxFrames = Math.min(monoRaw.length, Math.floor(sourceSampleRate * MAX_ANALYZE_SECONDS));
  const bounded = monoRaw.subarray(0, maxFrames);
  const cleanMono = removeDcOffset(bounded);

  const resampled = resampleMono(cleanMono, sourceSampleRate, TARGET_SAMPLE_RATE);
  const metrics = computeAcousticMetrics(resampled, TARGET_SAMPLE_RATE);

  const tooShort = metrics.durationSec < MIN_RECORDING_SECONDS;
  const noVoiceDetected =
    tooShort ||
    metrics.rmsLevel < MIN_RMS_THRESHOLD ||
    metrics.peakAmplitude < 0.004 ||
    metrics.voicedDurationSec < MIN_VOICED_SECONDS ||
    metrics.voicedRatio < 0.02;

  // Compact waveform preview (160 points)
  const previewCount = 160;
  const previewSamples = new Float32Array(previewCount);
  const step = Math.max(1, Math.floor(resampled.length / previewCount));
  for (let i = 0; i < previewCount; i++) {
    const start = i * step;
    let maxAbs = 0;
    let signed = 0;
    for (let j = 0; j < step && start + j < resampled.length; j++) {
      const val = resampled[start + j];
      if (Math.abs(val) > maxAbs) {
        maxAbs = Math.abs(val);
        signed = val;
      }
    }
    previewSamples[i] = signed;
  }

  // Full-rate normalized playback audio for Original & Recovered Demodulated cards
  const playbackSamples = new Float32Array(cleanMono.length);
  let rawPeak = 0;
  for (let i = 0; i < cleanMono.length; i++) {
    const a = Math.abs(cleanMono[i]);
    if (a > rawPeak) rawPeak = a;
  }
  const normScale = rawPeak > 1e-4 ? 0.85 / rawPeak : 1.0;
  for (let i = 0; i < cleanMono.length; i++) {
    playbackSamples[i] = Math.max(-0.98, Math.min(0.98, cleanMono[i] * normScale));
  }

  let wavBase64 = null;
  if (!noVoiceDetected) {
    const classifierSamples = preprocessForClassifier(resampled, TARGET_SAMPLE_RATE, metrics);
    const wavBuffer = encodeWav16BitMono(classifierSamples, TARGET_SAMPLE_RATE);
    wavBase64 = arrayBufferToBase64(wavBuffer);
  }

  return {
    wavBase64,
    mimeType: 'audio/wav',
    metrics,
    previewSamples,
    tooShort,
    noVoiceDetected,
    playbackAudio: {
      samples: playbackSamples,
      sampleRate: sourceSampleRate,
      duration: cleanMono.length / sourceSampleRate,
      label: 'Listening Voice',
    },
  };
}

/**
 * Primary path: prepare captured raw PCM Float32Array directly (zero codec/decodeAudioData failure).
 */
export function preparePcmVoiceForAnalysis(pcmChunks, sourceSampleRate) {
  let totalLen = 0;
  for (let i = 0; i < pcmChunks.length; i++) {
    totalLen += pcmChunks[i].length;
  }
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (let i = 0; i < pcmChunks.length; i++) {
    merged.set(pcmChunks[i], offset);
    offset += pcmChunks[i].length;
  }
  return buildPreparedResult(merged, sourceSampleRate);
}

/**
 * Fallback path: decode MediaRecorder Blob if direct PCM chunks were unavailable.
 */
export async function prepareRecordedVoiceForAnalysis(blob) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const numChannels = decoded.numberOfChannels;
    const monoRaw = new Float32Array(decoded.length);
    for (let ch = 0; ch < numChannels; ch++) {
      const chData = decoded.getChannelData(ch);
      for (let i = 0; i < decoded.length; i++) {
        monoRaw[i] += chData[i] / numChannels;
      }
    }
    return buildPreparedResult(monoRaw, decoded.sampleRate);
  } finally {
    ctx.close().catch(() => {});
  }
}
