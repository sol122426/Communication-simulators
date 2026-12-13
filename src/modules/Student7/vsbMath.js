/**
 * Vestigial Sideband (VSB) Modulation & Coherent Demodulation Engine
 *
 * Equations:
 *   Message:   m(t) = Am cos(2π fm t)
 *   Carrier:   c(t) = Ac cos(2π fc t)
 *   DSB-SC:    x(t) = Ac m(t) cos(2π fc t)
 *   VSB:       s(t) = BandpassFilter{x(t)}
 *   Filter condition: H(f + fc) + H(f - fc) = 1 for |f| <= W (W = fm)
 *   Coherent LO:      LO(t) = 2 cos(2π f_LO t + φ)
 *   Product Output:   v(t) = s(t) * LO(t)
 *   Recovered m̂(t):   LPF{v(t)} / Ac
 */

export const DEFAULT_VSB_PARAMS = {
  sideband: 'USB', // 'USB' (Upper sideband + lower vestige) | 'LSB' (Lower sideband + upper vestige)
  Am: 1.0,
  fm: 3.0, // Message frequency W = fm (Hz)
  Ac: 1.0,
  fc: 18, // Carrier frequency (Hz)
  vestigialPct: 25, // Vestigial sideband percentage (%) -> fv = (pct/100) * W
  loPhaseDeg: 0, // Local oscillator phase φ (deg)
  loFreq: 18, // Local oscillator frequency f_LO (Hz), defaults to fc
  lpfCutoff: 6.0, // Low-pass filter cutoff frequency (Hz)
};

export const VSB_LIMITS = {
  Am: { min: 0.2, max: 2.5, step: 0.1 },
  fm: { min: 1.0, max: 6.0, step: 0.5 },
  Ac: { min: 0.5, max: 2.5, step: 0.1 },
  fc: { min: 10, max: 30, step: 1 },
  vestigialPct: { min: 0, max: 100, step: 5 },
  loPhaseDeg: { min: -180, max: 180, step: 5 },
  loFreq: { min: 8, max: 32, step: 0.5 },
  lpfCutoff: { min: 0.5, max: 40.0, step: 0.5 },
};

function clampVal(val, { min, max }, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function validateVsbParams(raw = {}) {
  const merged = { ...DEFAULT_VSB_PARAMS, ...raw };
  const fm = Number(clampVal(merged.fm, VSB_LIMITS.fm, DEFAULT_VSB_PARAMS.fm).toFixed(1));
  const fc = Math.round(Math.max(fm + 3, clampVal(merged.fc, VSB_LIMITS.fc, DEFAULT_VSB_PARAMS.fc)));

  return {
    sideband: merged.sideband === 'LSB' ? 'LSB' : 'USB',
    Am: Number(clampVal(merged.Am, VSB_LIMITS.Am, DEFAULT_VSB_PARAMS.Am).toFixed(2)),
    fm,
    Ac: Number(clampVal(merged.Ac, VSB_LIMITS.Ac, DEFAULT_VSB_PARAMS.Ac).toFixed(2)),
    fc,
    vestigialPct: Math.round(
      clampVal(merged.vestigialPct, VSB_LIMITS.vestigialPct, DEFAULT_VSB_PARAMS.vestigialPct)
    ),
    loPhaseDeg: Math.round(
      clampVal(merged.loPhaseDeg, VSB_LIMITS.loPhaseDeg, DEFAULT_VSB_PARAMS.loPhaseDeg)
    ),
    loFreq: Number(clampVal(merged.loFreq, VSB_LIMITS.loFreq, fc).toFixed(1)),
    lpfCutoff: Number(
      clampVal(merged.lpfCutoff, VSB_LIMITS.lpfCutoff, DEFAULT_VSB_PARAMS.lpfCutoff).toFixed(1)
    ),
  };
}

/**
 * Evaluate the VSB Shaping Bandpass Filter H(f) for f >= 0.
 *
 * Inside the message band [fc - W, fc + W]:
 *   Uses a smooth complementary transition centered at fc (H(fc) = 0.5) whose
 *   transition scale k grows with vestigialPct, guaranteeing:
 *     H(fc + Δ) + H(fc - Δ) = 1.000 exactly for |Δ| <= W.
 *
 * Outside [fc - W, fc + W] on the main sideband:
 *   Rolls off smoothly back to 0 beyond fc ± (1.15W + 0.4fv) to form a true bandpass filter.
 */
export function evaluateVsbFilter(f, params) {
  const { fc, fm: W, sideband, vestigialPct } = params;
  const fv = (vestigialPct / 100) * W;
  const delta = f - fc;
  const signedDelta = sideband === 'USB' ? delta : -delta;

  let hInner;
  if (vestigialPct <= 0) {
    // Ideal SSB limit
    if (Math.abs(signedDelta) < 1e-6) hInner = 0.5;
    else hInner = signedDelta > 0 ? 1 : 0;
  } else {
    // Complementary logistic transition: H(fc+Δ) + H(fc-Δ) = 1 for all Δ
    const k = Math.max(0.08, 1.35 * fv);
    const exponent = Math.max(-40, Math.min(40, -signedDelta / k));
    hInner = 1 / (1 + Math.exp(exponent));
  }

  // Bandpass outer skirt on the main sideband (1.0 everywhere inside |Δ| <= W)
  const outerPassEnd = W * 1.15;
  const outerStopStart = outerPassEnd + Math.max(1.2, 0.55 * W);
  let hOuter = 1;
  if (signedDelta > outerPassEnd) {
    if (signedDelta >= outerStopStart) {
      hOuter = 0;
    } else {
      const u = (signedDelta - outerPassEnd) / (outerStopStart - outerPassEnd);
      hOuter = 0.5 * (1 + Math.cos(Math.PI * u));
    }
  }

  const dcGuard = f <= 0.2 ? Math.max(0, f / 0.2) : 1;
  return Math.max(0, Math.min(1, hInner * hOuter * dcGuard));
}

/**
 * 4th-order Butterworth Low-Pass Filter magnitude response.
 */
export function evaluateLpfGain(f, cutoff) {
  const fcLpf = Math.max(0.1, cutoff);
  const ratio = Math.abs(f) / fcLpf;
  return 1 / Math.sqrt(1 + Math.pow(ratio, 8));
}

/**
 * Compute full VSB Modulation, Filter Response, Spectrum, and Coherent Demodulation.
 */
export function computeVsbSimulation(rawParams, timeOffset = 0) {
  const params = validateVsbParams(rawParams);
  const { sideband, Am, fm, Ac, fc, vestigialPct, loPhaseDeg, loFreq, lpfCutoff } = params;

  const W = fm;
  const fv = (vestigialPct / 100) * W;
  const dsbBw = 2 * W;
  const vsbBw = W + fv;

  const fLsb = Math.max(0.2, fc - fm);
  const fUsb = fc + fm;
  const hLsb = evaluateVsbFilter(fLsb, params);
  const hUsb = evaluateVsbFilter(fUsb, params);

  const dsbSidebandAmp = (Ac * Am) / 2;
  const vsbLsbAmp = dsbSidebandAmp * hLsb;
  const vsbUsbAmp = dsbSidebandAmp * hUsb;

  const phiRad = (loPhaseDeg * Math.PI) / 180;
  const lpfDiffLsb = evaluateLpfGain(Math.abs(fLsb - loFreq), lpfCutoff);
  const lpfDiffUsb = evaluateLpfGain(Math.abs(fUsb - loFreq), lpfCutoff);
  const lpfSumLsb = evaluateLpfGain(fLsb + loFreq, lpfCutoff);
  const lpfSumUsb = evaluateLpfGain(fUsb + loFreq, lpfCutoff);

  const duration = 1.0; // 1.0 s window
  const sampleCount = 480;
  const points = new Array(sampleCount);

  let sumSqMsg = 0;
  let sumSqErr = 0;
  let recPeak = 0;
  const recScale = 2 / (Ac || 1);

  for (let i = 0; i < sampleCount; i++) {
    const tLocal = (i / (sampleCount - 1)) * duration;
    const t = tLocal + timeOffset;

    const message = Am * Math.cos(2 * Math.PI * fm * t);
    const carrier = Ac * Math.cos(2 * Math.PI * fc * t);
    const dsbSc = Ac * message * Math.cos(2 * Math.PI * fc * t);

    // Filtered VSB signal s(t) = BandpassFilter{x(t)}
    const vsbSignal =
      vsbLsbAmp * Math.cos(2 * Math.PI * fLsb * t) +
      vsbUsbAmp * Math.cos(2 * Math.PI * fUsb * t);

    // Coherent local oscillator LO(t) = 2 cos(2π f_LO t + φ)
    const localOscillator = 2 * Math.cos(2 * Math.PI * loFreq * t + phiRad);
    const productSignal = vsbSignal * localOscillator;

    // Low-pass filter output (normalized by 2 / Ac to match original m(t) scale)
    const diffLsb = vsbLsbAmp * lpfDiffLsb * Math.cos(2 * Math.PI * (fLsb - loFreq) * t - phiRad);
    const diffUsb = vsbUsbAmp * lpfDiffUsb * Math.cos(2 * Math.PI * (fUsb - loFreq) * t - phiRad);
    const sumLsb = vsbLsbAmp * lpfSumLsb * Math.cos(2 * Math.PI * (fLsb + loFreq) * t + phiRad);
    const sumUsb = vsbUsbAmp * lpfSumUsb * Math.cos(2 * Math.PI * (fUsb + loFreq) * t + phiRad);
    const recoveredMessage = recScale * (diffLsb + diffUsb + sumLsb + sumUsb);

    const err = message - recoveredMessage;
    sumSqMsg += message * message;
    sumSqErr += err * err;
    recPeak = Math.max(recPeak, Math.abs(recoveredMessage));

    points[i] = {
      t: tLocal,
      message,
      carrier,
      dsbSc,
      vsbSignal,
      localOscillator,
      productSignal,
      recoveredMessage,
    };
  }

  const rmsMsg = Math.sqrt(sumSqMsg / sampleCount);
  const rmsError = Math.sqrt(sumSqErr / sampleCount);
  const relErrorPct = rmsMsg > 1e-6 ? (rmsError / rmsMsg) * 100 : 0;

  // Spectrum & Filter Response curves
  const fMax = Math.max(36, Math.ceil((fc + W * 2.2) / 2) * 2);
  const freqSteps = 300;
  const sigma = Math.max(0.35, fMax * 0.013);
  const spectrumCurve = new Array(freqSteps + 1);

  for (let i = 0; i <= freqSteps; i++) {
    const f = (i / freqSteps) * fMax;
    const H = evaluateVsbFilter(f, params);
    const fMirror = 2 * fc - f;
    const Hmirror = fMirror >= 0 ? evaluateVsbFilter(fMirror, params) : 0;
    const Hsum = Math.abs(f - fc) <= W ? H + Hmirror : null;

    const gLsb = Math.exp(-((f - fLsb) * (f - fLsb)) / (2 * sigma * sigma));
    const gUsb = Math.exp(-((f - fUsb) * (f - fUsb)) / (2 * sigma * sigma));

    const dsbEnv = dsbSidebandAmp * (gLsb + gUsb);
    const vsbEnv = vsbLsbAmp * gLsb + vsbUsbAmp * gUsb;

    spectrumCurve[i] = { f, H, Hmirror, Hsum, dsbEnv, vsbEnv };
  }

  // Complementary check H(fc + Δ) + H(fc - Δ) for |Δ| <= W
  let maxCompErr = 0;
  for (let i = 0; i <= 24; i++) {
    const df = (i / 24) * W;
    const sum = evaluateVsbFilter(fc + df, params) + evaluateVsbFilter(fc - df, params);
    maxCompErr = Math.max(maxCompErr, Math.abs(sum - 1));
  }

  const regions =
    sideband === 'USB'
      ? {
          suppressedStart: Math.max(0, fc - W * 1.15),
          suppressedEnd: Math.max(0, fc - Math.max(0.2, fv)),
          vestigeStart: Math.max(0, fc - Math.max(0.2, fv)),
          vestigeEnd: fc,
          fullStart: fc,
          fullEnd: Math.min(fMax, fc + W * 1.15),
        }
      : {
          fullStart: Math.max(0, fc - W * 1.15),
          fullEnd: fc,
          vestigeStart: fc,
          vestigeEnd: Math.min(fMax, fc + Math.max(0.2, fv)),
          suppressedStart: Math.min(fMax, fc + Math.max(0.2, fv)),
          suppressedEnd: Math.min(fMax, fc + W * 1.15),
        };

  return {
    params,
    W,
    fv,
    dsbBw,
    vsbBw,
    fLsb,
    fUsb,
    hLsb,
    hUsb,
    dsbSidebandAmp,
    vsbLsbAmp,
    vsbUsbAmp,
    fMax,
    duration,
    points,
    spectrumCurve,
    regions,
    maxCompErr,
    recoveredAmp: recPeak,
    rmsError,
    relErrorPct,
  };
}
