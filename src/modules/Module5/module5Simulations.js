import {
  Activity,
  BarChart2,
  Binary,
  Grid2x2,
  Radio,
  Sliders,
} from 'lucide-react';

import Sim5_1_Sampling from './Sim5_1_Sampling.jsx';
import Sim5_2_PulseModulation from './Sim5_2_PulseModulation.jsx';
import Sim5_3_Quantization from './Sim5_3_Quantization.jsx';
import Sim5_5_LineCoding from './Sim5_5_LineCoding.jsx';
import Sim5_6_BinaryPassband from './Sim5_6_BinaryPassband.jsx';
import Sim5_7_MaryModulation from './Sim5_7_MaryModulation.jsx';

export const MODULE_5_ACCENT = '#4F46E5';

// Single registry list for Module 5 simulations.
// Each student owns one Sim5_X_*.jsx file and its entry below.
export const MODULE_5_SIMULATIONS = [
  {
    id: 'sampling',
    code: '5.1',
    title: 'Sampling & Aliasing',
    summary: 'Explore the Nyquist rate, spectral replicas, and alias frequencies.',
    accentColor: MODULE_5_ACCENT,
    icon: Activity,
    component: Sim5_1_Sampling,
  },
  {
    id: 'pulse-modulation',
    code: '5.2',
    title: 'Pulse Modulation & Sampling Types',
    summary: 'Compare ideal, natural, and flat-top sampling, and PAM, PWM, and PPM.',
    accentColor: MODULE_5_ACCENT,
    icon: BarChart2,
    component: Sim5_2_PulseModulation,
  },
  {
    id: 'quantization',
    code: '5.3',
    title: 'Quantization',
    summary: 'Study quantization levels, error, SQNR, and companding.',
    accentColor: MODULE_5_ACCENT,
    icon: Sliders,
    component: Sim5_3_Quantization,
  },
  {
    id: 'line-coding',
    code: '5.5',
    title: 'Line Coding & Pulse Shaping',
    summary: 'Compare NRZ, RZ, AMI, and Manchester codes and their spectra.',
    accentColor: MODULE_5_ACCENT,
    icon: Binary,
    component: Sim5_5_LineCoding,
  },
  {
    id: 'binary-passband',
    code: '5.6',
    title: 'Binary Passband Modulation & BER',
    summary: 'Examine OOK, BFSK, and BPSK waveforms, detection, and error rate.',
    accentColor: MODULE_5_ACCENT,
    icon: Radio,
    component: Sim5_6_BinaryPassband,
  },
  {
    id: 'mary-modulation',
    code: '5.7',
    title: 'M-ary Modulation & Constellations',
    summary: 'Explore QPSK, M-PSK, and QAM constellations, noise, and efficiency.',
    accentColor: MODULE_5_ACCENT,
    icon: Grid2x2,
    component: Sim5_7_MaryModulation,
  },
];

export const MODULE_5_ROUTES = Object.fromEntries(
  MODULE_5_SIMULATIONS.map((sim) => [sim.id, sim.component])
);
