/**
 * Domain-specific Circuit Analysis Engine connecting each of the 10 Signals & Systems topics
 * (1.1 through 2.3) to real electrical circuits with adjustable component & signal parameters.
 */

import { formatSI } from './circuitTypes.js';

export const TOPIC_CIRCUIT_CONFIGS = {
  '1.1': {
    topicId: '1.1',
    title: 'Harmonic Filtering of Periodic Signals in an RC Circuit',
    subtitle: 'Observe how each Fourier harmonic component n·f₀ of a non-sinusoidal voltage source experiences frequency-dependent attenuation and phase shift across an RC low-pass circuit.',
    starterId: 'rc_transient',
    circuitTag: 'RC Low-Pass Harmonic Filter',
    defaultParams: {
      waveform: 'square',
      amplitude: 5,
      f0: 500,
      resistance: 1000,
      capacitance: 0.47e-6,
      harmonics: 9,
    },
    controls: [
      {
        key: 'waveform',
        label: 'Source Waveform Vin(t)',
        type: 'select',
        options: [
          { value: 'square', label: 'Square Wave (Odd harmonics)' },
          { value: 'triangle', label: 'Triangle Wave (1/n² roll-off)' },
          { value: 'sawtooth', label: 'Sawtooth Ramp (All harmonics)' },
        ],
      },
      { key: 'amplitude', label: 'Source Amplitude (Vp)', type: 'range', min: 1, max: 15, step: 0.5, unit: 'V' },
      { key: 'f0', label: 'Fundamental Freq (f₀)', type: 'range', min: 100, max: 5000, step: 50, unit: 'Hz' },
      { key: 'resistance', label: 'Resistor (R)', type: 'range', min: 100, max: 10000, step: 100, unit: 'Ω' },
      { key: 'capacitance', label: 'Capacitor (C)', type: 'range', min: 1e-8, max: 2e-6, step: 1e-8, unit: 'F', formatSi: true },
      { key: 'harmonics', label: 'Harmonics Included (N)', type: 'range', min: 1, max: 15, step: 2, unit: '' },
    ],
  },

  '1.2': {
    topicId: '1.2',
    title: "Euler's Formula & Complex Phasors in Series RLC Circuits",
    subtitle: 'Map time-domain sinusoids into rotating complex exponentials V·e^(j(ωt+ϕ)) to solve KVL impedance and reactive phase angles directly.',
    starterId: 'rlc_ac_resonant',
    circuitTag: 'Series RLC AC Phasor Loop',
    defaultParams: {
      amplitude: 12,
      frequency: 1592,
      phaseDeg: 0,
      resistance: 100,
      inductance: 10e-3,
      capacitance: 1e-6,
    },
    controls: [
      { key: 'amplitude', label: 'AC Peak Voltage (Vm)', type: 'range', min: 1, max: 24, step: 0.5, unit: 'V' },
      { key: 'frequency', label: 'Source Frequency (f)', type: 'range', min: 100, max: 5000, step: 25, unit: 'Hz' },
      { key: 'phaseDeg', label: 'Source Phase (ϕ)', type: 'range', min: -90, max: 90, step: 5, unit: '°' },
      { key: 'resistance', label: 'Resistor (R)', type: 'range', min: 10, max: 1000, step: 10, unit: 'Ω' },
      { key: 'inductance', label: 'Inductor (L)', type: 'range', min: 1e-3, max: 50e-3, step: 1e-3, unit: 'H', formatSi: true },
      { key: 'capacitance', label: 'Capacitor (C)', type: 'range', min: 0.1e-6, max: 5e-6, step: 0.1e-6, unit: 'F', formatSi: true },
    ],
  },

  '1.3': {
    topicId: '1.3',
    title: 'LTI Circuit Impulse Response & System Properties',
    subtitle: 'Analyze an RC or Inverting Op-Amp circuit as a Linear Time-Invariant (LTI) system characterized by its impulse response h(t), causality, and BIBO stability.',
    starterId: 'opamp_inverting',
    circuitTag: 'RC Low-Pass vs Op-Amp Gain LTI Stage',
    defaultParams: {
      topology: 'rc_lpf',
      vin: 5,
      resistance: 2000,
      capacitance: 1e-6,
      rf: 5000,
      rin: 1000,
    },
    controls: [
      {
        key: 'topology',
        label: 'LTI Circuit Architecture',
        type: 'select',
        options: [
          { value: 'rc_lpf', label: 'First-Order RC Integrator / LPF' },
          { value: 'opamp_inv', label: 'Inverting Op-Amp Scaling Stage' },
        ],
      },
      { key: 'vin', label: 'Step / Input Voltage (Vin)', type: 'range', min: 1, max: 12, step: 0.5, unit: 'V' },
      { key: 'resistance', label: 'RC Resistance (R)', type: 'range', min: 200, max: 10000, step: 100, unit: 'Ω' },
      { key: 'capacitance', label: 'RC Capacitance (C)', type: 'range', min: 0.1e-6, max: 10e-6, step: 0.1e-6, unit: 'F', formatSi: true },
      { key: 'rf', label: 'Op-Amp Feedback (Rf)', type: 'range', min: 500, max: 20000, step: 500, unit: 'Ω' },
      { key: 'rin', label: 'Op-Amp Input (Rin)', type: 'range', min: 500, max: 10000, step: 250, unit: 'Ω' },
    ],
  },

  '1.4': {
    topicId: '1.4',
    title: 'Circuit Step & Pulse Response via Continuous Convolution',
    subtitle: 'Compute exact capacitor voltage Vc(t) = ∫ Vin(τ)·h(t − τ) dτ by convolving an arbitrary voltage pulse with the RC circuit impulse response h(t) = (1/τ)·e^(−t/τ)u(t).',
    starterId: 'rc_transient',
    circuitTag: 'RC Pulse Convolution Circuit',
    defaultParams: {
      vin: 10,
      pulseWidthMs: 15,
      resistance: 1000,
      capacitance: 10e-6,
    },
    controls: [
      { key: 'vin', label: 'Pulse Voltage (Vp)', type: 'range', min: 1, max: 20, step: 0.5, unit: 'V' },
      { key: 'pulseWidthMs', label: 'Pulse Duration (Tp)', type: 'range', min: 2, max: 50, step: 1, unit: 'ms' },
      { key: 'resistance', label: 'Series Resistor (R)', type: 'range', min: 200, max: 5000, step: 100, unit: 'Ω' },
      { key: 'capacitance', label: 'Capacitor (C)', type: 'range', min: 1e-6, max: 30e-6, step: 1e-6, unit: 'F', formatSi: true },
    ],
  },

  '1.5': {
    topicId: '1.5',
    title: 'Stationarity & Johnson Thermal Noise in Resistive Dividers',
    subtitle: 'Compare a steady-temperature resistor (WSS Johnson-Nyquist thermal noise) against a self-heating / drifting bias circuit (Non-Stationary variance and mean).',
    starterId: 'dc_series_parallel',
    circuitTag: 'Resistor Thermal Noise & Drift Divider',
    defaultParams: {
      mode: 'wss',
      vBias: 5,
      r1: 10000,
      r2: 10000,
      tempK: 300,
      bandwidthKHz: 20,
    },
    controls: [
      {
        key: 'mode',
        label: 'Thermal / Bias Regime',
        type: 'select',
        options: [
          { value: 'wss', label: 'Constant Temp (WSS / SSS Noise)' },
          { value: 'nonstat', label: 'Thermal Self-Heating Drift (Non-Stationary)' },
        ],
      },
      { key: 'vBias', label: 'DC Supply Bias (Vs)', type: 'range', min: 0, max: 15, step: 0.5, unit: 'V' },
      { key: 'r1', label: 'Upper Resistor (R1)', type: 'range', min: 1000, max: 100000, step: 1000, unit: 'Ω' },
      { key: 'r2', label: 'Load Resistor (R2)', type: 'range', min: 1000, max: 100000, step: 1000, unit: 'Ω' },
      { key: 'tempK', label: 'Temperature (T)', type: 'range', min: 100, max: 600, step: 10, unit: 'K' },
      { key: 'bandwidthKHz', label: 'Noise Bandwidth (B)', type: 'range', min: 1, max: 100, step: 1, unit: 'kHz' },
    ],
  },

  '1.6': {
    topicId: '1.6',
    title: 'Noise PSD Shaping & Autocorrelation in an RC Circuit',
    subtitle: 'Pass white noise through an RC circuit: Sout(f) = |H(j2πf)|²·Sin(f) shapes the spectrum and sets total output RMS noise √(kT/C) and correlation time τ = RC.',
    starterId: 'rc_transient',
    circuitTag: 'RC Noise-Shaping Filter',
    defaultParams: {
      resistance: 2200,
      capacitance: 100e-9,
      noiseNvRtHz: 25,
    },
    controls: [
      { key: 'resistance', label: 'Filter Resistor (R)', type: 'range', min: 200, max: 20000, step: 200, unit: 'Ω' },
      { key: 'capacitance', label: 'Filter Capacitor (C)', type: 'range', min: 1e-9, max: 500e-9, step: 5e-9, unit: 'F', formatSi: true },
      { key: 'noiseNvRtHz', label: 'Input White Noise √N₀', type: 'range', min: 5, max: 100, step: 5, unit: 'nV/√Hz' },
    ],
  },

  '1.7': {
    topicId: '1.7',
    title: 'Divider Attenuation, Gaussian Noise & Comparator BER',
    subtitle: 'Model bipolar digital pulses (±Vs) attenuated by a resistor divider (R1, R2) in additive Gaussian noise before an Op-Amp threshold comparator.',
    starterId: 'dc_series_parallel',
    circuitTag: 'Resistive Channel + AWGN Comparator',
    defaultParams: {
      vSignal: 5,
      r1: 1000,
      r2: 1000,
      noiseSigma: 0.6,
    },
    controls: [
      { key: 'vSignal', label: 'TX Pulse Level (±Vs)', type: 'range', min: 1, max: 12, step: 0.5, unit: 'V' },
      { key: 'r1', label: 'Series Line Resistor (R1)', type: 'range', min: 100, max: 5000, step: 100, unit: 'Ω' },
      { key: 'r2', label: 'Shunt Load Resistor (R2)', type: 'range', min: 200, max: 5000, step: 100, unit: 'Ω' },
      { key: 'noiseSigma', label: 'Channel Noise (σw)', type: 'range', min: 0.1, max: 2.5, step: 0.05, unit: 'V' },
    ],
  },

  '2.1': {
    topicId: '2.1',
    title: 'Diode–RC Peak Envelope Detector for Conventional AM',
    subtitle: 'Connect AM modulation index μ and carrier/message frequencies directly to a real Diode (Vf) + Parallel R·C peak detector to inspect carrier ripple vs diagonal clipping.',
    starterId: 'diode_dc_limiter',
    circuitTag: 'Diode–RC Envelope Detector',
    defaultParams: {
      ac: 5,
      mu: 0.6,
      fm: 200,
      fc: 4000,
      rLoad: 4700,
      cHold: 0.47e-6,
      vf: 0.7,
    },
    controls: [
      { key: 'ac', label: 'Carrier Peak (Ac)', type: 'range', min: 2, max: 12, step: 0.5, unit: 'V' },
      { key: 'mu', label: 'Modulation Index (μ)', type: 'range', min: 0.1, max: 1.4, step: 0.05, unit: '' },
      { key: 'fm', label: 'Message Freq (fm)', type: 'range', min: 50, max: 600, step: 25, unit: 'Hz' },
      { key: 'fc', label: 'Carrier Freq (fc)', type: 'range', min: 1500, max: 10000, step: 250, unit: 'Hz' },
      { key: 'rLoad', label: 'Load Resistor (RL)', type: 'range', min: 500, max: 20000, step: 250, unit: 'Ω' },
      { key: 'cHold', label: 'Hold Capacitor (C)', type: 'range', min: 0.05e-6, max: 5e-6, step: 0.05e-6, unit: 'F', formatSi: true },
      { key: 'vf', label: 'Diode Forward Drop (Vf)', type: 'range', min: 0.2, max: 1.0, step: 0.1, unit: 'V' },
    ],
  },

  '2.2': {
    topicId: '2.2',
    title: 'DSB-SC Switching Demodulator & LC Low-Pass Filter Circuit',
    subtitle: 'Recover DSB-SC signals using a phase-synced local mixer cos(2πfc·t + ϕ) feeding a 2nd-order RLC low-pass recovery filter that rejects 2fc harmonics.',
    starterId: 'rlc_ac_resonant',
    circuitTag: 'Mixer + RLC Recovery LPF',
    defaultParams: {
      amplitude: 5,
      phaseDeg: 0,
      fm: 500,
      fc: 5000,
      resistance: 500,
      inductance: 20e-3,
      capacitance: 0.1e-6,
    },
    controls: [
      { key: 'amplitude', label: 'Received Carrier Peak', type: 'range', min: 1, max: 10, step: 0.5, unit: 'V' },
      { key: 'phaseDeg', label: 'Local Osc Phase Offset (ϕ)', type: 'range', min: 0, max: 180, step: 5, unit: '°' },
      { key: 'fm', label: 'Message Freq (fm)', type: 'range', min: 100, max: 1500, step: 50, unit: 'Hz' },
      { key: 'fc', label: 'Carrier Freq (fc)', type: 'range', min: 2000, max: 12000, step: 500, unit: 'Hz' },
      { key: 'resistance', label: 'LPF Load Resistor (R)', type: 'range', min: 100, max: 2000, step: 50, unit: 'Ω' },
      { key: 'inductance', label: 'Filter Inductor (L)', type: 'range', min: 2e-3, max: 50e-3, step: 2e-3, unit: 'H', formatSi: true },
      { key: 'capacitance', label: 'Filter Capacitor (C)', type: 'range', min: 0.02e-6, max: 1e-6, step: 0.02e-6, unit: 'F', formatSi: true },
    ],
  },

  '2.3': {
    topicId: '2.3',
    title: 'RLC Bandpass Sideband Selection Filter for SSB',
    subtitle: 'Tune a series RLC bandpass filter (f₀ = 1/(2π√LC)) to isolate either the Upper Sideband (fc + fm) or Lower Sideband (fc − fm) and compute mirror rejection.',
    starterId: 'rlc_ac_resonant',
    circuitTag: 'Series RLC Bandpass Sideband Filter',
    defaultParams: {
      sideband: 'USB',
      fc: 10000,
      fm: 1500,
      resistance: 40,
      inductance: 10e-3,
      capacitance: 19.1e-9,
    },
    controls: [
      {
        key: 'sideband',
        label: 'Target Sideband',
        type: 'select',
        options: [
          { value: 'USB', label: 'Upper Sideband (fc + fm)' },
          { value: 'LSB', label: 'Lower Sideband (fc − fm)' },
        ],
      },
      { key: 'fc', label: 'Carrier Freq (fc)', type: 'range', min: 5000, max: 25000, step: 500, unit: 'Hz' },
      { key: 'fm', label: 'Message Tone (fm)', type: 'range', min: 500, max: 4000, step: 100, unit: 'Hz' },
      { key: 'resistance', label: 'Series Resistance (R)', type: 'range', min: 5, max: 300, step: 5, unit: 'Ω' },
      { key: 'inductance', label: 'Tank Inductor (L)', type: 'range', min: 1e-3, max: 30e-3, step: 1e-3, unit: 'H', formatSi: true },
      { key: 'capacitance', label: 'Tank Capacitor (C)', type: 'range', min: 2e-9, max: 100e-9, step: 1e-9, unit: 'F', formatSi: true },
    ],
  },
};

function erfApprox(x) {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  return sign * (1 - poly * Math.exp(-ax * ax));
}

export function computeTopicCircuit(topicId, rawParams) {
  const cfg = TOPIC_CIRCUIT_CONFIGS[topicId];
  const p = { ...(cfg?.defaultParams || {}), ...(rawParams || {}) };

  switch (topicId) {
    case '1.1': {
      const R = p.resistance;
      const C = p.capacitance;
      const fc = 1 / (2 * Math.PI * R * C);
      const tau = R * C;
      const N = Math.round(p.harmonics);
      const f0 = p.f0;
      const Vp = p.amplitude;

      const harmonics = [];
      for (let n = 1; n <= N; n++) {
        let an = 0;
        let bn = 0;
        if (p.waveform === 'square') {
          if (n % 2 === 1) bn = (4 * Vp) / (Math.PI * n);
        } else if (p.waveform === 'triangle') {
          if (n % 2 === 1) {
            const k = (n - 1) / 2;
            bn = ((k % 2 === 0 ? 1 : -1) * 8 * Vp) / (Math.PI * Math.PI * n * n);
          }
        } else {
          bn = (-2 * Vp) / (Math.PI * n);
        }
        const cin = Math.hypot(an, bn);
        if (cin < 1e-6) continue;
        const freq = n * f0;
        const ratio = freq / fc;
        const magH = 1 / Math.sqrt(1 + ratio * ratio);
        const phaseRad = -Math.atan(ratio);
        const cout = cin * magH;
        harmonics.push({
          n,
          freq,
          cin,
          magH,
          phaseDeg: (phaseRad * 180) / Math.PI,
          cout,
          bn,
          phaseRad,
        });
      }

      const T0 = 1 / f0;
      const pts = [];
      for (let i = 0; i <= 160; i++) {
        const t = (i / 160) * 2 * T0;
        let vin = 0;
        let vout = 0;
        harmonics.forEach((h) => {
          const w = 2 * Math.PI * h.freq;
          vin += h.bn * Math.sin(w * t);
          vout += h.bn * h.magH * Math.sin(w * t + h.phaseRad);
        });
        pts.push({ x: t * 1000, y1: vin, y2: vout });
      }

      const fundH = harmonics[0]?.magH ?? 1;
      const thirdH = harmonics.find((h) => h.n >= 3)?.magH ?? fundH;
      const capIrms =
        Math.sqrt(
          harmonics.reduce((acc, h) => {
            const w = 2 * Math.PI * h.freq;
            const zmag = Math.hypot(R, 1 / (w * C));
            return acc + 0.5 * (h.cin / zmag) ** 2;
          }, 0)
        ) || 0;

      return {
        metrics: [
          { label: 'Filter Cutoff fc', value: formatSI(fc, 'Hz') },
          { label: 'Time Constant τ = RC', value: formatSI(tau, 's') },
          { label: 'Fundamental |H(f₀)|', value: `${(fundH * 100).toFixed(1)}%` },
          { label: 'RMS Current I_rms', value: formatSI(capIrms, 'A') },
        ],
        equations: [
          {
            label: 'Circuit Transfer Function per Harmonic n·f₀',
            tex: `H(j 2\\pi n f_0) = \\frac{1}{1 + j(n f_0 / f_c)}, \\qquad f_c = \\frac{1}{2\\pi R C} = ${formatSI(fc, 'Hz').replace(' ', '\\,')}`,
          },
          {
            label: 'Filtered Output Fourier Series Vout(t)',
            tex: `v_{\\text{out}}(t) = \\sum_{n=1}^{${N}} |H(j2\\pi n f_0)|\\, c_n \\sin\\!\\big(2\\pi n f_0 t + \\angle H(j2\\pi n f_0)\\big)`,
          },
        ],
        steps: [
          `1. Compute RC cutoff frequency: fc = 1 / (2π · ${formatSI(R, 'Ω')} · ${formatSI(C, 'F')}) = ${formatSI(fc, 'Hz')}.`,
          `2. Decompose ${p.waveform} source Vin(t) into ${harmonics.length} active harmonics at n·${f0} Hz.`,
          `3. Attenuate each harmonic amplitude by |H(nf₀)| = 1 / √(1 + (nf₀/fc)²); fundamental passes at ${(fundH * 100).toFixed(1)}% while higher overtones roll off (n≥3 at ${(thirdH * 100).toFixed(1)}%).`,
          `4. Sum the phase-shifted output harmonics to obtain smoothed capacitor voltage Vout(t).`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'Source Vin(t) vs Filtered Capacitor Voltage Vout(t)',
          xLabel: 'Time (ms)',
          yLabel: 'Voltage (V)',
          label1: 'Vin(t) Source',
          label2: 'Vout(t) Across C',
          points: pts,
        },
        harmonicsTable: harmonics.slice(0, 6),
      };
    }

    case '1.2': {
      const R = p.resistance;
      const L = p.inductance;
      const C = p.capacitance;
      const f = p.frequency;
      const omega = 2 * Math.PI * f;
      const Xl = omega * L;
      const Xc = -1 / (omega * C);
      const Xnet = Xl + Xc;
      const Zmag = Math.hypot(R, Xnet);
      const thetaRad = Math.atan2(Xnet, R);
      const thetaDeg = (thetaRad * 180) / Math.PI;
      const Vm = p.amplitude;
      const Im = Vm / Zmag;
      const phiRad = (p.phaseDeg * Math.PI) / 180;
      const iPhaseRad = phiRad - thetaRad;
      const iPhaseDeg = p.phaseDeg - thetaDeg;
      const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
      const pf = Math.cos(thetaRad);

      // Complex voltage drops phasors
      const VR = Im * R;
      const VL = Im * Xl;
      const VC = Im * Math.abs(Xc);
      const pts = [];
      const T = 1 / f;
      for (let i = 0; i <= 140; i++) {
        const t = (i / 140) * 2 * T;
        pts.push({
          x: t * 1000,
          y1: Vm * Math.cos(omega * t + phiRad),
          y2: Im * Math.cos(omega * t + iPhaseRad),
        });
      }

      return {
        metrics: [
          { label: 'Total Impedance |Z|', value: `${formatSI(Zmag, 'Ω')} ∠ ${thetaDeg.toFixed(1)}°` },
          { label: 'Peak Current Im', value: `${formatSI(Im, 'A')} ∠ ${iPhaseDeg.toFixed(1)}°` },
          { label: 'Power Factor cos θ', value: `${pf.toFixed(3)} (${Xnet > 0.1 ? 'Lagging' : Xnet < -0.1 ? 'Leading' : 'Resonant'})` },
          { label: 'Resonant Freq f₀', value: formatSI(f0, 'Hz') },
        ],
        equations: [
          {
            label: "Euler Phasor Ohm's Law",
            tex: `\\tilde{Z} = R + j(\\omega L - \\tfrac{1}{\\omega C}) = ${R.toFixed(0)} ${Xnet >= 0 ? '+' : '-'} j${Math.abs(Xnet).toFixed(1)}\\,\\Omega = ${Zmag.toFixed(1)}\\angle ${thetaDeg.toFixed(1)}^\\circ\\,\\Omega`,
          },
          {
            label: 'KVL Complex Phasor Triangle',
            tex: `\\tilde{V}_S = \\tilde{V}_R + \\tilde{V}_L + \\tilde{V}_C \\implies |\\tilde{V}_R|=${VR.toFixed(2)}\\,\\text{V},\\;|\\tilde{V}_L|=${VL.toFixed(2)}\\,\\text{V},\\;|\\tilde{V}_C|=${VC.toFixed(2)}\\,\\text{V}`,
          },
        ],
        steps: [
          `1. Convert source into Euler phasor Vs̃ = ${Vm}·e^(j·${p.phaseDeg}°) V at ω = 2π·${f} = ${omega.toFixed(0)} rad/s.`,
          `2. Compute reactances: XL = ωL = +j${Xl.toFixed(1)} Ω, XC = −1/(ωC) = −j${Math.abs(Xc).toFixed(1)} Ω.`,
          `3. Solve phasor current Ĩ = Vs̃ / Z̃ = ${formatSI(Im, 'A')} ∠ ${iPhaseDeg.toFixed(1)}°.`,
          `4. Verify KVL in the complex plane: VR (${VR.toFixed(2)}V) + j(VL − VC) (${(VL - VC).toFixed(2)}V) equals |Vs| = ${Vm} V.`,
        ],
        plot: {
          kind: 'phasor_and_wave',
          title: 'Euler Complex Plane (VR, VL, VC, Vs) & Time-Domain Waveforms',
          xLabel: 'Time (ms)',
          points: pts,
          phasors: [
            { label: 'VR', re: VR * Math.cos(iPhaseRad), im: VR * Math.sin(iPhaseRad), color: '#047857' },
            { label: 'VL', re: VL * Math.cos(iPhaseRad + Math.PI / 2), im: VL * Math.sin(iPhaseRad + Math.PI / 2), color: '#0369A1' },
            { label: 'VC', re: VC * Math.cos(iPhaseRad - Math.PI / 2), im: VC * Math.sin(iPhaseRad - Math.PI / 2), color: '#C2410C' },
            { label: 'Vs', re: Vm * Math.cos(phiRad), im: Vm * Math.sin(phiRad), color: '#9A4324' },
          ],
        },
      };
    }

    case '1.3': {
      const isRc = p.topology === 'rc_lpf';
      const tau = p.resistance * p.capacitance;
      const gain = isRc ? 1 : -p.rf / p.rin;
      const vOutFinal = p.vin * gain;
      const tEnd = isRc ? 5 * tau : 0.01;
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * tEnd;
        const y = isRc ? p.vin * (1 - Math.exp(-t / tau)) : vOutFinal;
        pts.push({ x: t * 1000, y1: p.vin, y2: y });
      }
      return {
        metrics: [
          { label: 'DC Voltage Gain', value: `${gain.toFixed(2)} V/V` },
          { label: isRc ? 'Time Constant τ' : 'Virtual Short ΔV', value: isRc ? formatSI(tau, 's') : '≈ 0 V' },
          { label: 'Steady-State Vout', value: `${vOutFinal.toFixed(2)} V` },
          { label: 'LTI Stability', value: 'Causal & BIBO Stable' },
        ],
        equations: [
          {
            label: isRc ? 'RC Impulse Response h(t)' : 'Inverting Op-Amp Impulse Response h(t)',
            tex: isRc
              ? `h(t) = \\frac{1}{RC} e^{-t/(RC)} u(t) = ${(1 / tau).toFixed(1)}\\,e^{-${(1 / tau).toFixed(1)}t} u(t)`
              : `h(t) = -\\frac{R_f}{R_{\\text{in}}}\\,\\delta(t) = ${gain.toFixed(2)}\\,\\delta(t)`,
          },
        ],
        steps: [
          isRc
            ? `1. KCL at capacitor node gives R·C·dVc/dt + Vc = Vin(t) with τ = ${formatSI(tau, 's')}.`
            : `1. Virtual short at Op-Amp inverting node forces V− = 0 V, so Iin = Vin / ${formatSI(p.rin, 'Ω')}.`,
          `2. Causality holds because h(t) = 0 for all t < 0 (physical circuit cannot respond before excitation).`,
          `3. BIBO Stability holds because ∫|h(t)|dt = ${Math.abs(gain).toFixed(2)} < ∞.`,
          `4. Scaling Vin from ${p.vin} V demonstrates linearity y(t) = ${vOutFinal.toFixed(2)} V.`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'LTI Circuit Step Input Vin(t) vs Output Response Vout(t)',
          xLabel: 'Time (ms)',
          yLabel: 'Voltage (V)',
          label1: 'Input Vin(t)',
          label2: 'Output Vout(t)',
          points: pts,
        },
      };
    }

    case '1.4': {
      const R = p.resistance;
      const C = p.capacitance;
      const tau = R * C;
      const Tp = p.pulseWidthMs * 1e-3;
      const Vp = p.vin;
      const tEnd = Tp + 5 * tau;
      const vPeak = Vp * (1 - Math.exp(-Tp / tau));
      const pts = [];
      for (let i = 0; i <= 150; i++) {
        const t = (i / 150) * tEnd;
        const vin = t <= Tp ? Vp : 0;
        const vc = t <= Tp ? Vp * (1 - Math.exp(-t / tau)) : vPeak * Math.exp(-(t - Tp) / tau);
        pts.push({ x: t * 1000, y1: vin, y2: vc });
      }
      return {
        metrics: [
          { label: 'Time Constant τ = RC', value: formatSI(tau, 's') },
          { label: 'Pulse Duration Tp', value: `${p.pulseWidthMs} ms (${(Tp / tau).toFixed(2)}τ)` },
          { label: 'Peak Capacitor Vc(Tp)', value: `${vPeak.toFixed(2)} V` },
          { label: 'Stored Peak Energy', value: formatSI(0.5 * C * vPeak * vPeak, 'J') },
        ],
        equations: [
          {
            label: 'Convolution Integral Evaluation',
            tex: `v_C(t) = \\int_{0}^{\\min(t, T_p)} V_p \\cdot \\frac{1}{\\tau}e^{-(t-\\xi)/\\tau}\\,d\\xi = \\begin{cases} ${Vp}(1 - e^{-t/\\tau}), & 0 \\le t \\le T_p \\\\ ${vPeak.toFixed(2)}\\,e^{-(t-T_p)/\\tau}, & t > T_p \\end{cases}`,
          },
        ],
        steps: [
          `1. Circuit impulse response is h(t) = (1/${formatSI(tau, 's')})·e^(−t/τ)u(t).`,
          `2. For 0 ≤ t ≤ ${p.pulseWidthMs} ms, overlap integral builds exponentially toward ${Vp} V, reaching Vc(Tp) = ${vPeak.toFixed(2)} V.`,
          `3. After pulse ends (t > Tp), input drops to 0 V and capacitor discharges naturally through R at rate τ = ${formatSI(tau, 's')}.`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'Pulse Input Vin(t) vs Convolved Capacitor Voltage Vc(t)',
          xLabel: 'Time (ms)',
          yLabel: 'Voltage (V)',
          label1: 'Pulse Input Vin(t)',
          label2: 'Vc(t) = (Vin * h)(t)',
          points: pts,
        },
      };
    }

    case '1.5': {
      const kB = 1.380649e-23;
      const Req = (p.r1 * p.r2) / (p.r1 + p.r2);
      const B = p.bandwidthKHz * 1e3;
      const vRmsBase = Math.sqrt(4 * kB * p.tempK * Req * B);
      const vMeanBase = p.vBias * (p.r2 / (p.r1 + p.r2));
      const isWss = p.mode === 'wss';

      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const pseudoNoise =
          Math.sin(i * 1.7) * 0.45 + Math.cos(i * 4.3) * 0.32 + Math.sin(i * 9.1) * 0.23;
        const sigmaScale = isWss ? 1 : 1 + 1.8 * u;
        const noiseUv = pseudoNoise * vRmsBase * sigmaScale * 1e6;
        const sigmaEnvelopeUv = vRmsBase * sigmaScale * 1e6;
        pts.push({ x: u * 10, y1: noiseUv, y2: sigmaEnvelopeUv });
      }

      return {
        metrics: [
          { label: 'Parallel Req = R1 || R2', value: formatSI(Req, 'Ω') },
          { label: 'DC Mean Node Voltage', value: `${vMeanBase.toFixed(3)} V` },
          { label: 'RMS Thermal Noise √(4kTRB)', value: formatSI(vRmsBase, 'V') },
          { label: 'Process Classification', value: isWss ? 'WSS / SSS' : 'Non-Stationary' },
        ],
        equations: [
          {
            label: 'Johnson–Nyquist Thermal Noise Variance',
            tex: `\\sigma_v^2 = 4 k_B T R_{\\text{eq}} B = 4(1.38\\times 10^{-23})(${p.tempK})(${formatSI(Req, 'Ω').replace(' ', '\\,')})(${p.bandwidthKHz}\\text{ kHz}) = (${formatSI(vRmsBase, 'V').replace(' ', '\\,')})^2`,
          },
        ],
        steps: [
          `1. Thevenin divider output DC mean is μV = Vs·R2/(R1+R2) = ${vMeanBase.toFixed(3)} V with Req = ${formatSI(Req, 'Ω')}.`,
          `2. At constant T = ${p.tempK} K, thermal noise RMS = ${formatSI(vRmsBase, 'V')} stays invariant across all time shifts (WSS & Gaussian SSS).`,
          isWss
            ? '3. Both mean μ(t) and standard deviation σ(t) remain constant over time.'
            : '3. Self-heating raises temperature T(t) and drifts bias, making μ(t) and σ(t) time-varying (Non-Stationary).',
        ],
        plot: {
          kind: 'dual_wave',
          title: 'Resistor Divider Thermal Noise vₙ(t) & +1σ(t) Envelope',
          xLabel: 'Time (ms)',
          yLabel: 'Noise (µV)',
          label1: 'Thermal Noise vₙ(t) (µV)',
          label2: '+1σ(t) Std Dev Envelope (µV)',
          points: pts,
        },
      };
    }

    case '1.6': {
      const R = p.resistance;
      const C = p.capacitance;
      const fc = 1 / (2 * Math.PI * R * C);
      const enbw = (Math.PI / 2) * fc;
      const s0 = (p.noiseNvRtHz * 1e-9) ** 2; // V^2 / Hz
      const vRmsOut = Math.sqrt(s0 * enbw);

      const fMax = fc * 8;
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const f = (i / 120) * fMax;
        const hSq = 1 / (1 + (f / fc) ** 2);
        pts.push({
          x: f / 1000,
          y1: 1,
          y2: hSq,
        });
      }

      return {
        metrics: [
          { label: '3 dB Cutoff fc', value: formatSI(fc, 'Hz') },
          { label: 'Noise Bandwidth (ENBW)', value: formatSI(enbw, 'Hz') },
          { label: 'Correlation Decay τ = RC', value: formatSI(R * C, 's') },
          { label: 'Filtered Output Vrms', value: formatSI(vRmsOut, 'V') },
        ],
        equations: [
          {
            label: 'Wiener–Khinchin Filtered PSD',
            tex: `S_{\\text{out}}(f) = |H(f)|^2 S_{\\text{in}}(f) = \\frac{N_0}{1 + (f/f_c)^2}, \\qquad \\mathrm{ENBW} = \\frac{\\pi}{2}f_c = \\frac{1}{4RC} = ${formatSI(enbw, 'Hz').replace(' ', '\\,')}`,
          },
        ],
        steps: [
          `1. Input white noise has flat spectral density Sin(f) = (${p.noiseNvRtHz} nV/√Hz)² across all frequencies.`,
          `2. RC filter shapes output PSD by |H(f)|² = 1/(1 + (f/${formatSI(fc, 'Hz')})²).`,
          `3. Integrating PSD over all frequency yields total RMS noise Vrms = √(N₀ · ENBW) = ${formatSI(vRmsOut, 'V')}.`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'Normalized Input White PSD vs RC-Shaped Output PSD Sout(f)',
          xLabel: 'Frequency (kHz)',
          yLabel: 'Normalized PSD',
          label1: 'Input White PSD',
          label2: 'RC Output PSD |H(f)|²',
          points: pts,
        },
      };
    }

    case '1.7': {
      const gain = p.r2 / (p.r1 + p.r2);
      const vRx = p.vSignal * gain;
      const snrLin = (vRx / p.noiseSigma) ** 2;
      const snrDb = 10 * Math.log10(Math.max(1e-9, snrLin));
      const ber = 0.5 * (1 - erfApprox(vRx / (p.noiseSigma * Math.SQRT2)));
      const xRange = Math.max(4, vRx + 3.5 * p.noiseSigma);
      const pts = [];
      for (let i = 0; i <= 140; i++) {
        const x = -xRange + (2 * xRange * i) / 140;
        const pPos =
          0.5 * (1 / (Math.sqrt(2 * Math.PI) * p.noiseSigma)) * Math.exp(-((x - vRx) ** 2) / (2 * p.noiseSigma ** 2));
        const pNeg =
          0.5 * (1 / (Math.sqrt(2 * Math.PI) * p.noiseSigma)) * Math.exp(-((x + vRx) ** 2) / (2 * p.noiseSigma ** 2));
        pts.push({ x, y1: pNeg, y2: pPos });
      }

      return {
        metrics: [
          { label: 'Divider Gain R2/(R1+R2)', value: gain.toFixed(3) },
          { label: 'Received Levels ±Vrx', value: `±${vRx.toFixed(2)} V` },
          { label: 'Comparator SNR', value: `${snrDb.toFixed(1)} dB` },
          { label: 'Bit Error Prob (BER)', value: ber < 1e-4 ? ber.toExponential(2) : `${(ber * 100).toFixed(2)}%` },
        ],
        equations: [
          {
            label: 'Divider Attenuation & Gaussian BER',
            tex: `V_{\\text{rx}} = \\frac{R_2}{R_1+R_2}V_s = ${vRx.toFixed(2)}\\,\\text{V}, \\qquad \\mathrm{BER} = Q\\!\\left(\\frac{V_{\\text{rx}}}{\\sigma_w}\\right) = Q(${(vRx / p.noiseSigma).toFixed(2)})`,
          },
        ],
        steps: [
          `1. Resistive voltage divider attenuates ±${p.vSignal} V symbols by R2/(R1+R2) = ${gain.toFixed(3)} to ±${vRx.toFixed(2)} V.`,
          `2. Additive Gaussian noise σw = ${p.noiseSigma} V spreads each symbol peak into N(±${vRx.toFixed(2)}, σw²).`,
          `3. Decreasing R1 or increasing R2 raises Vrx/σw separation and exponentially lowers comparator bit error probability.`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'Comparator Input Gaussian PDFs for −Vrx (0) and +Vrx (1)',
          xLabel: 'Comparator Input Voltage (V)',
          yLabel: 'PDF f(x)',
          label1: 'Symbol −Vrx',
          label2: 'Symbol +Vrx',
          points: pts,
        },
      };
    }

    case '2.1': {
      const tau = p.rLoad * p.cHold;
      const tc = 1 / p.fc;
      const tm = 1 / p.fm;
      const optLow = tc;
      const optHigh = 1 / (2 * Math.PI * p.fm * Math.max(0.05, p.mu));
      const diagStatus =
        tau < 3 * tc
          ? 'Too Small (High Carrier Ripple)'
          : tau > optHigh
          ? 'Too Large (Diagonal Clipping)'
          : p.mu > 1
          ? 'Overmodulated (μ > 1 Distortion)'
          : 'Optimal Envelope Tracking';

      // Simulate Diode-RC Envelope Detector numerically across 1.5 message periods
      const tEnd = 1.5 / p.fm;
      const steps = 450;
      const dt = tEnd / steps;
      let vCap = Math.max(0, p.ac * (1 + p.mu) - p.vf);
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i * dt;
        const env = p.ac * (1 + p.mu * Math.cos(2 * Math.PI * p.fm * t));
        const sAm = env * Math.cos(2 * Math.PI * p.fc * t);
        if (sAm - p.vf > vCap) {
          vCap = sAm - p.vf;
        } else {
          vCap = vCap * Math.exp(-dt / tau);
        }
        if (i % 2 === 0) {
          pts.push({ x: t * 1000, y1: sAm, y2: vCap });
        }
      }

      const vPeakMax = Math.max(0, p.ac * (1 + p.mu) - p.vf);
      return {
        metrics: [
          { label: 'Detector Time Constant RC', value: formatSI(tau, 's') },
          { label: 'Peak Output Ac(1+μ)−Vf', value: `${vPeakMax.toFixed(2)} V` },
          { label: 'Max Slope Limit 1/(ωm·μ)', value: formatSI(optHigh, 's') },
          { label: 'Tracking Diagnosis', value: diagStatus },
        ],
        equations: [
          {
            label: 'Diode–RC Envelope Tracking Criterion',
            tex: `\\frac{1}{f_c} (${formatSI(tc, 's').replace(' ', '\\,')}) \\ll R_L C (${formatSI(tau, 's').replace(' ', '\\,')}) \\ll \\frac{1}{2\\pi f_m \\mu} (${formatSI(optHigh, 's').replace(' ', '\\,')})`,
          },
        ],
        steps: [
          `1. Diode conducts whenever sAM(t) > Vc(t) + ${p.vf} V, charging C = ${formatSI(p.cHold, 'F')} to carrier peaks.`,
          `2. Between carrier peaks, C discharges exponentially through RL = ${formatSI(p.rLoad, 'Ω')} with τ = ${formatSI(tau, 's')}.`,
          `3. Compare τ against carrier period (1/fc) and falling message slope limit: ${diagStatus}.`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'AM Carrier s(t) vs Diode-RC Recovered Output Vc(t)',
          xLabel: 'Time (ms)',
          yLabel: 'Voltage (V)',
          label1: 'AM Signal s(t)',
          label2: 'Capacitor Vc(t)',
          points: pts,
        },
      };
    }

    case '2.2': {
      const R = p.resistance;
      const L = p.inductance;
      const C = p.capacitance;
      const fCut = 1 / (2 * Math.PI * Math.sqrt(L * C));
      const phiRad = (p.phaseDeg * Math.PI) / 180;
      const scale = Math.cos(phiRad);
      const tEnd = 2 / p.fm;
      const pts = [];

      // Evaluate RLC LPF magnitude at fm and at 2*fc
      const magAt = (freq) => {
        const w = 2 * Math.PI * freq;
        const re = 1 - w * w * L * C;
        const im = w * (L / R);
        return 1 / Math.hypot(re, im);
      };
      const gainFm = magAt(p.fm);
      const gain2Fc = magAt(2 * p.fc);

      for (let i = 0; i <= 150; i++) {
        const t = (i / 150) * tEnd;
        const msg = p.amplitude * Math.cos(2 * Math.PI * p.fm * t);
        const rec = 0.5 * scale * gainFm * msg + 0.5 * gain2Fc * p.amplitude * Math.cos(4 * Math.PI * p.fc * t);
        pts.push({ x: t * 1000, y1: msg, y2: rec });
      }

      return {
        metrics: [
          { label: 'Phase Attenuation cos(ϕ)', value: scale.toFixed(3) },
          { label: 'LC Filter Cutoff f_c,lpf', value: formatSI(fCut, 'Hz') },
          { label: '2fc Rejection |H(2fc)|', value: `${(20 * Math.log10(Math.max(1e-5, gain2Fc))).toFixed(1)} dB` },
          { label: 'Recovered Peak Output', value: `${(0.5 * Math.abs(scale) * gainFm * p.amplitude).toFixed(2)} V` },
        ],
        equations: [
          {
            label: 'Coherent Mixer + 2nd-Order RLC Filter',
            tex: `H_{\\text{LPF}}(j\\omega) = \\frac{1}{(1 - \\omega^2 L C) + j\\omega L/R}, \\qquad y(t) = \\frac{1}{2}\\cos(${p.phaseDeg}^\\circ)|H(f_m)|\\,m(t)`,
          },
        ],
        steps: [
          `1. Synchronous multiplier mixes DSB-SC input with local cos(2πfc·t + ${p.phaseDeg}°), scaling baseband by ½ cos(${p.phaseDeg}°) = ${(0.5 * scale).toFixed(3)}.`,
          `2. Second-order RLC filter (fc = ${formatSI(fCut, 'Hz')}) passes message tone fm = ${p.fm} Hz while attenuating 2fc = ${2 * p.fc} Hz by ${(20 * Math.log10(Math.max(1e-5, gain2Fc))).toFixed(1)} dB.`,
          `3. At ϕ = 90°, cos(90°) = 0 produces the Quadrature Null regardless of filter tuning.`,
        ],
        plot: {
          kind: 'dual_wave',
          title: 'Original Message m(t) vs RLC-Filtered Coherent Output y(t)',
          xLabel: 'Time (ms)',
          yLabel: 'Voltage (V)',
          label1: 'Original Message m(t)',
          label2: 'Filtered Output y(t)',
          points: pts,
        },
      };
    }

    case '2.3':
    default: {
      const R = p.resistance;
      const L = p.inductance;
      const C = p.capacitance;
      const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
      const bw = R / (2 * Math.PI * L);
      const q = f0 / Math.max(1e-6, bw);
      const fUsb = p.fc + p.fm;
      const fLsb = Math.max(100, p.fc - p.fm);
      const targetF = p.sideband === 'USB' ? fUsb : fLsb;
      const mirrorF = p.sideband === 'USB' ? fLsb : fUsb;

      const bpfGain = (f) => {
        const w = 2 * Math.PI * f;
        const x = w * L - 1 / (w * C);
        return R / Math.hypot(R, x);
      };

      const passDb = 20 * Math.log10(Math.max(1e-5, bpfGain(targetF)));
      const rejDb = 20 * Math.log10(Math.max(1e-5, bpfGain(mirrorF)));
      const selectivityDb = passDb - rejDb;

      const fMin = Math.max(500, p.fc - 4 * p.fm);
      const fMax = p.fc + 4 * p.fm;
      const pts = [];
      for (let i = 0; i <= 140; i++) {
        const f = fMin + ((fMax - fMin) * i) / 140;
        pts.push({ x: f / 1000, y1: bpfGain(f), y2: f === targetF ? 1 : 0 });
      }

      return {
        metrics: [
          { label: 'Tank Center f₀', value: formatSI(f0, 'Hz') },
          { label: 'Quality Factor Q', value: q.toFixed(2) },
          { label: '−3 dB Bandwidth', value: formatSI(bw, 'Hz') },
          { label: `${p.sideband} Rejection vs Mirror`, value: `${selectivityDb.toFixed(1)} dB` },
        ],
        equations: [
          {
            label: 'Series RLC Bandpass Selectivity',
            tex: `f_0 = \\frac{1}{2\\pi\\sqrt{LC}} = ${formatSI(f0, 'Hz').replace(' ', '\\,')}, \\quad Q = \\frac{1}{R}\\sqrt{\\frac{L}{C}} = ${q.toFixed(2)}, \\quad |H(f)| = \\frac{R}{\\sqrt{R^2 + (2\\pi f L - \\frac{1}{2\\pi f C})^2}}`,
          },
        ],
        steps: [
          `1. Series RLC tank resonates at f₀ = ${formatSI(f0, 'Hz')} with −3 dB bandwidth B = R/(2πL) = ${formatSI(bw, 'Hz')}.`,
          `2. Target ${p.sideband} sits at ${formatSI(targetF, 'Hz')} (gain ${passDb.toFixed(1)} dB); unwanted mirror sideband sits at ${formatSI(mirrorF, 'Hz')} (gain ${rejDb.toFixed(1)} dB).`,
          `3. Lowering R or raising L/C ratio sharpens Q and increases unwanted-sideband suppression (${selectivityDb.toFixed(1)} dB).`,
        ],
        plot: {
          kind: 'dual_wave',
          title: `RLC Bandpass Filter |H(f)| Passing ${p.sideband} (${formatSI(targetF, 'Hz')})`,
          xLabel: 'Frequency (kHz)',
          yLabel: 'Magnitude |H(f)|',
          label1: 'RLC |H(f)| Response',
          label2: '',
          singleCurve: true,
          points: pts,
        },
      };
    }
  }
}
