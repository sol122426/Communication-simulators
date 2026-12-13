/**
 * Component catalog, geometry, SI formatting, and starter circuit templates
 * for the Interactive Circuit Analysis Studio.
 */

export const GRID_SIZE = 24;
export const CANVAS_WIDTH = 1200;
export const CANVAS_HEIGHT = 720;

export const COMPONENT_TYPES = {
  resistor: {
    type: 'resistor',
    name: 'Resistor',
    shortLabel: 'R',
    prefix: 'R',
    category: 'Passive',
    defaultRotation: 0,
    pins: [
      { id: 'a', label: '1', dx: -48, dy: 0 },
      { id: 'b', label: '2', dx: 48, dy: 0 },
    ],
    defaultParams: { resistance: 1000 },
    description: 'Linear resistive element obeying V = I·R',
  },
  capacitor: {
    type: 'capacitor',
    name: 'Capacitor',
    shortLabel: 'C',
    prefix: 'C',
    category: 'Passive',
    defaultRotation: 0,
    pins: [
      { id: 'a', label: '+', dx: -48, dy: 0 },
      { id: 'b', label: '−', dx: 48, dy: 0 },
    ],
    defaultParams: { capacitance: 10e-6, initialVoltage: 0 },
    description: 'Stores energy in an electric field (i = C·dV/dt)',
  },
  inductor: {
    type: 'inductor',
    name: 'Inductor',
    shortLabel: 'L',
    prefix: 'L',
    category: 'Passive',
    defaultRotation: 0,
    pins: [
      { id: 'a', label: '1', dx: -48, dy: 0 },
      { id: 'b', label: '2', dx: 48, dy: 0 },
    ],
    defaultParams: { inductance: 10e-3, initialCurrent: 0 },
    description: 'Stores energy in a magnetic field (V = L·dI/dt)',
  },
  dc_source: {
    type: 'dc_source',
    name: 'DC Voltage',
    shortLabel: 'Vdc',
    prefix: 'V',
    category: 'Sources',
    defaultRotation: 0,
    pins: [
      { id: 'pos', label: '+', dx: 0, dy: -48 },
      { id: 'neg', label: '−', dx: 0, dy: 48 },
    ],
    defaultParams: { voltage: 12 },
    description: 'Ideal independent DC voltage source',
  },
  current_source: {
    type: 'current_source',
    name: 'Current Source',
    shortLabel: 'Idc',
    prefix: 'I',
    category: 'Sources',
    defaultRotation: 0,
    pins: [
      { id: 'out', label: '↑', dx: 0, dy: -48 },
      { id: 'in', label: '↓', dx: 0, dy: 48 },
    ],
    defaultParams: { current: 0.02 },
    description: 'Ideal independent DC current source',
  },
  ac_source: {
    type: 'ac_source',
    name: 'AC Source',
    shortLabel: 'Vac',
    prefix: 'Vs',
    category: 'Sources',
    defaultRotation: 0,
    pins: [
      { id: 'pos', label: '+', dx: 0, dy: -48 },
      { id: 'neg', label: '−', dx: 0, dy: 48 },
    ],
    defaultParams: { amplitude: 10, frequency: 1000, phaseDeg: 0 },
    description: 'Sinusoidal AC voltage source Vm·sin(2πft + ϕ)',
  },
  ground: {
    type: 'ground',
    name: 'Ground',
    shortLabel: 'GND',
    prefix: 'GND',
    category: 'Connections',
    defaultRotation: 0,
    pins: [{ id: 'gnd', label: '0', dx: 0, dy: -24 }],
    defaultParams: {},
    description: 'Reference 0 V potential node',
  },
  switch: {
    type: 'switch',
    name: 'Switch',
    shortLabel: 'SW',
    prefix: 'SW',
    category: 'Connections',
    defaultRotation: 0,
    pins: [
      { id: 'a', label: '1', dx: -48, dy: 0 },
      { id: 'b', label: '2', dx: 48, dy: 0 },
    ],
    defaultParams: { closed: true },
    description: 'SPST switch (closed = short, open = open circuit)',
  },
  diode: {
    type: 'diode',
    name: 'Diode',
    shortLabel: 'D',
    prefix: 'D',
    category: 'Semiconductors',
    defaultRotation: 0,
    pins: [
      { id: 'anode', label: 'A', dx: -48, dy: 0 },
      { id: 'cathode', label: 'K', dx: 48, dy: 0 },
    ],
    defaultParams: { forwardVoltage: 0.7, onResistance: 1 },
    description: 'PN junction diode with forward drop Vf',
  },
  npn_bjt: {
    type: 'npn_bjt',
    name: 'NPN Transistor',
    shortLabel: 'Q',
    prefix: 'Q',
    category: 'Semiconductors',
    defaultRotation: 0,
    pins: [
      { id: 'base', label: 'B', dx: -48, dy: 0 },
      { id: 'collector', label: 'C', dx: 24, dy: -48 },
      { id: 'emitter', label: 'E', dx: 24, dy: 48 },
    ],
    defaultParams: { beta: 100, vbeOn: 0.7, vceSat: 0.2 },
    description: 'Bipolar NPN transistor (Cutoff / Active / Saturation)',
  },
  opamp: {
    type: 'opamp',
    name: 'Op-Amp',
    shortLabel: 'U',
    prefix: 'U',
    category: 'Active IC',
    defaultRotation: 0,
    pins: [
      { id: 'non_inv', label: '+', dx: -48, dy: -24 },
      { id: 'inv', label: '−', dx: -48, dy: 24 },
      { id: 'out', label: 'OUT', dx: 48, dy: 0 },
    ],
    defaultParams: { openLoopGain: 100000, vSatPos: 15, vSatNeg: -15 },
    description: 'Operational amplifier with open-loop gain & rail limits',
  },
};

export const COMPONENT_LIST = Object.values(COMPONENT_TYPES);

export function snapToGrid(val) {
  return Math.round(val / GRID_SIZE) * GRID_SIZE;
}

export function rotateOffset(dx, dy, rotationDeg = 0) {
  const norm = ((rotationDeg % 360) + 360) % 360;
  switch (norm) {
    case 90:
      return { dx: -dy, dy: dx };
    case 180:
      return { dx: -dx, dy: -dy };
    case 270:
      return { dx: dy, dy: -dx };
    default:
      return { dx, dy };
  }
}

export function getComponentPinsWorld(comp) {
  const spec = COMPONENT_TYPES[comp.type];
  if (!spec) return [];
  return spec.pins.map((pin) => {
    const rot = rotateOffset(pin.dx, pin.dy, comp.rotation || 0);
    return {
      ...pin,
      compId: comp.id,
      pinKey: `${comp.id}:${pin.id}`,
      x: snapToGrid(comp.x + rot.dx),
      y: snapToGrid(comp.y + rot.dy),
    };
  });
}

/**
 * Clean SI value formatting (e.g. 1000 -> "1 kΩ", 1e-5 -> "10 μF").
 */
export function formatSI(value, unit = '', decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return `— ${unit}`.trim();
  if (!Number.isFinite(value)) return `∞ ${unit}`.trim();
  if (Math.abs(value) < 1e-15) return `0 ${unit}`.trim();

  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  const prefixes = [
    { factor: 1e6, symbol: 'M' },
    { factor: 1e3, symbol: 'k' },
    { factor: 1, symbol: '' },
    { factor: 1e-3, symbol: 'm' },
    { factor: 1e-6, symbol: 'μ' },
    { factor: 1e-9, symbol: 'n' },
    { factor: 1e-12, symbol: 'p' },
  ];

  for (const p of prefixes) {
    if (abs >= p.factor * 0.999) {
      const scaled = abs / p.factor;
      const str =
        scaled >= 100
          ? scaled.toFixed(1)
          : scaled >= 10
          ? scaled.toFixed(decimals > 1 ? 2 : 1)
          : scaled.toFixed(decimals);
      const trimmed = str.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
      return `${sign}${trimmed} ${p.symbol}${unit}`.trim();
    }
  }
  return `${sign}${abs.toExponential(2)} ${unit}`.trim();
}

export function formatComponentSummary(comp) {
  const p = comp.params || {};
  switch (comp.type) {
    case 'resistor':
      return formatSI(p.resistance ?? 1000, 'Ω');
    case 'capacitor':
      return formatSI(p.capacitance ?? 10e-6, 'F');
    case 'inductor':
      return formatSI(p.inductance ?? 10e-3, 'H');
    case 'dc_source':
      return `${Number(p.voltage ?? 12).toFixed(2).replace(/\.00$/, '')} V`;
    case 'current_source':
      return formatSI(p.current ?? 0.02, 'A');
    case 'ac_source':
      return `${Number(p.amplitude ?? 10).toFixed(1).replace(/\.0$/, '')}V · ${formatSI(p.frequency ?? 1000, 'Hz')}`;
    case 'ground':
      return '0 V';
    case 'switch':
      return p.closed !== false ? 'Closed' : 'Open';
    case 'diode':
      return `Vf=${Number(p.forwardVoltage ?? 0.7).toFixed(2)}V`;
    case 'npn_bjt':
      return `β=${Math.round(p.beta ?? 100)}`;
    case 'opamp':
      return `±${Math.abs(p.vSatPos ?? 15)}V`;
    default:
      return '';
  }
}

/**
 * Starter circuit templates so learners can explore immediately or clear to build from scratch.
 * Every wire & terminal aligns cleanly on the 24px grid.
 */
export const STARTER_CIRCUITS = [
  {
    id: 'dc_series_parallel',
    label: 'DC Series-Parallel Network',
    description: '12 V source driving R1 in series with parallel branch (R2 || R3)',
    recommendedMethod: 'dc',
    components: [
      { id: 'V1', type: 'dc_source', label: 'V1', x: 240, y: 264, rotation: 0, params: { voltage: 12 } },
      { id: 'R1', type: 'resistor', label: 'R1', x: 360, y: 168, rotation: 0, params: { resistance: 100 } },
      { id: 'R2', type: 'resistor', label: 'R2', x: 480, y: 264, rotation: 90, params: { resistance: 200 } },
      { id: 'R3', type: 'resistor', label: 'R3', x: 600, y: 264, rotation: 90, params: { resistance: 200 } },
      { id: 'GND1', type: 'ground', label: 'GND', x: 240, y: 384, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', x1: 240, y1: 216, x2: 240, y2: 168 },
      { id: 'w2', x1: 240, y1: 168, x2: 312, y2: 168 },
      { id: 'w3', x1: 408, y1: 168, x2: 480, y2: 168 },
      { id: 'w4', x1: 480, y1: 168, x2: 480, y2: 216 },
      { id: 'w5', x1: 480, y1: 168, x2: 600, y2: 168 },
      { id: 'w6', x1: 600, y1: 168, x2: 600, y2: 216 },
      { id: 'w7', x1: 240, y1: 312, x2: 240, y2: 360 },
      { id: 'w8', x1: 240, y1: 360, x2: 480, y2: 360 },
      { id: 'w9', x1: 480, y1: 312, x2: 480, y2: 360 },
      { id: 'w10', x1: 480, y1: 360, x2: 600, y2: 360 },
      { id: 'w11', x1: 600, y1: 312, x2: 600, y2: 360 },
    ],
  },
  {
    id: 'dc_two_mesh',
    label: 'Two-Loop Mesh & Nodal',
    description: 'Bridge-T two-loop DC circuit ideal for KCL Node Voltage & Mesh analysis',
    recommendedMethod: 'dc',
    components: [
      { id: 'V1', type: 'dc_source', label: 'V1', x: 216, y: 264, rotation: 0, params: { voltage: 15 } },
      { id: 'R1', type: 'resistor', label: 'R1', x: 336, y: 168, rotation: 0, params: { resistance: 1000 } },
      { id: 'R2', type: 'resistor', label: 'R2', x: 432, y: 264, rotation: 90, params: { resistance: 2000 } },
      { id: 'R3', type: 'resistor', label: 'R3', x: 528, y: 168, rotation: 0, params: { resistance: 1000 } },
      { id: 'V2', type: 'dc_source', label: 'V2', x: 648, y: 264, rotation: 0, params: { voltage: 6 } },
      { id: 'GND1', type: 'ground', label: 'GND', x: 432, y: 384, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', x1: 216, y1: 216, x2: 216, y2: 168 },
      { id: 'w2', x1: 216, y1: 168, x2: 288, y2: 168 },
      { id: 'w3', x1: 384, y1: 168, x2: 432, y2: 168 },
      { id: 'w4', x1: 432, y1: 168, x2: 432, y2: 216 },
      { id: 'w5', x1: 432, y1: 168, x2: 480, y2: 168 },
      { id: 'w6', x1: 576, y1: 168, x2: 648, y2: 168 },
      { id: 'w7', x1: 648, y1: 168, x2: 648, y2: 216 },
      { id: 'w8', x1: 216, y1: 312, x2: 216, y2: 360 },
      { id: 'w9', x1: 216, y1: 360, x2: 432, y2: 360 },
      { id: 'w10', x1: 432, y1: 312, x2: 432, y2: 360 },
      { id: 'w11', x1: 432, y1: 360, x2: 648, y2: 360 },
      { id: 'w12', x1: 648, y1: 312, x2: 648, y2: 360 },
    ],
  },
  {
    id: 'rc_transient',
    label: 'RC Step Transient',
    description: '10 V step charging 1 kΩ + 10 μF RC network (τ = 10 ms)',
    recommendedMethod: 'transient',
    components: [
      { id: 'V1', type: 'dc_source', label: 'V1', x: 240, y: 264, rotation: 0, params: { voltage: 10 } },
      { id: 'SW1', type: 'switch', label: 'SW1', x: 336, y: 168, rotation: 0, params: { closed: true } },
      { id: 'R1', type: 'resistor', label: 'R1', x: 456, y: 168, rotation: 0, params: { resistance: 1000 } },
      { id: 'C1', type: 'capacitor', label: 'C1', x: 552, y: 264, rotation: 90, params: { capacitance: 10e-6, initialVoltage: 0 } },
      { id: 'GND1', type: 'ground', label: 'GND', x: 240, y: 384, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', x1: 240, y1: 216, x2: 240, y2: 168 },
      { id: 'w2', x1: 240, y1: 168, x2: 288, y2: 168 },
      { id: 'w3', x1: 384, y1: 168, x2: 408, y2: 168 },
      { id: 'w4', x1: 504, y1: 168, x2: 552, y2: 168 },
      { id: 'w5', x1: 552, y1: 168, x2: 552, y2: 216 },
      { id: 'w6', x1: 240, y1: 312, x2: 240, y2: 360 },
      { id: 'w7', x1: 240, y1: 360, x2: 552, y2: 360 },
      { id: 'w8', x1: 552, y1: 312, x2: 552, y2: 360 },
    ],
  },
  {
    id: 'rlc_ac_resonant',
    label: 'Series RLC AC Circuit',
    description: '10 V AC source driving R = 100 Ω, L = 10 mH, C = 1 μF (f₀ ≈ 1.59 kHz)',
    recommendedMethod: 'ac',
    components: [
      { id: 'Vs1', type: 'ac_source', label: 'Vs', x: 216, y: 264, rotation: 0, params: { amplitude: 10, frequency: 1592, phaseDeg: 0 } },
      { id: 'R1', type: 'resistor', label: 'R1', x: 336, y: 168, rotation: 0, params: { resistance: 100 } },
      { id: 'L1', type: 'inductor', label: 'L1', x: 480, y: 168, rotation: 0, params: { inductance: 10e-3 } },
      { id: 'C1', type: 'capacitor', label: 'C1', x: 576, y: 264, rotation: 90, params: { capacitance: 1e-6 } },
      { id: 'GND1', type: 'ground', label: 'GND', x: 216, y: 384, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', x1: 216, y1: 216, x2: 216, y2: 168 },
      { id: 'w2', x1: 216, y1: 168, x2: 288, y2: 168 },
      { id: 'w3', x1: 384, y1: 168, x2: 432, y2: 168 },
      { id: 'w4', x1: 528, y1: 168, x2: 576, y2: 168 },
      { id: 'w5', x1: 576, y1: 168, x2: 576, y2: 216 },
      { id: 'w6', x1: 216, y1: 312, x2: 216, y2: 360 },
      { id: 'w7', x1: 216, y1: 360, x2: 576, y2: 360 },
      { id: 'w8', x1: 576, y1: 312, x2: 576, y2: 360 },
    ],
  },
  {
    id: 'opamp_inverting',
    label: 'Inverting Op-Amp Amplifier',
    description: 'Closed-loop inverting stage (Av = −Rf / Rin = −5, Vout = −10 V)',
    recommendedMethod: 'opamp',
    components: [
      { id: 'V1', type: 'dc_source', label: 'Vin', x: 168, y: 312, rotation: 0, params: { voltage: 2 } },
      { id: 'Rin', type: 'resistor', label: 'Rin', x: 288, y: 264, rotation: 0, params: { resistance: 1000 } },
      { id: 'Rf', type: 'resistor', label: 'Rf', x: 432, y: 144, rotation: 0, params: { resistance: 5000 } },
      { id: 'U1', type: 'opamp', label: 'U1', x: 432, y: 240, rotation: 0, params: { openLoopGain: 100000, vSatPos: 15, vSatNeg: -15 } },
      { id: 'RL', type: 'resistor', label: 'RL', x: 576, y: 312, rotation: 90, params: { resistance: 2000 } },
      { id: 'GND1', type: 'ground', label: 'GND', x: 168, y: 408, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', x1: 168, y1: 264, x2: 240, y2: 264 },
      { id: 'w2', x1: 336, y1: 264, x2: 384, y2: 264 },
      { id: 'w3', x1: 360, y1: 264, x2: 360, y2: 144 },
      { id: 'w4', x1: 360, y1: 144, x2: 384, y2: 144 },
      { id: 'w5', x1: 480, y1: 144, x2: 504, y2: 144 },
      { id: 'w6', x1: 504, y1: 144, x2: 504, y2: 240 },
      { id: 'w7', x1: 480, y1: 240, x2: 576, y2: 240 },
      { id: 'w8', x1: 576, y1: 240, x2: 576, y2: 264 },
      { id: 'w9', x1: 384, y1: 216, x2: 312, y2: 216 },
      { id: 'w10', x1: 312, y1: 216, x2: 312, y2: 384 },
      { id: 'w11', x1: 168, y1: 360, x2: 168, y2: 384 },
      { id: 'w12', x1: 168, y1: 384, x2: 576, y2: 384 },
      { id: 'w13', x1: 576, y1: 360, x2: 576, y2: 384 },
    ],
  },
  {
    id: 'diode_dc_limiter',
    label: 'Diode Series Circuit',
    description: '9 V DC source forward-biasing diode D1 (Vf = 0.7 V) with R1 = 470 Ω',
    recommendedMethod: 'dc',
    components: [
      { id: 'V1', type: 'dc_source', label: 'V1', x: 240, y: 264, rotation: 0, params: { voltage: 9 } },
      { id: 'D1', type: 'diode', label: 'D1', x: 360, y: 168, rotation: 0, params: { forwardVoltage: 0.7, onResistance: 1 } },
      { id: 'R1', type: 'resistor', label: 'R1', x: 480, y: 264, rotation: 90, params: { resistance: 470 } },
      { id: 'GND1', type: 'ground', label: 'GND', x: 240, y: 384, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', x1: 240, y1: 216, x2: 240, y2: 168 },
      { id: 'w2', x1: 240, y1: 168, x2: 312, y2: 168 },
      { id: 'w3', x1: 408, y1: 168, x2: 480, y2: 168 },
      { id: 'w4', x1: 480, y1: 168, x2: 480, y2: 216 },
      { id: 'w5', x1: 240, y1: 312, x2: 240, y2: 360 },
      { id: 'w6', x1: 240, y1: 360, x2: 480, y2: 360 },
      { id: 'w7', x1: 480, y1: 312, x2: 480, y2: 360 },
    ],
  },
  {
    id: 'blank',
    label: 'Blank Workspace',
    description: 'Start with an empty schematic grid and drag components freely',
    recommendedMethod: 'dc',
    components: [],
    wires: [],
  },
];
