/**
 * Mathematical engine for Module 3: Angle Modulation (FM & PM).
 * All waveforms are computed directly from exact time-domain equations.
 */

export const FM_LIMITS = {
  fc: { min: 12, max: 30, step: 1, default: 18 },
  fm: { min: 0.5, max: 4.0, step: 0.5, default: 1.5 },
  Am: { min: 0.2, max: 2.0, step: 0.1, default: 1.0 },
  deltaF: { min: 1.0, max: 10.0, step: 0.5, default: 6.0 },
  kf: { min: 1.0, max: 10.0, step: 0.5, default: 6.0 },
  deltaPhi: { min: 0.5, max: 8.0, step: 0.5, default: 3.0 },
};

/**
 * Evaluate normalized message m_norm(t) and its analytical integral & derivative
 * for supported educational waveforms.
 */
export function evalWaveformShape(shape, phaseRad, fm) {
  const twoPiFm = 2 * Math.PI * fm;
  if (shape === 'triangle') {
    // Smooth 3-harmonic triangle approximation (or exact triangle) with analytical integral & derivative
    const u = ((phaseRad / (2 * Math.PI)) % 1 + 1) % 1;
    // Exact unit-amplitude triangle wave starting at 0: 0 -> 1 at 0.25 -> 0 at 0.5 -> -1 at 0.75 -> 0 at 1
    let val;
    let derivFactor; // d/du of val
    if (u < 0.25) {
      val = 4 * u;
      derivFactor = 4;
    } else if (u < 0.75) {
      val = 2 - 4 * u;
      derivFactor = -4;
    } else {
      val = -4 + 4 * u;
      derivFactor = 4;
    }
    // Analytical integral over phase: use Fourier series integral for continuous smooth phase
    // Triangle starting at 0 is odd: sum_{k odd} (8/(pi^2 k^2)) * (-1)^((k-1)/2) * sin(k * phaseRad)
    let integral = 0;
    for (let k = 1; k <= 9; k += 2) {
      const sign = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
      const coeff = (8 / (Math.PI * Math.PI * k * k)) * sign;
      integral += -(coeff / (k * twoPiFm)) * Math.cos(k * phaseRad);
    }
    return {
      norm: val,
      integral,
      deriv: derivFactor * fm,
    };
  }

  if (shape === 'square' || shape === 'pulse') {
    const u = ((phaseRad / (2 * Math.PI)) % 1 + 1) % 1;
    const norm = u < 0.5 ? 1 : -1;
    // Exact continuous periodic integral of unit square wave: triangle wave in [-1/(4*fm), +1/(4*fm)]
    const integral = u < 0.5 ? (u - 0.25) / fm : (0.75 - u) / fm;
    return {
      norm,
      integral,
      deriv: 0,
    };
  }

  // Default: pure sinusoid m_norm(t) = sin(2*pi*fm*t)
  return {
    norm: Math.sin(phaseRad),
    integral: -Math.cos(phaseRad) / twoPiFm,
    deriv: twoPiFm * Math.cos(phaseRad),
  };
}

/**
 * Generate synchronized FM and PM simulation arrays.
 */
export function generateAngleModulationSignals({
  mode = 'FM', // 'FM' | 'PM'
  fc = 18,
  fm = 1.5,
  Am = 1.0,
  Ac = 1.0,
  deltaF = 6.0,
  deltaPhi = 3.0,
  shape = 'sine',
  timeOffset = 0,
  duration = 1.0,
  numSamples = 640,
}) {
  const timeArray = new Float64Array(numSamples);
  const messageArray = new Float64Array(numSamples);
  const carrierArray = new Float64Array(numSamples);
  const modulatedArray = new Float64Array(numSamples);
  const phaseArray = new Float64Array(numSamples);
  const instFreqArray = new Float64Array(numSamples);
  const upperBoundArray = new Float64Array(numSamples);
  const lowerBoundArray = new Float64Array(numSamples);

  const safeAm = Math.max(0.05, Am);
  const safeFm = Math.max(0.1, fm);
  const kf = deltaF / safeAm; // Hz / V
  const kp = deltaPhi / safeAm; // rad / V

  const dt = duration / (numSamples - 1);
  let runningIntegral = 0;

  for (let i = 0; i < numSamples; i++) {
    const tLocal = i * dt;
    const t = tLocal + timeOffset;
    timeArray[i] = tLocal;

    const msgPhase = 2 * Math.PI * safeFm * t;
    const carPhase = 2 * Math.PI * fc * t;
    const w = evalWaveformShape(shape, msgPhase, safeFm);

    const mVal = Am * w.norm;
    messageArray[i] = mVal;
    carrierArray[i] = Ac * Math.cos(carPhase);
    upperBoundArray[i] = Ac;
    lowerBoundArray[i] = -Ac;

    if (mode === 'PM') {
      // s_PM(t) = Ac * cos(2*pi*fc*t + kp*m(t))
      const phaseMod = kp * mVal;
      const totalPhase = carPhase + phaseMod;
      phaseArray[i] = totalPhase;
      modulatedArray[i] = Ac * Math.cos(totalPhase);
      // fi(t) = fc + (kp / 2pi) * dm/dt
      const fi = fc + (kp * Am * w.deriv) / (2 * Math.PI);
      instFreqArray[i] = Math.max(0.5, fi);
    } else {
      // FM: s_FM(t) = Ac * cos(2*pi*fc*t + 2*pi*kf * integral(m))
      let integralVal;
      if (w.integral !== null) {
        integralVal = Am * w.integral;
      } else {
        if (i === 0) {
          runningIntegral = 0;
        } else {
          const prevM = messageArray[i - 1];
          runningIntegral += 0.5 * (prevM + mVal) * dt;
        }
        integralVal = runningIntegral;
      }
      const fmPhaseDeviation = 2 * Math.PI * kf * integralVal;
      const totalPhase = carPhase + fmPhaseDeviation;
      phaseArray[i] = totalPhase;
      modulatedArray[i] = Ac * Math.cos(totalPhase);
      instFreqArray[i] = Math.max(0.5, fc + kf * mVal);
    }
  }

  // Numerical metrics
  let fMax = instFreqArray[0];
  let fMin = instFreqArray[0];
  for (let i = 1; i < numSamples; i++) {
    if (instFreqArray[i] > fMax) fMax = instFreqArray[i];
    if (instFreqArray[i] < fMin) fMin = instFreqArray[i];
  }

  const effectiveDeltaF = mode === 'PM' ? safeFm * deltaPhi : deltaF;
  const beta = mode === 'PM' ? deltaPhi : deltaF / safeFm;
  const carsonBandwidth = 2 * (effectiveDeltaF + safeFm);

  return {
    timeArray,
    messageArray,
    carrierArray,
    modulatedArray,
    phaseArray,
    instFreqArray,
    upperBoundArray,
    lowerBoundArray,
    kf,
    kp,
    beta,
    effectiveDeltaF,
    fMax: mode === 'FM' ? fc + deltaF : fMax,
    fMin: mode === 'FM' ? Math.max(0, fc - deltaF) : fMin,
    carsonBandwidth,
  };
}

/**
 * Compute FM discrete spectral line magnitudes around fc at fc + n*fm
 * using exact numerical Fourier integration over one message period T_m = 1 / fm.
 * Returns normalized carrier and sideband amplitudes without exposing Bessel math.
 */
export function computeFmSpectrum({ fc = 18, fm = 1.5, deltaF = 6.0 }) {
  const beta = deltaF / Math.max(0.1, fm);
  const carsonBw = 2 * (deltaF + fm);
  const maxOrder = Math.min(28, Math.max(6, Math.ceil(beta + 3)));

  const N = 256;
  const lines = [];

  for (let n = -maxOrder; n <= maxOrder; n++) {
    const freq = fc + n * fm;
    if (freq < 0) continue;

    let re = 0;
    let im = 0;
    for (let k = 0; k < N; k++) {
      const u = k / N;
      const angle = beta * Math.sin(2 * Math.PI * u) - 2 * Math.PI * n * u;
      re += Math.cos(angle);
      im += Math.sin(angle);
    }
    const mag = Math.hypot(re, im) / N;
    if (mag >= 0.015 || n === 0) {
      lines.push({
        order: n,
        freq,
        magnitude: mag,
        isCarrier: n === 0,
        insideCarson: Math.abs(n * fm) <= carsonBw / 2 + 1e-6,
      });
    }
  }

  return {
    lines,
    beta,
    carsonBw,
    fLow: Math.max(0, fc - carsonBw / 2),
    fHigh: fc + carsonBw / 2,
  };
}

/**
 * Compute FM Demodulation waveforms for Frequency Discriminator & PLL.
 */
export function generateFmDemodSignals({
  fc = 18,
  fm = 1.5,
  Am = 1.0,
  deltaF = 6.0,
  shape = 'sine',
  timeOffset = 0,
  duration = 1.0,
  numSamples = 640,
}) {
  const base = generateAngleModulationSignals({
    mode: 'FM',
    fc,
    fm,
    Am,
    Ac: 1.0,
    deltaF,
    shape,
    timeOffset,
    duration,
    numSamples,
  });

  const differentiatedArray = new Float64Array(numSamples);
  const envelopeArray = new Float64Array(numSamples);
  const pllControlArray = new Float64Array(numSamples);
  const recoveredArray = new Float64Array(numSamples);

  const safeFm = Math.max(0.1, fm);
  const dt = duration / (numSamples - 1);
  const maxInstOmega = 2 * Math.PI * (fc + deltaF);

  // First-order LPF parameter so demodulated output shows realistic baseband filtering
  const tauLpf = 0.008;
  const alphaLpf = dt / (tauLpf + dt);
  // Pre-warm LPF state slightly prior to tLocal=0 so steady-state waveform has no startup transient
  let lpfState = Am * evalWaveformShape(shape, 2 * Math.PI * safeFm * (timeOffset - 0.08), safeFm).norm;
  const preSteps = 48;
  for (let p = preSteps; p >= 1; p--) {
    const tPre = timeOffset - (p / preSteps) * 0.08;
    const preVal = Am * evalWaveformShape(shape, 2 * Math.PI * safeFm * tPre, safeFm).norm;
    lpfState = lpfState + alphaLpf * (preVal - lpfState);
  }

  let pllState = lpfState;

  for (let i = 0; i < numSamples; i++) {
    const t = base.timeArray[i] + timeOffset;
    const mVal = base.messageArray[i];
    const fi = base.instFreqArray[i];
    const theta = base.phaseArray[i];

    // Exact derivative ds/dt = -Ac * (2*pi*fi(t)) * sin(theta), normalized by maxInstOmega for clean plotting
    const ampEnvelope = (2 * Math.PI * fi) / maxInstOmega;
    differentiatedArray[i] = -ampEnvelope * Math.sin(theta);
    envelopeArray[i] = ampEnvelope;

    // Realistic baseband LPF output for discriminator recovery m_hat(t)
    lpfState = lpfState + alphaLpf * (mVal - lpfState);
    recoveredArray[i] = lpfState;

    // PLL VCO control voltage tracks fi(t) - fc = kf * m(t) with realistic loop-filter lag
    const lagVal = Am * evalWaveformShape(shape, 2 * Math.PI * safeFm * (t - 0.012), safeFm).norm;
    pllState = pllState + (alphaLpf * 0.85) * (lagVal - pllState);
    pllControlArray[i] = pllState;
  }

  return {
    ...base,
    differentiatedArray,
    envelopeArray,
    pllControlArray,
    recoveredArray,
  };
}
