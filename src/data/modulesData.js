import {
  AudioWaveform,
  Compass,
  Activity,
  GitCompareArrows,
  Waves,
  BarChart2,
  Sparkles,
  Radio,
  Sliders,
  Binary,
} from 'lucide-react';
import { MODULE_5_ACCENT, MODULE_5_SIMULATIONS } from '../modules/Module5/module5Simulations.js';

export const MODULES = [
  {
    id: 1,
    label: 'Module 1',
    subtitle: 'Signals & Systems',
    accentColor: '#2563EB',
    icon: AudioWaveform,
    cardSummary: 'Harmonic synthesis, complex phasors, LTI systems, convolution, and noise.',
    description:
      'Analyze periodic harmonic synthesis, complex phasor geometry, LTI impulse responses, continuous-time convolution, stationarity, correlation spectra, and additive noise.',
    sections: [
      {
        id: 'fourier',
        code: '1.1',
        title: 'Harmonic Synthesis & Fourier Series',
        summary: 'Synthesize periodic waveforms from harmonics and inspect discrete spectra.',
        accentColor: '#2563EB',
        icon: AudioWaveform,
      },
      {
        id: 'euler',
        code: '1.2',
        title: "Complex Phasors & Euler's Formula",
        summary: 'Explore 3D complex exponential helices, unit circles, and rotating phasors.',
        accentColor: '#2563EB',
        icon: Compass,
      },
      {
        id: 'systems',
        code: '1.3',
        title: 'System Properties & Dynamics',
        summary: 'Test linearity, time invariance, causality, and stability on LTI blocks.',
        accentColor: '#2563EB',
        icon: Activity,
      },
      {
        id: 'convolution',
        code: '1.4',
        title: 'Continuous-Time Convolution',
        summary: 'Step interactively through graphical fold, shift, multiply, and integrate.',
        accentColor: '#2563EB',
        icon: GitCompareArrows,
      },
      {
        id: 'stationary',
        code: '1.5',
        title: 'SSS vs WSS Stationarity',
        summary: 'Compare strict-sense and wide-sense ensemble moments across realizations.',
        accentColor: '#7C3AED',
        icon: Waves,
      },
      {
        id: 'autocorr',
        code: '1.6',
        title: 'Autocorrelation & Power Spectral Density',
        summary: 'Investigate lag correlation R_X(τ) and Wiener–Khinchin PSD S_X(f).',
        accentColor: '#7C3AED',
        icon: BarChart2,
      },
      {
        id: 'random',
        code: '1.7',
        title: 'Random Signals & Additive Noise',
        summary: 'Visualize PMF, continuous Gaussian-mixture PDF, CDF, and AWGN thresholds.',
        accentColor: '#7C3AED',
        icon: Sparkles,
      },
    ],
  },
  {
    id: 2,
    label: 'Module 2',
    subtitle: 'Amplitude Modulation',
    accentColor: '#EA580C',
    icon: Radio,
    cardSummary: 'Conventional AM, suppressed-carrier DSB-SC, SSB, and vestigial sideband (VSB).',
    description:
      'Examine carrier-included AM envelope detection, suppressed-carrier DSB-SC coherent recovery, single-sideband (SSB) compression, and vestigial sideband (VSB) shaping.',
    sections: [
      {
        id: 'am',
        code: '2.1',
        title: 'Conventional AM & Envelope Detection',
        summary: 'Adjust modulation index μ, inspect overmodulation, and trace diode–RC recovery.',
        accentColor: '#EA580C',
        icon: Radio,
      },
      {
        id: 'dsb',
        code: '2.2',
        title: 'DSB-SC Modulation & Coherent Recovery',
        summary: 'Explore suppressed-carrier waveforms, phase error nulling, and voice playback.',
        accentColor: '#EA580C',
        icon: Waves,
      },
      {
        id: 'ssb',
        code: '2.3',
        title: 'Single-Sideband (SSB) Modulation',
        summary: 'Select USB or LSB sidebands for 50% bandwidth savings and recovery.',
        accentColor: '#EA580C',
        icon: Sliders,
      },
      {
        id: 'vsb',
        code: '2.4',
        title: 'Vestigial Sideband (VSB) Modulation',
        summary: 'Shape DSB-SC with complementary asymmetric filtering and inspect VSB spectrum and occupied bandwidth.',
        accentColor: '#EA580C',
        icon: Activity,
      },
    ],
  },
  {
    id: 3,
    label: 'Module 3',
    subtitle: 'Angle Modulation',
    accentColor: '#16A34A',
    icon: Compass,
    cardSummary: 'Frequency modulation (FM), Carson’s bandwidth rule, and phase modulation.',
    description:
      'Study constant-amplitude frequency and phase modulation, instantaneous frequency deviation, NBFM/WBFM regimes, and Carson’s bandwidth rule.',
    sections: [
      {
        id: 'fm',
        code: '3.1',
        title: "Frequency Modulation (FM) & Carson's Rule",
        summary: 'Simulate instantaneous frequency swings, β index, spectra, and PLL recovery.',
        accentColor: '#16A34A',
        icon: Radio,
      },
      {
        id: 'pm',
        code: '3.2',
        title: 'Phase Modulation (PM) & Instantaneous Phase',
        summary: 'Examine carrier phase deviation proportional to message amplitude m(t).',
        accentColor: '#16A34A',
        icon: Compass,
      },
    ],
  },
  {
    id: 4,
    label: 'Module 4',
    subtitle: 'Noise Performance of Analog Modulation Systems',
    accentColor: '#0D9488',
    icon: BarChart2,
    cardSummary:
      'Listen to clean human speech and compare real-time AWGN corruption across SNR levels.',
    description:
      'Analyze how Additive White Gaussian Noise (AWGN) degrades real human speech across signal-to-noise ratios from clean audio down to -5 dB.',
    sections: [
      {
        id: 'voice-noise',
        code: '4.1',
        title: 'Human Voice and Noise Simulation',
        summary:
          'Switch between real human voices, record or upload audio, and inspect live AWGN effects across SNR levels from No Noise to -5 dB.',
        accentColor: '#0D9488',
        icon: AudioWaveform,
      },
    ],
  },
  {
    id: 5,
    label: 'Module 5',
    subtitle: 'Digital Modulation & Signal Conversion',
    accentColor: MODULE_5_ACCENT,
    icon: Binary,
    cardSummary:
      'Sampling, pulse modulation, quantization, PCM, line coding, binary and M-ary modulation.',
    description:
      'Explore sampling and aliasing, pulse modulation, quantization, PCM, line coding, binary and M-ary digital modulation, constellations, and detection.',
    sections: MODULE_5_SIMULATIONS.map(({ component: _component, ...section }) => section),
  },
];

export const ALL_SECTIONS = MODULES.flatMap((mod) =>
  mod.sections.map((section) => ({
    ...section,
    moduleId: mod.id,
    moduleLabel: mod.label,
    moduleSubtitle: mod.subtitle,
    accentColor: section.accentColor || mod.accentColor,
  }))
);
