import { VOICE_BANDWIDTH_HZ, gaussianRandom } from '../modulationMath.js';

/**
 * 2nd-order Butterworth Low-Pass Filter (IIR) with frequency-response helper.
 */
class ButterworthStage2 {
  constructor(cutoffHz, sampleRate) {
    this.setCoeffs(cutoffHz, sampleRate);
    this.reset();
  }

  setCoeffs(fc, fs) {
    const safeFc = Math.max(20, Math.min(fc, fs * 0.45));
    const omega = Math.tan((Math.PI * safeFc) / fs);
    const omega2 = omega * omega;
    const sqrt2 = Math.SQRT2;
    const denom = 1 + sqrt2 * omega + omega2;
    this.b0 = omega2 / denom;
    this.b1 = (2 * omega2) / denom;
    this.b2 = omega2 / denom;
    this.a1 = (2 * (omega2 - 1)) / denom;
    this.a2 = (1 - sqrt2 * omega + omega2) / denom;
  }

  reset() {
    this.x1 = 0;
    this.x2 = 0;
    this.y1 = 0;
    this.y2 = 0;
  }

  process(x) {
    const y =
      this.b0 * x +
      this.b1 * this.x1 +
      this.b2 * this.x2 -
      this.a1 * this.y1 -
      this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }

  filterZeroPhase(arr) {
    const n = arr.length;
    const pad = Math.min(128, n - 1);
    const runPass = (input) => {
      this.reset();
      // Warm up with reflected prefix to eliminate startup transient
      for (let i = pad; i > 0; i--) {
        this.process(input[i]);
      }
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        out[i] = this.process(input[i]);
      }
      return out;
    };

    const fwd = runPass(arr);
    // Reverse pass for zero phase distortion
    const revIn = new Float64Array(n);
    for (let i = 0; i < n; i++) revIn[i] = fwd[n - 1 - i];
    const revOut = runPass(revIn);
    const finalOut = new Float64Array(n);
    for (let i = 0; i < n; i++) finalOut[i] = revOut[n - 1 - i];
    return finalOut;
  }
}

function sampleVoiceAtTime(samples, sampleRate, duration, sec) {
  if (!samples || samples.length === 0) return 0;
  const wrappedSec = duration > 0 ? ((sec % duration) + duration) % duration : 0;
  const pos = wrappedSec * sampleRate;
  const idx0 = Math.floor(pos);
  const idx1 = Math.min(samples.length - 1, idx0 + 1);
  const frac = pos - idx0;
  const v0 = samples[Math.min(samples.length - 1, Math.max(0, idx0))];
  const v1 = samples[Math.max(0, idx1)];
  return v0 + (v1 - v0) * frac;
}

function evalMessage(waveform, Am, fm, thetaMRad, t) {
  const phase = 2 * Math.PI * fm * t + thetaMRad;
  if (waveform === 'square') {
    return Math.cos(phase) >= 0 ? Am : -Am;
  }
  if (waveform === 'triangle') {
    const normPhase = ((((fm * t + thetaMRad / (2 * Math.PI)) + 0.5) % 1) + 1) % 1;
    return Am * (1 - 4 * Math.abs(normPhase - 0.5));
  }
  return Am * Math.cos(phase);
}

/**
 * Deterministic LCG-seeded Gaussian noise generator so static views don't flicker uncontrollably
 * unless time advances.
 */
function seededGaussian(seed) {
  const u1 = Math.max(1e-7, ((Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1 + 1) % 1);
  const u2 = ((Math.sin(seed * 93.9898 + 19.133) * 24634.6345) % 1 + 1) % 1;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}


/**
 * Computes complete DSB-SC 3D & 2D mathematical signals, power analysis,
 * spectrum, LPF frequency response, and deterministic diagnostics.
 * Explicit load impedance assumption: R = 1 Ohm.
 */
export function computeDsb3DSignals({
  Am = 1.0,
  fm = 280,
  thetaMDeg = 0,
  Ac = 1.0,
  fc = 10000,
  thetaCDeg = 0,
  phiDeg = 0,
  deltaF = 0,
  waveform = 'sine',
  noiseEnabled = false,
  snrDb = 20,
  lpfCutoff = 2800,
  lpfOrder = 6,
  animTime = 0,
  voiceData = null,
  voiceTime = 0,
  activeModule = 'M5',
}) {
  const isVoice = waveform === 'voice';
  const thetaMRad = (thetaMDeg * Math.PI) / 180;
  const thetaCRad = (thetaCDeg * Math.PI) / 180;
  const phiRad = (phiDeg * Math.PI) / 180;

  // Use a 25 ms span during Frequency Mismatch lab (M12),
  // 20 ms for voice, 10 ms for standard RF/modulation inspection.
  const timeSpan = activeModule === 'M12' ? 0.025 : isVoice ? 0.02 : 0.01;
  const numPoints = 1024;
  const dt = timeSpan / numPoints;
  const sampleRate = 1 / dt;

  // Visual carrier keeps RF cycles crisp on 1024 samples while preserving fc proportionality
  // At 5..50 kHz -> 3200..8600 Hz visual frequency, safely below Nyquist (fs >= 40960 Hz)
  const visualFc = 3200 + ((Math.max(5000, Math.min(50000, fc)) - 5000) / 45000) * 5400;

  const tValues = new Float64Array(numPoints);
  const mValues = new Float64Array(numPoints);
  const cValues = new Float64Array(numPoints);
  const sValues = new Float64Array(numPoints);
  const nValues = new Float64Array(numPoints);
  const rValues = new Float64Array(numPoints);
  const loValues = new Float64Array(numPoints);
  const vRawValues = new Float64Array(numPoints); // r(t)*cos(...)
  const vScaledValues = new Float64Array(numPoints); // 2/Ac * r(t)*cos(...)
  const absEnvPos = new Float64Array(numPoints);
  const absEnvNeg = new Float64Array(numPoints);

  const hasVoice = isVoice && voiceData && voiceData.samples && voiceData.samples.length > 0;
  const voiceSamples = hasVoice ? voiceData.samples : null;
  const voiceSr = hasVoice ? voiceData.sampleRate : 24000;
  const voiceDur = hasVoice ? voiceData.duration : 60;

  let cleanPowerSum = 0;
  let zeroCrossings = 0;
  let negCount = 0;
  let prevM = 0;

  for (let i = 0; i < numPoints; i++) {
    const t = i * dt;
    const tAnim = isVoice ? t + voiceTime : t + animTime * 0.0012;
    tValues[i] = t;

    let m = 0;
    if (isVoice) {
      m = hasVoice ? Am * sampleVoiceAtTime(voiceSamples, voiceSr, voiceDur, tAnim) : 0;
    } else {
      m = evalMessage(waveform, Am, fm, thetaMRad, tAnim);
    }

    mValues[i] = m;
    if (m < -1e-4) negCount++;
    if (i > 0 && ((prevM >= 0 && m < 0) || (prevM < 0 && m >= 0))) {
      zeroCrossings++;
    }
    prevM = m;

    const carrierPhase = 2 * Math.PI * visualFc * tAnim + thetaCRad;
    const c = Ac * Math.cos(carrierPhase);
    cValues[i] = c;

    // DSB-SC Modulated: s(t) = m(t) * c(t)
    const s = m * c;
    sValues[i] = s;
    cleanPowerSum += s * s;

    absEnvPos[i] = Math.abs(m * Ac);
    absEnvNeg[i] = -Math.abs(m * Ac);
  }

  const pSignalClean = Math.max(1e-9, cleanPowerSum / numPoints); // R = 1 Ohm
  const targetSnrLinear = noiseEnabled ? Math.pow(10, snrDb / 10) : Infinity;
  const targetNoisePower = noiseEnabled ? pSignalClean / targetSnrLinear : 0;
  const sigmaNoise = noiseEnabled ? Math.sqrt(targetNoisePower) : 0;

  const gainNorm = Ac > 1e-4 ? 2.0 / Ac : 2.0;

  let noisePowerSum = 0;
  let receivedPowerSum = 0;
  let msgPowerSum = 0;

  for (let i = 0; i < numPoints; i++) {
    const t = tValues[i];
    const tAnim = isVoice ? t + voiceTime : t + animTime * 0.0012;

    const n = noiseEnabled ? seededGaussian(i + Math.floor(animTime * 20) * 1.13) * sigmaNoise : 0;
    nValues[i] = n;
    const r = sValues[i] + n;
    rValues[i] = r;

    const lo = Math.cos(2 * Math.PI * (visualFc + deltaF) * tAnim + thetaCRad + phiRad);
    loValues[i] = lo;

    const vRaw = r * lo;
    vRawValues[i] = vRaw;
    vScaledValues[i] = vRaw * gainNorm;

    msgPowerSum += mValues[i] * mValues[i];
    noisePowerSum += n * n;
    receivedPowerSum += r * r;
  }

  // Zero-phase Butterworth LPF
  const numPasses = lpfOrder <= 2 ? 1 : 2;
  let filtered = vScaledValues;
  for (let st = 0; st < numPasses; st++) {
    const stage = new ButterworthStage2(lpfCutoff, sampleRate);
    filtered = stage.filterZeroPhase(filtered);
  }
  const mRecValues = filtered;

  // Compute numerical & theoretical powers (Explicit R = 1 Ohm)
  const R_OHM = 1.0;
  const pMsgNum = msgPowerSum / numPoints / R_OHM;
  const pDsbNum = cleanPowerSum / numPoints / R_OHM;
  const pNoiseNum = noisePowerSum / numPoints / R_OHM;
  const pRxNum = receivedPowerSum / numPoints / R_OHM;
  const rmsMsg = Math.sqrt(pMsgNum);

  const pMsgTheory =
    waveform === 'sine'
      ? (Am * Am) / (2 * R_OHM)
      : waveform === 'triangle'
      ? (Am * Am) / (3 * R_OHM)
      : waveform === 'square'
      ? (Am * Am) / R_OHM
      : pMsgNum;

  const pDsbTheory =
    waveform === 'sine'
      ? (Ac * Ac * Am * Am) / (4 * R_OHM)
      : (Ac * Ac * pMsgTheory) / 2;

  const pSidebandSingleTheory = pDsbTheory / 2;
  const pCarrierTheory = 0;

  const snrLinearMeasured = pNoiseNum > 1e-12 ? pDsbNum / pNoiseNum : Infinity;
  const snrDbMeasured = pNoiseNum > 1e-12 ? 10 * Math.log10(snrLinearMeasured) : Infinity;

  // Recovery correlation & RMSE
  let meanM = 0;
  let meanRec = 0;
  for (let i = 0; i < numPoints; i++) {
    meanM += mValues[i];
    meanRec += mRecValues[i];
  }
  meanM /= numPoints;
  meanRec /= numPoints;

  let cov = 0;
  let varM = 0;
  let varRec = 0;
  let sqErr = 0;
  for (let i = 0; i < numPoints; i++) {
    const dm = mValues[i] - meanM;
    const dr = mRecValues[i] - meanRec;
    cov += dm * dr;
    varM += dm * dm;
    varRec += dr * dr;
    const err = mRecValues[i] - mValues[i];
    sqErr += err * err;
  }
  const correlation = Math.sqrt(varM * varRec) > 1e-8 ? cov / Math.sqrt(varM * varRec) : 0;
  const rmse = Math.sqrt(sqErr / numPoints);
  const cosPhi = Math.cos(phiRad);

  const effFm = isVoice ? VOICE_BANDWIDTH_HZ : fm;

  // Spectrum data (Passband centered at fc, and Baseband 0..spanF)
  const specPoints = 320;
  const spanF = Math.max(6500, effFm * 2.6);
  const fMin = fc - spanF;
  const fMax = fc + spanF;
  const fStep = (fMax - fMin) / (specPoints - 1);

  const fPassFreqs = new Float64Array(specPoints);
  const fPassMag = new Float64Array(specPoints);
  const fBaseFreqs = new Float64Array(specPoints);
  const fBaseMag = new Float64Array(specPoints);
  const fMixerPreLpfFreqs = new Float64Array(specPoints);
  const fMixerPreLpfMag = new Float64Array(specPoints);
  const fLpfRespMag = new Float64Array(specPoints);

  const basePeak = 0.5 * Am * Ac;
  const noiseFloor = noiseEnabled ? Math.sqrt(targetNoisePower) * 0.14 : 0;
  const sigmaPeak = Math.max(35, spanF * 0.015);
  const harmonics = waveform === 'sine' ? [1] : isVoice ? [1, 2, 3, 4] : [1, 3, 5, 7];

  const maxMixerF = Math.max(8500, 2.3 * visualFc);
  const mixerStep = maxMixerF / (specPoints - 1);
  const filterPow = 2 * lpfOrder;

  for (let i = 0; i < specPoints; i++) {
    const fp = fMin + i * fStep;
    fPassFreqs[i] = fp;
    const fb = (i / (specPoints - 1)) * spanF;
    fBaseFreqs[i] = fb;

    const nSpec = noiseEnabled ? Math.abs(seededGaussian(i * 3.1 + animTime)) * noiseFloor : 0;

    let magP = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const n = harmonics[h];
      let hAmp = basePeak;
      if (waveform === 'square') hAmp = (4 / (Math.PI * n)) * basePeak;
      else if (waveform === 'triangle') hAmp = (8 / (Math.PI * Math.PI * n * n)) * basePeak;
      else if (isVoice) hAmp = (0.8 / n) * basePeak;

      const fUsed = isVoice ? n * 650 : n * fm;
      const dL = (fp - (fc - fUsed)) / sigmaPeak;
      const dU = (fp - (fc + fUsed)) / sigmaPeak;
      magP += hAmp * (Math.exp(-0.5 * dL * dL) + Math.exp(-0.5 * dU * dU));
    }
    fPassMag[i] = magP + nSpec;

    let magB = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const n = harmonics[h];
      let hAmpB = Am * Math.abs(cosPhi);
      if (waveform === 'square') hAmpB *= 4 / (Math.PI * n);
      else if (waveform === 'triangle') hAmpB *= 8 / (Math.PI * Math.PI * n * n);
      else if (isVoice) hAmpB *= 0.8 / n;
      const fUsed = isVoice ? n * 650 : n * fm;
      const dB = (fb - fUsed) / sigmaPeak;
      const lpfGain = 1 / Math.sqrt(1 + Math.pow(fb / Math.max(50, lpfCutoff), filterPow));
      magB += hAmpB * lpfGain * Math.exp(-0.5 * dB * dB);
    }
    fBaseMag[i] = magB + nSpec;

    // Mixer Pre-LPF spectrum (baseband fm + double-frequency 2*visualFc sidebands) + |H(f)|
    const fmFreq = i * mixerStep;
    fMixerPreLpfFreqs[i] = fmFreq;
    const hVal = 1 / Math.sqrt(1 + Math.pow(fmFreq / Math.max(50, lpfCutoff), filterPow));
    fLpfRespMag[i] = hVal;

    const sigPeak = Math.max(120, maxMixerF * 0.015);
    const dBase = (fmFreq - effFm) / sigPeak;
    const d2L = (fmFreq - (2 * visualFc - effFm)) / sigPeak;
    const d2U = (fmFreq - (2 * visualFc + effFm)) / sigPeak;
    const baseSpec = Am * Math.abs(cosPhi) * Math.exp(-0.5 * dBase * dBase);
    const doubleSpec =
      0.5 * Am * (Math.exp(-0.5 * d2L * d2L) + Math.exp(-0.5 * d2U * d2U));
    fMixerPreLpfMag[i] = baseSpec + doubleSpec + nSpec * 0.5;
  }

  // Bandwidth
  const bandwidthHz = 2 * effFm;

  // Deterministic Diagnostics (Module 15)
  const diagnostics = analyzeDsbSystem({
    phiDeg,
    deltaF,
    noiseEnabled,
    snrDb,
    snrDbMeasured,
    lpfCutoff,
    effFm,
    visualFc,
    correlation,
    rmse,
    Am,
  });

  return {
    timeSpan,
    dt,
    sampleRate,
    numPoints,
    visualFc,
    effFm,
    bandwidthHz,
    cosPhi,
    tValues,
    mValues,
    cValues,
    sValues,
    nValues,
    rValues,
    loValues,
    vRawValues,
    vScaledValues,
    mRecValues,
    absEnvPos,
    absEnvNeg,
    phaseReversal: {
      zeroCrossings,
      negSamplePct: (negCount / numPoints) * 100,
      rmsMsg,
      isCarrierSuppressed: rmsMsg < 0.025,
    },
    power: {
      resistanceOhm: R_OHM,
      pMsgNum,
      pDsbNum,
      pNoiseNum,
      pRxNum,
      pMsgTheory,
      pDsbTheory,
      pSidebandSingleTheory,
      pCarrierTheory,
      snrLinearMeasured,
      snrDbMeasured,
      efficiencyNote:
        'For a zero-mean message and ideal suppressed-carrier modulator, carrier power is 0 W and 100% of modulated signal power sits in the sidebands.',
    },
    metrics: {
      correlation,
      rmse,
      attenuationFactor: cosPhi,
      attenuationPct: Math.abs(cosPhi) * 100,
      lsbFreq: fc - effFm,
      usbFreq: fc + effFm,
    },
    spectrum: {
      fMin,
      fMax,
      fPassFreqs,
      fPassMag,
      fBaseFreqs,
      fBaseMag,
      fMixerPreLpfFreqs,
      fMixerPreLpfMag,
      fLpfRespMag,
      maxMixerF,
      spanF,
    },
    diagnostics,
  };
}

function analyzeDsbSystem({
  phiDeg,
  deltaF,
  noiseEnabled,
  snrDb,
  snrDbMeasured,
  lpfCutoff,
  effFm,
  visualFc,
  correlation,
  rmse,
  Am,
}) {
  const absPhi = Math.abs(phiDeg);
  const absDf = Math.abs(deltaF);
  const faults = [];

  // Phase status
  let phaseStatus = 'Synchronized (φ ≈ 0°)';
  let phaseSeverity = 'ok';
  if (Math.abs(absPhi - 90) <= 10) {
    phaseStatus = `Quadrature Null Risk (φ = ${phiDeg.toFixed(0)}°, cos φ ≈ 0)`;
    phaseSeverity = 'critical';
    faults.push('Near-90° local oscillator phase error causes quadrature null.');
  } else if (absPhi > 150) {
    phaseStatus = `Phase Inversion (φ = ${phiDeg.toFixed(0)}°, cos φ < 0)`;
    phaseSeverity = 'warn';
    faults.push('Near-180° phase error inverts the recovered message polarity.');
  } else if (absPhi > 12) {
    phaseStatus = `Phase Offset Attenuating Output (φ = ${phiDeg.toFixed(0)}°, gain ${Math.cos((phiDeg * Math.PI) / 180).toFixed(2)})`;
    phaseSeverity = 'warn';
    faults.push(`Phase offset φ = ${phiDeg.toFixed(0)}° scales recovered amplitude by cos(φ).`);
  }

  // Frequency offset status
  let freqStatus = 'Locked (Δf = 0 Hz)';
  let freqSeverity = 'ok';
  if (absDf > 2) {
    freqStatus = `Frequency Drift (Δf = ${deltaF > 0 ? '+' : ''}${deltaF.toFixed(0)} Hz)`;
    freqSeverity = absDf >= 25 ? 'critical' : 'warn';
    faults.push(
      `Local oscillator frequency offset Δf = ${deltaF.toFixed(0)} Hz produces time-varying cos(2π·Δf·t) beating and periodic polarity reversals.`
    );
  }

  // Noise status
  let noiseStatus = 'Clean Channel (AWGN Off)';
  let noiseSeverity = 'ok';
  if (noiseEnabled) {
    if (snrDb <= 8) {
      noiseStatus = `High Channel Noise (SNR = ${snrDbMeasured.toFixed(1)} dB)`;
      noiseSeverity = 'critical';
      faults.push(`Low channel SNR (${snrDbMeasured.toFixed(1)} dB) corrupts waveform fidelity.`);
    } else if (snrDb <= 16) {
      noiseStatus = `Moderate Noise (SNR = ${snrDbMeasured.toFixed(1)} dB)`;
      noiseSeverity = 'warn';
      faults.push(`Moderate channel AWGN (${snrDbMeasured.toFixed(1)} dB) adds baseband variance.`);
    } else {
      noiseStatus = `Low Noise (SNR = ${snrDbMeasured.toFixed(1)} dB)`;
      noiseSeverity = 'ok';
    }
  }

  // LPF status
  let lpfStatus = `Proper Cutoff (${lpfCutoff} Hz)`;
  let lpfSeverity = 'ok';
  if (lpfCutoff < effFm * 0.92) {
    lpfStatus = `Cutoff Too Low (${lpfCutoff} Hz < f_m = ${effFm} Hz)`;
    lpfSeverity = 'critical';
    faults.push(`LPF cutoff (${lpfCutoff} Hz) attenuates the baseband message (${effFm} Hz).`);
  } else if (lpfCutoff > visualFc * 1.45) {
    lpfStatus = `Cutoff Too High (${lpfCutoff} Hz leaks 2f_c component)`;
    lpfSeverity = 'warn';
    faults.push('LPF cutoff is too high, allowing high-frequency 2f_c mixer ripple into output.');
  }

  const normalizedRmse = Am > 1e-4 ? rmse / Am : rmse;
  const isSynchronized =
    faults.length === 0 && correlation >= 0.92 && normalizedRmse < 0.25;

  let recoveryVerdict = 'High-Fidelity Coherent Recovery';
  if (!isSynchronized) {
    if (faults.length > 1) {
      recoveryVerdict =
        'Multiple overlapping impairments detected. Possible cause. Further investigation is required.';
    } else if (faults.length === 1) {
      recoveryVerdict = faults[0];
    } else {
      recoveryVerdict = 'Degraded recovery correlation. Possible cause. Further investigation is required.';
    }
  }

  return {
    overallStatus: isSynchronized ? 'SYNCHRONIZED' : 'RECOVERY DEGRADED',
    isSynchronized,
    phaseStatus,
    phaseSeverity,
    freqStatus,
    freqSeverity,
    noiseStatus,
    noiseSeverity,
    lpfStatus,
    lpfSeverity,
    recoveryVerdict,
    correlation,
    rmse,
    faults,
  };
}
