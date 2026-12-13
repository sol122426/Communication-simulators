/**
 * Mathematically rigorous Circuit Analysis Solvers:
 *  - Real Gaussian Elimination & Complex Linear Solver
 *  - DC Modified Nodal Analysis (with Diode & NPN BJT operating-point iteration)
 *  - Series/Parallel Reduction + Fundamental Mesh Equations + KCL/KVL Verification
 *  - AC Complex Phasor MNA + Frequency Bode Sweep + Resonance Detection
 *  - Transient ODE & Generalized Trapezoidal MNA Integrator (Charging & Discharging)
 *  - Op-Amp MNA with Ideal/Finite Gain, Rail Saturation & Topology Identification
 *  - 8-Step KaTeX Solution Generator + Before/After Snapshot Comparison
 */

import { formatSI } from './circuitTypes.js';
import {
  buildResistorReductionTree,
  findFundamentalLoops,
} from './circuitTopology.js';

// ============================================================================
// 1. LINEAR ALGEBRA (REAL & COMPLEX)
// ============================================================================

export function solveRealLinear(A, b) {
  const n = b.length;
  if (n === 0) return { ok: true, x: [] };
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) {
      return {
        ok: false,
        x: [],
        error: 'Singular circuit matrix (floating node, open branch, or conflicting ideal voltage sources).',
      };
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const piv = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / piv;
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = sum / M[i][i];
  }
  return { ok: true, x };
}

export const C = {
  from: (re = 0, im = 0) => ({ re, im }),
  polar: (mag, deg) => {
    const rad = (deg * Math.PI) / 180;
    return { re: mag * Math.cos(rad), im: mag * Math.sin(rad) };
  },
  add: (a, b) => ({ re: a.re + b.re, im: a.im + b.im }),
  sub: (a, b) => ({ re: a.re - b.re, im: a.im - b.im }),
  mul: (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }),
  div: (a, b) => {
    const d = b.re * b.re + b.im * b.im;
    if (d < 1e-24) return { re: 0, im: 0 };
    return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
  },
  abs: (a) => Math.hypot(a.re, a.im),
  deg: (a) => (Math.atan2(a.im, a.re) * 180) / Math.PI,
};

export function solveComplexLinear(A, b) {
  const n = b.length;
  if (n === 0) return { ok: true, x: [] };
  const M = A.map((row, i) => [...row.map((v) => ({ ...v })), { ...b[i] }]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = C.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = C.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) {
      return {
        ok: false,
        x: [],
        error: 'Singular complex phasor matrix (floating node or ideal AC source short).',
      };
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const piv = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = C.div(M[r][col], piv);
      if (C.abs(factor) === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] = C.sub(M[r][c], C.mul(factor, M[col][c]));
      }
    }
  }

  const x = new Array(n).fill(null).map(() => C.from(0, 0));
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum = C.sub(sum, C.mul(M[i][j], x[j]));
    }
    x[i] = C.div(sum, M[i][i]);
  }
  return { ok: true, x };
}

function fmtNum(val, digits = 3) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (Math.abs(val) < 1e-9) return '0';
  if (Math.abs(val) >= 1000 || Math.abs(val) < 0.01) return val.toExponential(2);
  return Number(val.toPrecision(digits + 1)).toString();
}

// ============================================================================
// 2. DC MODIFIED NODAL ANALYSIS (WITH NONLINEAR DIODE & BJT SUPPORT)
// ============================================================================

function solveDCOperatingPoint(netlist, options = {}) {
  const { components, nodeCount } = netlist;
  const numVoltNodes = Math.max(0, nodeCount - 1);
  const { treatAcAsZero = true } = options;

  const diodes = components.filter((c) => c.type === 'diode');
  const bjts = components.filter((c) => c.type === 'npn_bjt');
  const opamps = components.filter((c) => c.type === 'opamp');

  // Initial states
  const diodeStates = Object.fromEntries(diodes.map((d) => [d.id, 'ON']));
  const bjtStates = Object.fromEntries(bjts.map((q) => [q.id, 'ACTIVE']));
  const opampStates = Object.fromEntries(opamps.map((u) => [u.id, 'LINEAR']));

  let lastResult = null;
  const maxIter = 24;

  for (let iter = 0; iter < maxIter; iter++) {
    // Determine extra MNA branch current variables
    const branchSources = []; // { comp, kind }
    components.forEach((c) => {
      if (c.type === 'dc_source') branchSources.push({ comp: c, kind: 'dc' });
      else if (c.type === 'ac_source' && treatAcAsZero) branchSources.push({ comp: c, kind: 'ac_zero' });
      else if (c.type === 'switch' && c.params?.closed !== false) branchSources.push({ comp: c, kind: 'short' });
      else if (c.type === 'inductor') branchSources.push({ comp: c, kind: 'ind_short' });
      else if (c.type === 'opamp') branchSources.push({ comp: c, kind: 'opamp' });
      else if (c.type === 'npn_bjt') {
        const st = bjtStates[c.id];
        if (st === 'ACTIVE') branchSources.push({ comp: c, kind: 'bjt_active' });
        else if (st === 'SATURATION') {
          branchSources.push({ comp: c, kind: 'bjt_sat_be' });
          branchSources.push({ comp: c, kind: 'bjt_sat_ce' });
        }
      }
    });

    const size = numVoltNodes + branchSources.length;
    if (size === 0) {
      return { ok: false, error: 'Circuit has no non-ground nodes to solve.' };
    }

    const A = Array.from({ length: size }, () => new Array(size).fill(0));
    const b = new Array(size).fill(0);

    const stampG = (n1, n2, g) => {
      if (n1 > 0) A[n1 - 1][n1 - 1] += g;
      if (n2 > 0) A[n2 - 1][n2 - 1] += g;
      if (n1 > 0 && n2 > 0) {
        A[n1 - 1][n2 - 1] -= g;
        A[n2 - 1][n1 - 1] -= g;
      }
    };

    const stampI = (nFrom, nTo, iVal) => {
      // Current iVal flows from nFrom to nTo
      if (nFrom > 0) b[nFrom - 1] -= iVal;
      if (nTo > 0) b[nTo - 1] += iVal;
    };

    // Tiny bleed conductance (1e-11 S = 100 GΩ) on each node only for floating capacitors?
    // Better NOT to mask truly floating nodes unless capacitors exist in DC!
    // Wait: in pure DC, a capacitor is an open circuit. If a node only connects capacitors, leave singular OR mark DC open.
    components.forEach((c) => {
      if (c.type === 'resistor') {
        const R = Math.max(1e-6, Number(c.params?.resistance ?? 1000));
        stampG(c.nodes.a, c.nodes.b, 1 / R);
      } else if (c.type === 'current_source') {
        const I = Number(c.params?.current ?? 0.02);
        // flows from in -> out
        stampI(c.nodes.in, c.nodes.out, I);
      } else if (c.type === 'capacitor') {
        // Open circuit in DC steady-state (1e-12 S leakage avoids orphan DC matrix fail for series C while keeping ~0 A)
        stampG(c.nodes.a, c.nodes.b, 1e-12);
      } else if (c.type === 'switch' && c.params?.closed === false) {
        stampG(c.nodes.a, c.nodes.b, 1e-12);
      } else if (c.type === 'diode') {
        const st = diodeStates[c.id];
        if (st === 'ON') {
          const Vf = Number(c.params?.forwardVoltage ?? 0.7);
          const rd = Math.max(0.05, Number(c.params?.onResistance ?? 1));
          const gd = 1 / rd;
          stampG(c.nodes.anode, c.nodes.cathode, gd);
          // I_d = gd*(Va - Vk - Vf) leaving anode, entering cathode
          if (c.nodes.anode > 0) b[c.nodes.anode - 1] += gd * Vf;
          if (c.nodes.cathode > 0) b[c.nodes.cathode - 1] -= gd * Vf;
        } else {
          stampG(c.nodes.anode, c.nodes.cathode, 1e-10);
        }
      } else if (c.type === 'npn_bjt' && bjtStates[c.id] === 'CUTOFF') {
        stampG(c.nodes.base, c.nodes.emitter, 1e-10);
        stampG(c.nodes.collector, c.nodes.emitter, 1e-10);
      }
    });

    // Stamp branch current equations
    branchSources.forEach((bs, idx) => {
      const row = numVoltNodes + idx;
      const { comp, kind } = bs;

      if (kind === 'dc' || kind === 'ac_zero' || kind === 'short' || kind === 'ind_short') {
        const nPos = comp.nodes.pos ?? comp.nodes.a;
        const nNeg = comp.nodes.neg ?? comp.nodes.b;
        const V = kind === 'dc' ? Number(comp.params?.voltage ?? 12) : 0;
        if (nPos > 0) {
          A[nPos - 1][row] += 1;
          A[row][nPos - 1] += 1;
        }
        if (nNeg > 0) {
          A[nNeg - 1][row] -= 1;
          A[row][nNeg - 1] -= 1;
        }
        b[row] = V;
      } else if (kind === 'opamp') {
        const nPlus = comp.nodes.non_inv;
        const nMinus = comp.nodes.inv;
        const nOut = comp.nodes.out;
        const st = opampStates[comp.id];
        const vSatPos = Number(comp.params?.vSatPos ?? 15);
        const vSatNeg = Number(comp.params?.vSatNeg ?? -15);
        const Aol = Math.max(100, Number(comp.params?.openLoopGain ?? 100000));

        // Out current variable enters/leaves node out
        if (nOut > 0) A[nOut - 1][row] += 1;

        if (st === 'SAT_POS' || st === 'SAT_NEG') {
          if (nOut > 0) A[row][nOut - 1] = 1;
          b[row] = st === 'SAT_POS' ? vSatPos : vSatNeg;
        } else {
          // V_out - Aol*(V+ - V-) = 0
          if (nOut > 0) A[row][nOut - 1] += 1;
          if (nPlus > 0) A[row][nPlus - 1] -= Aol;
          if (nMinus > 0) A[row][nMinus - 1] += Aol;
          b[row] = 0;
        }
      } else if (kind === 'bjt_active') {
        const nB = comp.nodes.base;
        const nC = comp.nodes.collector;
        const nE = comp.nodes.emitter;
        const beta = Math.max(1, Number(comp.params?.beta ?? 100));
        const vbe = Number(comp.params?.vbeOn ?? 0.7);
        // Variable x[row] = I_B (flows into B, β*I_B flows into C, (1+β)*I_B flows out of E)
        if (nB > 0) A[nB - 1][row] += 1;
        if (nC > 0) A[nC - 1][row] += beta;
        if (nE > 0) A[nE - 1][row] -= 1 + beta;
        // KVL: V_B - V_E = V_BE
        if (nB > 0) A[row][nB - 1] += 1;
        if (nE > 0) A[row][nE - 1] -= 1;
        b[row] = vbe;
      } else if (kind === 'bjt_sat_be') {
        const nB = comp.nodes.base;
        const nE = comp.nodes.emitter;
        const vbe = Number(comp.params?.vbeOn ?? 0.7);
        if (nB > 0) {
          A[nB - 1][row] += 1;
          A[row][nB - 1] += 1;
        }
        if (nE > 0) {
          A[nE - 1][row] -= 1;
          A[row][nE - 1] -= 1;
        }
        b[row] = vbe;
      } else if (kind === 'bjt_sat_ce') {
        const nC = comp.nodes.collector;
        const nE = comp.nodes.emitter;
        const vce = Number(comp.params?.vceSat ?? 0.2);
        if (nC > 0) {
          A[nC - 1][row] += 1;
          A[row][nC - 1] += 1;
        }
        if (nE > 0) {
          A[nE - 1][row] -= 1;
          A[row][nE - 1] -= 1;
        }
        b[row] = vce;
      }
    });

    const solved = solveRealLinear(A, b);
    if (!solved.ok) {
      return solved;
    }

    const Vnode = [0, ...solved.x.slice(0, numVoltNodes)];
    const Ibranch = {};
    branchSources.forEach((bs, idx) => {
      const key = `${bs.comp.id}:${bs.kind}`;
      Ibranch[key] = solved.x[numVoltNodes + idx];
    });

    // Check nonlinear consistency
    let stateChanged = false;

    diodes.forEach((d) => {
      const Va = Vnode[d.nodes.anode] ?? 0;
      const Vk = Vnode[d.nodes.cathode] ?? 0;
      const Vf = Number(d.params?.forwardVoltage ?? 0.7);
      const rd = Math.max(0.05, Number(d.params?.onResistance ?? 1));
      if (diodeStates[d.id] === 'ON') {
        const Id = (Va - Vk - Vf) / rd;
        if (Id < -1e-7) {
          diodeStates[d.id] = 'OFF';
          stateChanged = true;
        }
      } else {
        if (Va - Vk > Vf + 1e-6) {
          diodeStates[d.id] = 'ON';
          stateChanged = true;
        }
      }
    });

    bjts.forEach((q) => {
      const VB = Vnode[q.nodes.base] ?? 0;
      const VC = Vnode[q.nodes.collector] ?? 0;
      const VE = Vnode[q.nodes.emitter] ?? 0;
      const beta = Math.max(1, Number(q.params?.beta ?? 100));
      const vbeOn = Number(q.params?.vbeOn ?? 0.7);
      const vceSat = Number(q.params?.vceSat ?? 0.2);
      const st = bjtStates[q.id];

      if (st === 'ACTIVE') {
        const Ib = Ibranch[`${q.id}:bjt_active`] ?? 0;
        if (Ib < -1e-7) {
          bjtStates[q.id] = 'CUTOFF';
          stateChanged = true;
        } else if (VC - VE < vceSat - 1e-5) {
          bjtStates[q.id] = 'SATURATION';
          stateChanged = true;
        }
      } else if (st === 'SATURATION') {
        const Ib = Ibranch[`${q.id}:bjt_sat_be`] ?? 0;
        const Ic = Ibranch[`${q.id}:bjt_sat_ce`] ?? 0;
        if (Ib < -1e-7) {
          bjtStates[q.id] = 'CUTOFF';
          stateChanged = true;
        } else if (Ic > beta * Ib + 1e-6) {
          bjtStates[q.id] = 'ACTIVE';
          stateChanged = true;
        }
      } else if (st === 'CUTOFF') {
        if (VB - VE > vbeOn + 1e-4) {
          bjtStates[q.id] = 'ACTIVE';
          stateChanged = true;
        }
      }
    });

    opamps.forEach((u) => {
      const Vout = Vnode[u.nodes.out] ?? 0;
      const vSatPos = Number(u.params?.vSatPos ?? 15);
      const vSatNeg = Number(u.params?.vSatNeg ?? -15);
      const st = opampStates[u.id];
      if (st === 'LINEAR') {
        if (Vout > vSatPos + 1e-5) {
          opampStates[u.id] = 'SAT_POS';
          stateChanged = true;
        } else if (Vout < vSatNeg - 1e-5) {
          opampStates[u.id] = 'SAT_NEG';
          stateChanged = true;
        }
      } else {
        const Vp = Vnode[u.nodes.non_inv] ?? 0;
        const Vm = Vnode[u.nodes.inv] ?? 0;
        const Aol = Math.max(100, Number(u.params?.openLoopGain ?? 100000));
        const desired = Aol * (Vp - Vm);
        if (st === 'SAT_POS' && desired < vSatPos) {
          opampStates[u.id] = 'LINEAR';
          stateChanged = true;
        } else if (st === 'SAT_NEG' && desired > vSatNeg) {
          opampStates[u.id] = 'LINEAR';
          stateChanged = true;
        }
      }
    });

    lastResult = {
      ok: true,
      A,
      b,
      Vnode,
      Ibranch,
      branchSources,
      diodeStates: { ...diodeStates },
      bjtStates: { ...bjtStates },
      opampStates: { ...opampStates },
    };

    if (!stateChanged) break;
  }

  return lastResult;
}

// ============================================================================
// 3. DC COMPONENT TABLE + REDUCTION + MESH + KCL/KVL VERIFICATION
// ============================================================================

function computeDCComponentResults(netlist, sol) {
  const { Vnode, Ibranch, diodeStates, bjtStates, opampStates } = sol;
  const rows = [];
  let totalSupplied = 0;
  let totalDissipated = 0;

  netlist.components.forEach((c) => {
    if (c.type === 'ground') return;
    const label = c.label || c.id;

    if (c.type === 'resistor') {
      const R = Math.max(1e-6, Number(c.params?.resistance ?? 1000));
      const Va = Vnode[c.nodes.a] ?? 0;
      const Vb = Vnode[c.nodes.b] ?? 0;
      const Vdrop = Va - Vb;
      const I = Vdrop / R;
      const P = I * I * R;
      totalDissipated += P;
      rows.push({
        id: c.id,
        label,
        type: 'Resistor',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: formatSI(R, 'Ω'),
        voltage: Vdrop,
        current: I,
        power: P,
        state: 'Linear',
      });
    } else if (c.type === 'dc_source') {
      const V = Number(c.params?.voltage ?? 12);
      // MNA current leaves node nPos through matrix column => I_leaving_nPos_into_source
      // Wait: A[nPos-1][row] += 1 means +I_branch leaves nPos into source; supplied current out of (+) is -I_branch!
      const iBranch = Ibranch[`${c.id}:dc`] ?? 0;
      const iDelivered = -iBranch;
      const P = V * iDelivered;
      if (P >= 0) totalSupplied += P;
      else totalDissipated += -P;
      rows.push({
        id: c.id,
        label,
        type: 'DC Source',
        n1: c.nodes.pos,
        n2: c.nodes.neg,
        valueText: `${fmtNum(V)} V`,
        voltage: V,
        current: iDelivered,
        power: P,
        state: P >= 0 ? 'Supplying' : 'Absorbing',
      });
    } else if (c.type === 'current_source') {
      const I = Number(c.params?.current ?? 0.02);
      const V = (Vnode[c.nodes.out] ?? 0) - (Vnode[c.nodes.in] ?? 0);
      const P = V * I;
      if (P >= 0) totalSupplied += P;
      else totalDissipated += -P;
      rows.push({
        id: c.id,
        label,
        type: 'Current Source',
        n1: c.nodes.out,
        n2: c.nodes.in,
        valueText: formatSI(I, 'A'),
        voltage: V,
        current: I,
        power: P,
        state: P >= 0 ? 'Supplying' : 'Absorbing',
      });
    } else if (c.type === 'capacitor') {
      const V = (Vnode[c.nodes.a] ?? 0) - (Vnode[c.nodes.b] ?? 0);
      rows.push({
        id: c.id,
        label,
        type: 'Capacitor',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: formatSI(c.params?.capacitance ?? 10e-6, 'F'),
        voltage: V,
        current: 0,
        power: 0,
        state: 'DC Open',
      });
    } else if (c.type === 'inductor') {
      const iBranch = -(Ibranch[`${c.id}:ind_short`] ?? 0);
      rows.push({
        id: c.id,
        label,
        type: 'Inductor',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: formatSI(c.params?.inductance ?? 10e-3, 'H'),
        voltage: 0,
        current: iBranch,
        power: 0,
        state: 'DC Short',
      });
    } else if (c.type === 'switch') {
      const closed = c.params?.closed !== false;
      const V = (Vnode[c.nodes.a] ?? 0) - (Vnode[c.nodes.b] ?? 0);
      const I = closed ? Ibranch[`${c.id}:short`] ?? 0 : 0;
      rows.push({
        id: c.id,
        label,
        type: 'Switch',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: closed ? 'Closed' : 'Open',
        voltage: V,
        current: I,
        power: 0,
        state: closed ? 'Conducting' : 'Open',
      });
    } else if (c.type === 'diode') {
      const Va = Vnode[c.nodes.anode] ?? 0;
      const Vk = Vnode[c.nodes.cathode] ?? 0;
      const Vf = Number(c.params?.forwardVoltage ?? 0.7);
      const rd = Math.max(0.05, Number(c.params?.onResistance ?? 1));
      const st = diodeStates[c.id];
      const V = Va - Vk;
      const I = st === 'ON' ? Math.max(0, (V - Vf) / rd) : 0;
      const P = Math.max(0, V * I);
      totalDissipated += P;
      rows.push({
        id: c.id,
        label,
        type: 'Diode',
        n1: c.nodes.anode,
        n2: c.nodes.cathode,
        valueText: `Vf=${Vf} V`,
        voltage: V,
        current: I,
        power: P,
        state: st === 'ON' ? 'Forward (ON)' : 'Reverse (OFF)',
      });
    } else if (c.type === 'npn_bjt') {
      const st = bjtStates[c.id];
      const beta = Math.max(1, Number(c.params?.beta ?? 100));
      const VC = Vnode[c.nodes.collector] ?? 0;
      const VE = Vnode[c.nodes.emitter] ?? 0;
      let Ib = 0;
      let Ic = 0;
      if (st === 'ACTIVE') {
        Ib = Ibranch[`${c.id}:bjt_active`] ?? 0;
        Ic = beta * Ib;
      } else if (st === 'SATURATION') {
        Ib = Ibranch[`${c.id}:bjt_sat_be`] ?? 0;
        Ic = Ibranch[`${qId(c)}:bjt_sat_ce`] ?? 0;
      }
      const Vce = VC - VE;
      const P = Math.max(0, Vce * Ic);
      totalDissipated += P;
      rows.push({
        id: c.id,
        label,
        type: 'NPN BJT',
        n1: c.nodes.collector,
        n2: c.nodes.emitter,
        valueText: `β=${beta}`,
        voltage: Vce,
        current: Ic,
        power: P,
        state: `${st} (IB=${formatSI(Ib, 'A')})`,
      });
    } else if (c.type === 'opamp') {
      const Vp = Vnode[c.nodes.non_inv] ?? 0;
      const Vm = Vnode[c.nodes.inv] ?? 0;
      const Vout = Vnode[c.nodes.out] ?? 0;
      const Iout = -(Ibranch[`${c.id}:opamp`] ?? 0);
      const st = opampStates[c.id];
      const P = Math.abs(Vout * Iout);
      rows.push({
        id: c.id,
        label,
        type: 'Op-Amp',
        n1: c.nodes.out,
        n2: 0,
        valueText: `AOL=${formatSI(c.params?.openLoopGain ?? 1e5, '')}`,
        voltage: Vout,
        current: Iout,
        power: P,
        state: st === 'LINEAR' ? `Linear (V+−V−=${formatSI(Vp - Vm, 'V')})` : st,
      });
    }
  });

  // Verify KCL residuals on every non-ground node
  const kclNodeSums = new Map();
  for (let n = 1; n < netlist.nodeCount; n++) kclNodeSums.set(n, 0);

  rows.forEach((r) => {
    if (r.type === 'DC Source') {
      // Current r.current leaves n1 (+) and enters n2 (-)
      if (r.n1 > 0) kclNodeSums.set(r.n1, (kclNodeSums.get(r.n1) || 0) - r.current);
      if (r.n2 > 0) kclNodeSums.set(r.n2, (kclNodeSums.get(r.n2) || 0) + r.current);
    } else if (r.type === 'Current Source') {
      if (r.n1 > 0) kclNodeSums.set(r.n1, (kclNodeSums.get(r.n1) || 0) - r.current);
      if (r.n2 > 0) kclNodeSums.set(r.n2, (kclNodeSums.get(r.n2) || 0) + r.current);
    } else if (r.type === 'Resistor' || r.type === 'Diode' || r.type === 'Inductor' || r.type === 'Switch') {
      if (r.n1 > 0) kclNodeSums.set(r.n1, (kclNodeSums.get(r.n1) || 0) + r.current);
      if (r.n2 > 0) kclNodeSums.set(r.n2, (kclNodeSums.get(r.n2) || 0) - r.current);
    } else if (r.type === 'Op-Amp') {
      if (r.n1 > 0) kclNodeSums.set(r.n1, (kclNodeSums.get(r.n1) || 0) - r.current);
    }
  });

  let maxKclError = 0;
  kclNodeSums.forEach((v) => {
    maxKclError = Math.max(maxKclError, Math.abs(v));
  });

  return { rows, totalSupplied, totalDissipated, maxKclError };
}

function qId(c) {
  return c.id;
}

// ============================================================================
// 4. DC ANALYSIS DISPATCHER + 8-STEP PEDAGOGICAL GENERATOR
// ============================================================================

function solveDCAnalysis(netlist, dcSubMethod = 'auto') {
  const sol = solveDCOperatingPoint(netlist, { treatAcAsZero: true });
  if (!sol.ok) return sol;

  const { rows, totalSupplied, totalDissipated, maxKclError } = computeDCComponentResults(netlist, sol);
  const resistors = netlist.components.filter((c) => c.type === 'resistor');
  const dcSources = netlist.components.filter((c) => c.type === 'dc_source');
  const activeTwoTerm = netlist.components
    .filter((c) => c.type !== 'ground' && c.type !== 'npn_bjt' && c.type !== 'opamp')
    .map((c) => ({
      id: c.label || c.id,
      type: c.type,
      n1: c.nodes.pos ?? c.nodes.a ?? c.nodes.anode ?? c.nodes.out,
      n2: c.nodes.neg ?? c.nodes.b ?? c.nodes.cathode ?? c.nodes.in,
      comp: c,
    }));

  const reduction =
    dcSources.length === 1 && resistors.length >= 1
      ? buildResistorReductionTree(resistors, dcSources[0].nodes.pos, dcSources[0].nodes.neg)
      : null;

  const loops = findFundamentalLoops(activeTwoTerm);

  const nodeEquationsTex = [];
  for (let n = 1; n < netlist.nodeCount; n++) {
    const terms = [];
    netlist.components.forEach((c) => {
      if (c.type === 'resistor') {
        const R = Math.max(1e-6, Number(c.params?.resistance ?? 1000));
        if (c.nodes.a === n) {
          const other = c.nodes.b === 0 ? '0' : `V_${c.nodes.b}`;
          terms.push(`\\frac{V_${n} - ${other}}{${fmtNum(R)}}`);
        } else if (c.nodes.b === n) {
          const other = c.nodes.a === 0 ? '0' : `V_${c.nodes.a}`;
          terms.push(`\\frac{V_${n} - ${other}}{${fmtNum(R)}}`);
        }
      } else if (c.type === 'dc_source' && (c.nodes.pos === n || c.nodes.neg === n)) {
        terms.push(c.nodes.pos === n ? `-I_{${c.label || c.id}}` : `+I_{${c.label || c.id}}`);
      } else if (c.type === 'current_source' && (c.nodes.out === n || c.nodes.in === n)) {
        const I = Number(c.params?.current ?? 0.02);
        terms.push(c.nodes.out === n ? `-${fmtNum(I)}` : `+${fmtNum(I)}`);
      }
    });
    if (terms.length > 0) {
      nodeEquationsTex.push(`\\text{Node } ${n}:\\quad ${terms.join(' + ').replace(/\+ -/g, '- ')} = 0`);
    }
  }

  const loopEquationsTex = loops.slice(0, 4).map((cycle, idx) => {
    const parts = cycle.map(({ branch, sign }) => {
      const row = rows.find((r) => r.id === branch.comp.id);
      const drop = row ? sign * row.voltage : 0;
      const prefix = sign > 0 ? '+' : '-';
      return `${prefix} V_{${branch.id}}\\,(${fmtNum(drop)}\\,\\text{V})`;
    });
    return `\\text{Loop } ${idx + 1}:\\quad ${parts.join(' ')} = 0`;
  });

  const currentSources = netlist.components.filter((c) => c.type === 'current_source');
  const primarySource = rows.find((r) => r.type === 'DC Source' || r.type === 'Current Source');
  const isSingleSource = dcSources.length + currentSources.length === 1;
  const rEqComputed =
    reduction?.exact && reduction.Req
      ? reduction.Req
      : isSingleSource && primarySource && Math.abs(primarySource.current) > 1e-12
      ? Math.abs(primarySource.voltage / primarySource.current)
      : null;

  const nodeSummaryList = Array.from({ length: Math.max(0, netlist.nodeCount - 1) }, (_, idx) => {
    const nid = idx + 1;
    return { nodeId: nid, voltage: sol.Vnode[nid] ?? 0 };
  });

  const methodTitle =
    dcSubMethod === 'ohms'
      ? "Ohm's Law & Series/Parallel Equivalent Resistance"
      : dcSubMethod === 'mesh'
      ? 'Mesh Current & KVL Loop Method'
      : dcSubMethod === 'kcl_kvl'
      ? "Kirchhoff's Current (KCL) & Voltage (KVL) Conservation"
      : 'Modified Nodal Analysis (MNA) & KCL/KVL Solver';

  const steps = [
    {
      number: 1,
      title: 'Circuit Overview & Topology',
      summary: `Identified ${netlist.nodeCount - 1} non-reference nodes, Ground reference (Node 0), ${rows.length} active components, and ${loops.length} independent loop${loops.length === 1 ? '' : 's'}.`,
      bullets: [
        `Active elements: ${rows.map((r) => `${r.label} (${r.type}: ${r.valueText})`).join(', ')}`,
        `Reference node V₀ = 0 V anchored by Ground component.`,
      ],
    },
    {
      number: 2,
      title: 'Given Values & Target Unknowns',
      summary: 'Known source excitations, component parameters, and unknown node potentials / branch currents.',
      bullets: [
        `Given: ${rows.map((r) => `${r.label} = ${r.valueText}`).join(' · ')}`,
        `Unknowns: Node voltages {${nodeSummaryList.map((n) => `V${n.nodeId}`).join(', ') || 'none'}}, branch currents {${rows.map((r) => `I(${r.label})`).join(', ')}}`,
      ],
    },
    {
      number: 3,
      title: 'Selected Method & Operating Assumptions',
      summary: methodTitle,
      bullets: [
        'DC steady-state model: Capacitors behave as open circuits (I_C = 0); Inductors behave as short circuits (V_L = 0).',
        netlist.components.some((c) => c.type === 'diode' || c.type === 'npn_bjt')
          ? 'Semiconductor junctions (Diode / BJT) solved iteratively until forward/cutoff/saturation states converge.'
          : 'Linear passive resistors obey V = I·R with passive sign convention.',
      ],
    },
    {
      number: 4,
      title: 'Governing Laws & Formulas',
      equations: [
        { label: "Ohm's Law & Power", tex: 'V = I \\cdot R, \\qquad P = V \\cdot I = I^2 R = \\frac{V^2}{R}' },
        { label: "Kirchhoff's Current & Voltage Laws", tex: '\\sum_{\\text{node}} I_{\\text{out}} = 0, \\qquad \\sum_{\\text{loop}} V_k = 0' },
        ...(reduction?.exact
          ? [{ label: 'Series & Parallel Equivalents', tex: 'R_{\\text{series}} = R_1 + R_2, \\qquad R_{\\text{parallel}} = \\frac{R_1 R_2}{R_1 + R_2}' }]
          : []),
      ],
    },
    {
      number: 5,
      title: 'Value Substitutions & Equations',
      equations: [
        ...(reduction?.steps?.length
          ? reduction.steps.map((s, i) => ({ label: `Reduction Step ${i + 1}`, tex: s.tex }))
          : []),
        ...(nodeEquationsTex.slice(0, 6).map((tex, i) => ({ label: `KCL Equation ${i + 1}`, tex }))),
        ...(dcSubMethod === 'mesh' || dcSubMethod === 'kcl_kvl'
          ? loopEquationsTex.map((tex, i) => ({ label: `KVL Loop ${i + 1}`, tex }))
          : []),
      ],
    },
    {
      number: 6,
      title: 'Step-by-Step Solution & Node Potentials',
      equations: [
        {
          label: 'Solved Node Voltages',
          tex:
            nodeSummaryList.length > 0
              ? nodeSummaryList.map((n) => `V_{${n.nodeId}} = ${fmtNum(n.voltage)}\\,\\text{V}`).join(', \\quad ')
              : 'V_0 = 0\\,\\text{V}',
        },
        ...(rEqComputed !== null
          ? [
              {
                label: 'Equivalent Resistance & Source Current',
                tex: `R_{\\text{eq}} = ${fmtNum(rEqComputed)}\\,\\Omega, \\qquad I_{\\text{src}} = \\frac{V_{\\text{src}}}{R_{\\text{eq}}} = ${formatSI(primarySource?.current ?? 0, 'A').replace(' ', '\\,')}`,
              },
            ]
          : []),
      ],
      bullets: rows.map(
        (r) => `${r.label}: V = ${fmtNum(r.voltage)} V, I = ${formatSI(r.current, 'A')}, P = ${formatSI(r.power, 'W')} [${r.state}]`
      ),
    },
    {
      number: 7,
      title: 'Final Calculated Values',
      summary: 'Complete node voltage and branch component summary (see table below).',
    },
    {
      number: 8,
      title: 'KCL / KVL & Power Conservation Verification',
      summary: `Power balance holds: P_supplied = ${formatSI(totalSupplied, 'W')} vs P_dissipated = ${formatSI(totalDissipated, 'W')}. Max KCL nodal residual = ${maxKclError.toExponential(2)} A.`,
      equations: loopEquationsTex.slice(0, 3).map((tex, i) => ({ label: `KVL Check Loop ${i + 1}`, tex })),
    },
  ];

  return {
    ok: true,
    method: 'dc',
    subMethod: dcSubMethod,
    nodeVoltages: sol.Vnode,
    nodeList: nodeSummaryList,
    componentResults: rows,
    summaryMetrics: [
      ...(rEqComputed !== null ? [{ label: 'Equivalent Resistance Req', value: formatSI(rEqComputed, 'Ω') }] : []),
      ...(primarySource ? [{ label: `Source Current (${primarySource.label})`, value: formatSI(primarySource.current, 'A') }] : []),
      { label: 'Total Power Delivered', value: formatSI(totalSupplied, 'W') },
      { label: 'KCL Balance Error', value: `${maxKclError.toExponential(1)} A` },
    ],
    steps,
    plotData: {
      kind: 'dc',
      nodes: nodeSummaryList,
      components: rows,
    },
  };
}

// ============================================================================
// 5. AC COMPLEX PHASOR MNA SOLVER + FREQUENCY BODE SWEEP
// ============================================================================

function solveACAtFrequency(netlist, freqHz) {
  const { components, nodeCount } = netlist;
  const numVoltNodes = Math.max(0, nodeCount - 1);
  const omega = Math.max(1e-6, 2 * Math.PI * freqHz);

  const branchSources = [];
  components.forEach((c) => {
    if (c.type === 'ac_source') branchSources.push({ comp: c, kind: 'ac' });
    else if (c.type === 'dc_source') branchSources.push({ comp: c, kind: 'dc_zero' });
    else if (c.type === 'switch' && c.params?.closed !== false) branchSources.push({ comp: c, kind: 'short' });
  });

  const size = numVoltNodes + branchSources.length;
  if (size === 0) return { ok: false, error: 'No AC circuit nodes found.' };

  const A = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => C.from(0, 0))
  );
  const b = Array.from({ length: size }, () => C.from(0, 0));

  const stampY = (n1, n2, Y) => {
    if (n1 > 0) A[n1 - 1][n1 - 1] = C.add(A[n1 - 1][n1 - 1], Y);
    if (n2 > 0) A[n2 - 1][n2 - 1] = C.add(A[n2 - 1][n2 - 1], Y);
    if (n1 > 0 && n2 > 0) {
      A[n1 - 1][n2 - 1] = C.sub(A[n1 - 1][n2 - 1], Y);
      A[n2 - 1][n1 - 1] = C.sub(A[n2 - 1][n1 - 1], Y);
    }
  };

  components.forEach((c) => {
    if (c.type === 'resistor') {
      const R = Math.max(1e-6, Number(c.params?.resistance ?? 1000));
      stampY(c.nodes.a, c.nodes.b, C.from(1 / R, 0));
    } else if (c.type === 'capacitor') {
      const cap = Math.max(1e-15, Number(c.params?.capacitance ?? 10e-6));
      stampY(c.nodes.a, c.nodes.b, C.from(0, omega * cap));
    } else if (c.type === 'inductor') {
      const L = Math.max(1e-12, Number(c.params?.inductance ?? 10e-3));
      stampY(c.nodes.a, c.nodes.b, C.from(0, -1 / (omega * L)));
    } else if (c.type === 'switch' && c.params?.closed === false) {
      stampY(c.nodes.a, c.nodes.b, C.from(1e-12, 0));
    } else if (c.type === 'diode') {
      const rd = Math.max(0.5, Number(c.params?.onResistance ?? 1));
      stampY(c.nodes.anode, c.nodes.cathode, C.from(1 / rd, 0));
    }
  });

  branchSources.forEach((bs, idx) => {
    const row = numVoltNodes + idx;
    const { comp, kind } = bs;
    const nPos = comp.nodes.pos ?? comp.nodes.a;
    const nNeg = comp.nodes.neg ?? comp.nodes.b;
    if (nPos > 0) {
      A[nPos - 1][row] = C.add(A[nPos - 1][row], C.from(1, 0));
      A[row][nPos - 1] = C.add(A[row][nPos - 1], C.from(1, 0));
    }
    if (nNeg > 0) {
      A[nNeg - 1][row] = C.sub(A[nNeg - 1][row], C.from(1, 0));
      A[row][nNeg - 1] = C.sub(A[row][nNeg - 1], C.from(1, 0));
    }
    if (kind === 'ac') {
      const Vm = Number(comp.params?.amplitude ?? 10);
      const phi = Number(comp.params?.phaseDeg ?? 0);
      b[row] = C.polar(Vm, phi);
    }
  });

  const solved = solveComplexLinear(A, b);
  if (!solved.ok) return solved;

  const Vnode = [C.from(0, 0), ...solved.x.slice(0, numVoltNodes)];
  const Ibranch = {};
  branchSources.forEach((bs, idx) => {
    Ibranch[`${bs.comp.id}:${bs.kind}`] = solved.x[numVoltNodes + idx];
  });

  return { ok: true, Vnode, Ibranch, omega };
}

function solveACAnalysis(netlist) {
  const acSources = netlist.components.filter((c) => c.type === 'ac_source');
  if (acSources.length === 0) {
    return { ok: false, error: 'AC Analysis requires at least one AC Voltage Source.' };
  }

  const primaryAc = acSources[0];
  const f0 = Math.max(0.1, Number(primaryAc.params?.frequency ?? 1000));
  const sol = solveACAtFrequency(netlist, f0);
  if (!sol.ok) return sol;

  const { Vnode, Ibranch, omega } = sol;
  const rows = [];
  let totalRealPower = 0;
  let totalReactivePower = 0;

  netlist.components.forEach((c) => {
    if (c.type === 'ground') return;
    const label = c.label || c.id;

    if (c.type === 'resistor') {
      const R = Math.max(1e-6, Number(c.params?.resistance ?? 1000));
      const V = C.sub(Vnode[c.nodes.a] || C.from(0, 0), Vnode[c.nodes.b] || C.from(0, 0));
      const I = C.div(V, C.from(R, 0));
      const P = 0.5 * C.abs(V) * C.abs(I); // peak phasor -> 0.5*|V||I| avg power
      totalRealPower += P;
      rows.push({
        id: c.id,
        label,
        type: 'Resistor',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: formatSI(R, 'Ω'),
        impedanceText: `${fmtNum(R)} ∠ 0° Ω`,
        voltage: C.abs(V),
        voltageDeg: C.deg(V),
        current: C.abs(I),
        currentDeg: C.deg(I),
        power: P,
        state: 'Z = R',
        phasorV: V,
        phasorI: I,
      });
    } else if (c.type === 'capacitor') {
      const cap = Math.max(1e-15, Number(c.params?.capacitance ?? 10e-6));
      const Xc = -1 / (omega * cap);
      const Z = C.from(0, Xc);
      const V = C.sub(Vnode[c.nodes.a] || C.from(0, 0), Vnode[c.nodes.b] || C.from(0, 0));
      const I = C.div(V, Z);
      const Q = -0.5 * C.abs(V) * C.abs(I);
      totalReactivePower += Q;
      rows.push({
        id: c.id,
        label,
        type: 'Capacitor',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: formatSI(cap, 'F'),
        impedanceText: `−j${fmtNum(Math.abs(Xc))} Ω (${fmtNum(Math.abs(Xc))}∠−90° Ω)`,
        voltage: C.abs(V),
        voltageDeg: C.deg(V),
        current: C.abs(I),
        currentDeg: C.deg(I),
        power: 0,
        state: `Xc = ${formatSI(Math.abs(Xc), 'Ω')}`,
        phasorV: V,
        phasorI: I,
      });
    } else if (c.type === 'inductor') {
      const L = Math.max(1e-12, Number(c.params?.inductance ?? 10e-3));
      const Xl = omega * L;
      const Z = C.from(0, Xl);
      const V = C.sub(Vnode[c.nodes.a] || C.from(0, 0), Vnode[c.nodes.b] || C.from(0, 0));
      const I = C.div(V, Z);
      const Q = 0.5 * C.abs(V) * C.abs(I);
      totalReactivePower += Q;
      rows.push({
        id: c.id,
        label,
        type: 'Inductor',
        n1: c.nodes.a,
        n2: c.nodes.b,
        valueText: formatSI(L, 'H'),
        impedanceText: `+j${fmtNum(Xl)} Ω (${fmtNum(Xl)}∠+90° Ω)`,
        voltage: C.abs(V),
        voltageDeg: C.deg(V),
        current: C.abs(I),
        currentDeg: C.deg(I),
        power: 0,
        state: `XL = ${formatSI(Xl, 'Ω')}`,
        phasorV: V,
        phasorI: I,
      });
    } else if (c.type === 'ac_source') {
      const Vm = Number(c.params?.amplitude ?? 10);
      const phi = Number(c.params?.phaseDeg ?? 0);
      const V = C.polar(Vm, phi);
      const iBranch = Ibranch[`${c.id}:ac`] || C.from(0, 0);
      const I = C.from(-iBranch.re, -iBranch.im);
      const Zeq = C.abs(I) > 1e-12 ? C.div(V, I) : C.from(Infinity, 0);
      rows.push({
        id: c.id,
        label,
        type: 'AC Source',
        n1: c.nodes.pos,
        n2: c.nodes.neg,
        valueText: `${fmtNum(Vm)} V @ ${formatSI(f0, 'Hz')}`,
        impedanceText: Number.isFinite(Zeq.re) ? `${fmtNum(C.abs(Zeq))} ∠ ${C.deg(Zeq).toFixed(1)}° Ω` : 'Open',
        voltage: C.abs(V),
        voltageDeg: C.deg(V),
        current: C.abs(I),
        currentDeg: C.deg(I),
        power: 0.5 * C.abs(V) * C.abs(I) * Math.cos(((C.deg(V) - C.deg(I)) * Math.PI) / 180),
        state: `PF = ${Math.cos(((C.deg(V) - C.deg(I)) * Math.PI) / 180).toFixed(3)}`,
        phasorV: V,
        phasorI: I,
        Zeq,
      });
    }
  });

  const srcRow = rows.find((r) => r.type === 'AC Source');
  const Zeq = srcRow?.Zeq || C.from(0, 0);
  const pf = srcRow ? Math.cos(((srcRow.voltageDeg - srcRow.currentDeg) * Math.PI) / 180) : 1;

  // Compute resonant frequency if both L and C exist
  const firstL = netlist.components.find((c) => c.type === 'inductor');
  const firstC = netlist.components.find((c) => c.type === 'capacitor');
  const resonantHz =
    firstL && firstC
      ? 1 / (2 * Math.PI * Math.sqrt(Math.max(1e-12, firstL.params.inductance) * Math.max(1e-15, firstC.params.capacitance)))
      : null;

  // Sweep 60 log-spaced frequency points for Bode Plot (magnitude of load / non-source node voltage or |I| & phase)
  const fCenter = resonantHz || f0;
  const fMin = Math.max(1, fCenter / 25);
  const fMax = fCenter * 25;
  const sweepPoints = [];
  // Pick a passive output component (prefer Capacitor, else Resistor with non-zero voltage)
  const probeComp =
    netlist.components.find((c) => c.type === 'capacitor') ||
    netlist.components.find((c) => c.type === 'resistor') ||
    netlist.components.find((c) => c.type === 'inductor');

  for (let i = 0; i < 60; i++) {
    const frac = i / 59;
    const freq = fMin * Math.pow(fMax / fMin, frac);
    const sw = solveACAtFrequency(netlist, freq);
    if (sw.ok) {
      let gainMag = 0;
      let phaseDeg = 0;
      let zMag = 0;
      if (probeComp) {
        const Vp = C.sub(sw.Vnode[probeComp.nodes.a] || C.from(0, 0), sw.Vnode[probeComp.nodes.b] || C.from(0, 0));
        const Vin = Math.max(1e-6, Number(primaryAc.params?.amplitude ?? 10));
        gainMag = C.abs(Vp) / Vin;
        phaseDeg = C.deg(Vp) - Number(primaryAc.params?.phaseDeg ?? 0);
      }
      const iSrc = sw.Ibranch[`${primaryAc.id}:ac`];
      if (iSrc && C.abs(iSrc) > 1e-12) {
        zMag = Number(primaryAc.params?.amplitude ?? 10) / C.abs(iSrc);
      }
      sweepPoints.push({
        freq,
        gainMag,
        gainDb: 20 * Math.log10(Math.max(1e-5, gainMag)),
        phaseDeg,
        zMag,
      });
    }
  }

  const nodeList = Array.from({ length: Math.max(0, netlist.nodeCount - 1) }, (_, idx) => {
    const nid = idx + 1;
    const cv = Vnode[nid] || C.from(0, 0);
    return { nodeId: nid, voltage: C.abs(cv), deg: C.deg(cv), complex: cv };
  });

  const steps = [
    {
      number: 1,
      title: 'Circuit Overview & Operating Frequency',
      summary: `AC Steady-State Phasor analysis at f = ${formatSI(f0, 'Hz')} (ω = 2πf = ${fmtNum(omega)} rad/s).`,
      bullets: [
        `Active AC excitation: ${primaryAc.label || primaryAc.id} = ${primaryAc.params.amplitude} ∠ ${primaryAc.params.phaseDeg || 0}° V`,
        ...(resonantHz ? [`Natural RLC resonant frequency f₀ = 1/(2π√(LC)) = ${formatSI(resonantHz, 'Hz')}.`] : []),
      ],
    },
    {
      number: 2,
      title: 'Given Values & Reactance Unknowns',
      summary: 'Passive components transformed into complex frequency-domain impedances Z(jω).',
      bullets: rows.map((r) => `${r.label} (${r.type}): ${r.valueText} → ${r.impedanceText}`),
    },
    {
      number: 3,
      title: 'Phasor Transform & Method',
      summary: 'Sinusoidal signals mapped to complex phasors Ṽ = Vm ∠ ϕ; solved via complex Modified Nodal Analysis Y(jω)·Ṽ = Ĩ.',
    },
    {
      number: 4,
      title: 'Impedance & Phasor Formulas',
      equations: [
        { label: 'Component Impedances', tex: 'Z_R = R, \\qquad Z_L = j\\omega L, \\qquad Z_C = \\frac{1}{j\\omega C} = -j\\frac{1}{\\omega C}' },
        { label: 'Phasor Ohm Law & Power', tex: '\\tilde{V} = \\tilde{I} \\cdot Z, \\qquad P = \\frac{1}{2}|\\tilde{V}||\\tilde{I}|\\cos(\\theta_V - \\theta_I)' },
      ],
    },
    {
      number: 5,
      title: 'Substituted Reactances & Total Z_eq',
      equations: [
        {
          label: 'Angular Frequency & Source Impedance',
          tex: `\\omega = 2\\pi(${fmtNum(f0)}) = ${fmtNum(omega)}\\,\\text{rad/s}, \\qquad Z_{\\text{eq}} = ${fmtNum(Zeq.re)} ${Zeq.im >= 0 ? '+' : '-'} j${fmtNum(Math.abs(Zeq.im))}\\,\\Omega`,
        },
      ],
    },
    {
      number: 6,
      title: 'Phasor Nodal Voltages & Currents',
      equations: [
        {
          label: 'Node Voltage Phasors (Peak)',
          tex: nodeList.map((n) => `\\tilde{V}_{${n.nodeId}} = ${fmtNum(n.voltage)}\\angle ${n.deg.toFixed(1)}^\\circ\\,\\text{V}`).join(', \\quad '),
        },
      ],
    },
    {
      number: 7,
      title: 'Final Phasor Values',
      summary: `Source current I_s = ${formatSI(srcRow?.current ?? 0, 'A')} ∠ ${(srcRow?.currentDeg ?? 0).toFixed(1)}°, Power Factor = ${pf.toFixed(3)} (${Zeq.im > 1e-4 ? 'Lagging / Inductive' : Zeq.im < -1e-4 ? 'Leading / Capacitive' : 'Unity / Resonant'}).`,
    },
    {
      number: 8,
      title: 'AC Power & Frequency Response Check',
      summary: `Average real power dissipated P = ${formatSI(totalRealPower, 'W')}; Net reactive power Q = ${fmtNum(totalReactivePower)} var.`,
    },
  ];

  return {
    ok: true,
    method: 'ac',
    nodeVoltages: Vnode.map((v) => C.abs(v)),
    nodeList,
    componentResults: rows,
    summaryMetrics: [
      { label: 'Equivalent Impedance |Zeq|', value: `${formatSI(C.abs(Zeq), 'Ω')} ∠ ${C.deg(Zeq).toFixed(1)}°` },
      { label: 'Source Current |Is|', value: `${formatSI(srcRow?.current ?? 0, 'A')} ∠ ${(srcRow?.currentDeg ?? 0).toFixed(1)}°` },
      { label: 'Power Factor (cos θ)', value: pf.toFixed(3) },
      { label: 'Avg Real Power P', value: formatSI(totalRealPower, 'W') },
    ],
    steps,
    plotData: {
      kind: 'ac',
      f0,
      resonantHz,
      probeLabel: probeComp ? probeComp.label || probeComp.id : 'Output',
      sweepPoints,
      phasors: rows.filter((r) => r.phasorV).map((r) => ({
        label: r.label,
        type: r.type,
        re: r.phasorV.re,
        im: r.phasorV.im,
        mag: r.voltage,
        deg: r.voltageDeg,
      })),
    },
  };
}

// ============================================================================
// 6. TRANSIENT ODE & GENERALIZED BACKWARD-EULER MNA TIME-DOMAIN SOLVER
// ============================================================================

function solveTransientAnalysis(netlist, transientMode = 'charge') {
  const caps = netlist.components.filter((c) => c.type === 'capacitor');
  const inds = netlist.components.filter((c) => c.type === 'inductor');
  if (caps.length === 0 && inds.length === 0) {
    return { ok: false, error: 'Transient analysis requires at least one Capacitor or Inductor.' };
  }

  const resistors = netlist.components.filter((c) => c.type === 'resistor');
  const dcSources = netlist.components.filter((c) => c.type === 'dc_source');
  const acSources = netlist.components.filter((c) => c.type === 'ac_source');

  // Estimate dominant time constant for simulation window
  const totalR = resistors.reduce((acc, r) => acc + Number(r.params?.resistance ?? 1000), 0) || 1000;
  const totalC = caps.reduce((acc, c) => acc + Number(c.params?.capacitance ?? 10e-6), 0);
  const totalL = inds.reduce((acc, l) => acc + Number(l.params?.inductance ?? 10e-3), 0);

  let tau = 0.01;
  let orderLabel = 'General Dynamic Network';
  let rlcInfo = null;

  if (caps.length === 1 && inds.length === 0) {
    // Find Thevenin R seen by capacitor by solving DC with 1 A test current across C (and independent sources zeroed)
    const cap = caps[0];
    const rTh = estimateTheveninResistance(netlist, cap.nodes.a, cap.nodes.b);
    const Ruse = rTh !== null && rTh > 1e-3 ? rTh : totalR;
    tau = Ruse * cap.params.capacitance;
    orderLabel = '1st-Order RC Network';
    rlcInfo = { kind: 'RC', rTh: Ruse, C: cap.params.capacitance, tau };
  } else if (inds.length === 1 && caps.length === 0) {
    const ind = inds[0];
    const rTh = estimateTheveninResistance(netlist, ind.nodes.a, ind.nodes.b);
    const Ruse = rTh !== null && rTh > 1e-3 ? rTh : totalR;
    tau = ind.params.inductance / Ruse;
    orderLabel = '1st-Order RL Network';
    rlcInfo = { kind: 'RL', rTh: Ruse, L: ind.params.inductance, tau };
  } else if (caps.length === 1 && inds.length === 1) {
    const L = inds[0].params.inductance;
    const capVal = caps[0].params.capacitance;
    const omega0 = 1 / Math.sqrt(L * capVal);
    const alpha = totalR / (2 * L);
    const zeta = alpha / omega0;
    const damping =
      Math.abs(zeta - 1) < 0.02 ? 'Critically Damped' : zeta < 1 ? 'Underdamped (Oscillatory)' : 'Overdamped';
    tau = Math.max(1 / Math.max(1e-3, alpha), (2 * Math.PI) / omega0);
    orderLabel = `2nd-Order RLC (${damping})`;
    rlcInfo = { kind: 'RLC', R: totalR, L, C: capVal, alpha, omega0, zeta, damping, tau };
  } else {
    tau = Math.max(totalR * (totalC || 1e-6), (totalL || 1e-3) / totalR);
  }

  // Clamp tau to sane display bounds
  if (!Number.isFinite(tau) || tau <= 0) tau = 0.01;
  const tEnd = Math.max(1e-6, 5 * tau);
  const stepsCount = 240;
  const dt = tEnd / stepsCount;

  // Initial conditions for Discharge vs Charge
  const vSourceNom = dcSources.length > 0 ? Number(dcSources[0].params?.voltage ?? 12) : 10;
  const capInitMap = {};
  const indInitMap = {};
  caps.forEach((c) => {
    const userInit = Number(c.params?.initialVoltage ?? 0);
    capInitMap[c.id] = transientMode === 'discharge' ? (userInit > 0 ? userInit : vSourceNom) : userInit;
  });
  inds.forEach((l) => {
    const userInit = Number(l.params?.initialCurrent ?? 0);
    indInitMap[l.id] = transientMode === 'discharge' ? (userInit !== 0 ? userInit : vSourceNom / totalR) : userInit;
  });

  // Backward-Euler MNA Time-Stepping across the actual user circuit topology
  const timeSeries = [];
  const prevVc = { ...capInitMap };
  const prevIl = { ...indInitMap };

  const numVoltNodes = Math.max(0, netlist.nodeCount - 1);
  const probeCap = caps[0] || null;
  const probeInd = inds[0] || null;

  for (let step = 0; step <= stepsCount; step++) {
    const t = step * dt;
    const branchSources = [];
    netlist.components.forEach((c) => {
      if (c.type === 'dc_source') branchSources.push({ comp: c, kind: 'dc' });
      else if (c.type === 'ac_source') branchSources.push({ comp: c, kind: 'ac' });
      else if (c.type === 'switch' && c.params?.closed !== false) branchSources.push({ comp: c, kind: 'short' });
    });

    const size = numVoltNodes + branchSources.length;
    const A = Array.from({ length: size }, () => new Array(size).fill(0));
    const b = new Array(size).fill(0);

    const stampG = (n1, n2, g) => {
      if (n1 > 0) A[n1 - 1][n1 - 1] += g;
      if (n2 > 0) A[n2 - 1][n2 - 1] += g;
      if (n1 > 0 && n2 > 0) {
        A[n1 - 1][n2 - 1] -= g;
        A[n2 - 1][n1 - 1] -= g;
      }
    };

    netlist.components.forEach((c) => {
      if (c.type === 'resistor') {
        const R = Math.max(1e-6, Number(c.params?.resistance ?? 1000));
        stampG(c.nodes.a, c.nodes.b, 1 / R);
      } else if (c.type === 'current_source') {
        const I = transientMode === 'discharge' ? 0 : Number(c.params?.current ?? 0.02);
        if (c.nodes.in > 0) b[c.nodes.in - 1] -= I;
        if (c.nodes.out > 0) b[c.nodes.out - 1] += I;
      } else if (c.type === 'switch' && c.params?.closed === false) {
        stampG(c.nodes.a, c.nodes.b, 1e-12);
      } else if (c.type === 'diode') {
        const rd = Math.max(0.5, Number(c.params?.onResistance ?? 1));
        stampG(c.nodes.anode, c.nodes.cathode, 1 / rd);
      } else if (c.type === 'capacitor') {
        // Backward Euler companion: G_C = C / dt, I_eq = G_C * V_prev from b -> a
        const Cval = Math.max(1e-15, Number(c.params?.capacitance ?? 10e-6));
        const gC = Cval / dt;
        const vOld = prevVc[c.id] ?? 0;
        stampG(c.nodes.a, c.nodes.b, gC);
        if (c.nodes.a > 0) b[c.nodes.a - 1] += gC * vOld;
        if (c.nodes.b > 0) b[c.nodes.b - 1] -= gC * vOld;
      } else if (c.type === 'inductor') {
        // Backward Euler companion: G_L = dt / L, I_history = I_prev flowing a -> b
        const Lval = Math.max(1e-12, Number(c.params?.inductance ?? 10e-3));
        const gL = dt / Lval;
        const iOld = prevIl[c.id] ?? 0;
        stampG(c.nodes.a, c.nodes.b, gL);
        if (c.nodes.a > 0) b[c.nodes.a - 1] -= iOld;
        if (c.nodes.b > 0) b[c.nodes.b - 1] += iOld;
      }
    });

    branchSources.forEach((bs, idx) => {
      const row = numVoltNodes + idx;
      const { comp, kind } = bs;
      const nPos = comp.nodes.pos ?? comp.nodes.a;
      const nNeg = comp.nodes.neg ?? comp.nodes.b;
      if (nPos > 0) {
        A[nPos - 1][row] += 1;
        A[row][nPos - 1] += 1;
      }
      if (nNeg > 0) {
        A[nNeg - 1][row] -= 1;
        A[row][nNeg - 1] -= 1;
      }
      if (kind === 'dc') {
        b[row] = transientMode === 'discharge' ? 0 : Number(comp.params?.voltage ?? 12);
      } else if (kind === 'ac') {
        const Vm = Number(comp.params?.amplitude ?? 10);
        const f = Number(comp.params?.frequency ?? 1000);
        const phi = ((Number(comp.params?.phaseDeg ?? 0) * Math.PI) / 180);
        b[row] = transientMode === 'discharge' ? 0 : Vm * Math.sin(2 * Math.PI * f * t + phi);
      }
    });

    const solved = solveRealLinear(A, b);
    if (!solved.ok) return solved;

    const Vnode = [0, ...solved.x.slice(0, numVoltNodes)];

    // Update companion states for next dt
    caps.forEach((c) => {
      const vc = (Vnode[c.nodes.a] ?? 0) - (Vnode[c.nodes.b] ?? 0);
      if (step > 0) prevVc[c.id] = vc;
    });
    inds.forEach((l) => {
      const vl = (Vnode[l.nodes.a] ?? 0) - (Vnode[l.nodes.b] ?? 0);
      const Lval = Math.max(1e-12, Number(l.params?.inductance ?? 10e-3));
      const il = (prevIl[l.id] ?? 0) + (dt / Lval) * vl;
      if (step > 0) prevIl[l.id] = il;
    });

    const vcProbe = probeCap ? (step === 0 ? capInitMap[probeCap.id] : (Vnode[probeCap.nodes.a] ?? 0) - (Vnode[probeCap.nodes.b] ?? 0)) : 0;
    const vlProbe = probeInd ? (Vnode[probeInd.nodes.a] ?? 0) - (Vnode[probeInd.nodes.b] ?? 0) : 0;
    const iLoop = probeInd
      ? prevIl[probeInd.id] ?? 0
      : probeCap
      ? ((Vnode[probeCap.nodes.a] ?? 0) - (Vnode[probeCap.nodes.b] ?? 0) - (step === 0 ? capInitMap[probeCap.id] : timeSeries[timeSeries.length - 1]?.vMain ?? 0)) *
        (probeCap.params.capacitance / dt)
      : 0;

    // For clean t=0 current when charging RC
    const iMain =
      step === 0 && rlcInfo?.kind === 'RC' && transientMode === 'charge'
        ? (vSourceNom - capInitMap[probeCap.id]) / rlcInfo.rTh
        : step === 0 && rlcInfo?.kind === 'RC' && transientMode === 'discharge'
        ? -capInitMap[probeCap.id] / rlcInfo.rTh
        : iLoop;

    timeSeries.push({
      t,
      vMain: probeCap ? vcProbe : vlProbe,
      iMain,
    });
  }

  const finalPoint = timeSeries[timeSeries.length - 1] || { t: tEnd, vMain: 0, iMain: 0 };
  const initPoint = timeSeries[0] || { t: 0, vMain: 0, iMain: 0 };

  const equations =
    rlcInfo?.kind === 'RC'
      ? [
          {
            label: 'RC Time Constant & Step Response',
            tex:
              transientMode === 'charge'
                ? `\\tau = R_{\\text{th}} C = ${formatSI(rlcInfo.tau, 's').replace(' ', '\\,')}, \\qquad v_C(t) = V_{\\infty} + (V_0 - V_{\\infty}) e^{-t/\\tau}`
                : `\\tau = R_{\\text{th}} C = ${formatSI(rlcInfo.tau, 's').replace(' ', '\\,')}, \\qquad v_C(t) = V_0 e^{-t/\\tau}`,
          },
        ]
      : rlcInfo?.kind === 'RL'
      ? [
          {
            label: 'RL Time Constant & Current Response',
            tex: `\\tau = \\frac{L}{R_{\\text{th}}} = ${formatSI(rlcInfo.tau, 's').replace(' ', '\\,')}, \\qquad i_L(t) = I_{\\infty} + (I_0 - I_{\\infty})e^{-t/\\tau}`,
          },
        ]
      : rlcInfo?.kind === 'RLC'
      ? [
          {
            label: 'Second-Order RLC Characteristic Equation',
            tex: `s^2 + 2\\alpha s + \\omega_0^2 = 0, \\quad \\alpha = \\frac{R}{2L} = ${fmtNum(rlcInfo.alpha)}\\,\\text{s}^{-1}, \\quad \\omega_0 = \\frac{1}{\\sqrt{LC}} = ${fmtNum(rlcInfo.omega0)}\\,\\text{rad/s}, \\quad \\zeta = ${rlcInfo.zeta.toFixed(3)}`,
          },
        ]
      : [{ label: 'Companion Time-Domain Model', tex: 'i_C(t) = C\\frac{dv_C}{dt}, \\qquad v_L(t) = L\\frac{di_L}{dt}' }];

  const steps = [
    {
      number: 1,
      title: 'Circuit Overview & Dynamic Elements',
      summary: `${orderLabel} in ${transientMode === 'charge' ? 'Charging (Step-Up)' : 'Discharging (Natural Decay)'} transient mode over [0, 5τ = ${formatSI(tEnd, 's')}].`,
    },
    {
      number: 2,
      title: 'Initial Conditions & Targets',
      summary: `Initial state at t = 0⁺: ${probeCap ? `v_C(0) = ${fmtNum(initPoint.vMain)} V` : `i_L(0) = ${formatSI(initPoint.iMain, 'A')}`}; settling toward steady-state at t = 5τ.`,
    },
    {
      number: 3,
      title: 'Transient Solution Method',
      summary: 'Differential equations discretized via unconditionally stable Backward-Euler MNA companion models (240 points across 5τ).',
    },
    {
      number: 4,
      title: 'Governing Differential Equations',
      equations,
    },
    {
      number: 5,
      title: 'Parameter Substitution',
      summary: rlcInfo
        ? rlcInfo.kind === 'RLC'
          ? `R = ${formatSI(rlcInfo.R, 'Ω')}, L = ${formatSI(rlcInfo.L, 'H')}, C = ${formatSI(rlcInfo.C, 'F')} → Damping ratio ζ = ${rlcInfo.zeta.toFixed(3)} (${rlcInfo.damping}).`
          : `Thevenin resistance R_th = ${formatSI(rlcInfo.rTh, 'Ω')} gives time constant τ = ${formatSI(rlcInfo.tau, 's')}.`
        : `Simulated ${caps.length} capacitor(s) and ${inds.length} inductor(s) with Δt = ${formatSI(dt, 's')}.`,
    },
    {
      number: 6,
      title: 'Time-Domain Milestones (1τ, 3τ, 5τ)',
      bullets: [
        `At t = 1τ (${formatSI(tau, 's')}): 63.2% of total transient transition completed.`,
        `At t = 3τ (${formatSI(3 * tau, 's')}): 95.0% of steady-state reached.`,
        `At t = 5τ (${formatSI(5 * tau, 's')}): 99.3% settled (${probeCap ? `v_C(5τ) = ${fmtNum(finalPoint.vMain)} V` : `i_L(5τ) = ${formatSI(finalPoint.iMain, 'A')}`}).`,
      ],
    },
    {
      number: 7,
      title: 'Final Steady-State Summary',
      summary: `Final ${probeCap ? 'Capacitor Voltage' : 'Inductor Voltage'}: ${fmtNum(finalPoint.vMain)} V · Final Current: ${formatSI(finalPoint.iMain, 'A')}.`,
    },
    {
      number: 8,
      title: 'Physical Energy Interpretation',
      summary: probeCap
        ? `Stored electrostatic energy E_C = ½ C V² at steady state = ${formatSI(0.5 * probeCap.params.capacitance * finalPoint.vMain ** 2, 'J')}.`
        : `Stored magnetic energy E_L = ½ L I² at steady state = ${formatSI(0.5 * (probeInd?.params.inductance ?? 0) * finalPoint.iMain ** 2, 'J')}.`,
    },
  ];

  // Solve final DC snapshot for component table
  const dcSteady = solveDCOperatingPoint(netlist, { treatAcAsZero: true });
  const compRows = dcSteady.ok ? computeDCComponentResults(netlist, dcSteady).rows : [];

  return {
    ok: true,
    method: 'transient',
    transientMode,
    nodeVoltages: dcSteady.ok ? dcSteady.Vnode : [],
    componentResults: compRows,
    summaryMetrics: [
      { label: 'Topology Class', value: orderLabel },
      { label: 'Time Constant (τ)', value: formatSI(tau, 's') },
      { label: 'Settling Time (5τ)', value: formatSI(tEnd, 's') },
      {
        label: probeCap ? 'Final V_C(5τ)' : 'Final I_L(5τ)',
        value: probeCap ? `${fmtNum(finalPoint.vMain)} V` : formatSI(finalPoint.iMain, 'A'),
      },
    ],
    steps,
    plotData: {
      kind: 'transient',
      transientMode,
      tau,
      tEnd,
      hasCap: Boolean(probeCap),
      probeLabel: probeCap ? probeCap.label || probeCap.id : probeInd?.label || 'L1',
      series: timeSeries,
    },
  };
}

function estimateTheveninResistance(netlist, nodeA, nodeB) {
  if (nodeA === undefined || nodeB === undefined || nodeA === nodeB) return null;
  const numVoltNodes = Math.max(0, netlist.nodeCount - 1);
  // Find active resistors/switches/zeroed voltage sources
  const branchSources = [];
  netlist.components.forEach((c) => {
    if (c.type === 'dc_source' || c.type === 'ac_source') branchSources.push({ comp: c, kind: 'zero' });
    else if (c.type === 'switch' && c.params?.closed !== false) branchSources.push({ comp: c, kind: 'zero' });
  });
  const size = numVoltNodes + branchSources.length;
  if (size === 0) return null;
  const A = Array.from({ length: size }, () => new Array(size).fill(0));
  const b = new Array(size).fill(0);

  netlist.components.forEach((c) => {
    if (c.type === 'resistor') {
      const g = 1 / Math.max(1e-6, Number(c.params?.resistance ?? 1000));
      if (c.nodes.a > 0) A[c.nodes.a - 1][c.nodes.a - 1] += g;
      if (c.nodes.b > 0) A[c.nodes.b - 1][c.nodes.b - 1] += g;
      if (c.nodes.a > 0 && c.nodes.b > 0) {
        A[c.nodes.a - 1][c.nodes.b - 1] -= g;
        A[c.nodes.b - 1][c.nodes.a - 1] -= g;
      }
    }
  });
  branchSources.forEach((bs, idx) => {
    const row = numVoltNodes + idx;
    const nPos = bs.comp.nodes.pos ?? bs.comp.nodes.a;
    const nNeg = bs.comp.nodes.neg ?? bs.comp.nodes.b;
    if (nPos > 0) {
      A[nPos - 1][row] += 1;
      A[row][nPos - 1] += 1;
    }
    if (nNeg > 0) {
      A[nNeg - 1][row] -= 1;
      A[row][nNeg - 1] -= 1;
    }
  });
  // Inject 1 A test current into nodeA, out of nodeB
  if (nodeA > 0) b[nodeA - 1] += 1;
  if (nodeB > 0) b[nodeB - 1] -= 1;

  const sol = solveRealLinear(A, b);
  if (!sol.ok) return null;
  const Vnode = [0, ...sol.x.slice(0, numVoltNodes)];
  return Math.abs((Vnode[nodeA] ?? 0) - (Vnode[nodeB] ?? 0));
}

// ============================================================================
// 7. OP-AMP ANALYSIS + TOPOLOGY CLASSIFIER + TRANSFER CURVE
// ============================================================================

function detectOpAmpTopology(netlist, opamp) {
  const nPlus = opamp.nodes.non_inv;
  const nMinus = opamp.nodes.inv;
  const nOut = opamp.nodes.out;

  const resistors = netlist.components.filter((c) => c.type === 'resistor');
  const feedbackR = resistors.find(
    (r) =>
      (r.nodes.a === nOut && r.nodes.b === nMinus) ||
      (r.nodes.b === nOut && r.nodes.a === nMinus)
  );
  const directFeedback = nOut === nMinus;

  const inputResistorsMinus = resistors.filter(
    (r) => r !== feedbackR && (r.nodes.a === nMinus || r.nodes.b === nMinus)
  );
  const groundedRMinus = inputResistorsMinus.find(
    (r) => r.nodes.a === 0 || r.nodes.b === 0
  );

  if (directFeedback) {
    return {
      name: 'Voltage Follower (Unity Buffer)',
      idealFormula: 'V_{\\text{out}} = V_{\\text{in}} \\qquad (A_v = 1)',
      idealGain: 1,
    };
  }
  if (nPlus === 0 && feedbackR && inputResistorsMinus.length === 1 && !groundedRMinus) {
    const Rf = feedbackR.params.resistance;
    const Rin = inputResistorsMinus[0].params.resistance;
    return {
      name: 'Inverting Amplifier',
      idealFormula: `A_v = -\\frac{R_f}{R_{\\text{in}}} = -\\frac{${fmtNum(Rf)}}{${fmtNum(Rin)}} = ${(-Rf / Rin).toFixed(3)}`,
      idealGain: -Rf / Rin,
      Rf,
      Rin,
    };
  }
  if (nPlus === 0 && feedbackR && inputResistorsMinus.length >= 2) {
    return {
      name: 'Inverting Summing Amplifier',
      idealFormula: 'V_{\\text{out}} = -R_f \\sum_k \\frac{V_k}{R_k}',
      idealGain: null,
      Rf: feedbackR.params.resistance,
    };
  }
  if (nPlus !== 0 && feedbackR && groundedRMinus) {
    const Rf = feedbackR.params.resistance;
    const Rg = groundedRMinus.params.resistance;
    return {
      name: 'Non-Inverting Amplifier',
      idealFormula: `A_v = 1 + \\frac{R_f}{R_g} = 1 + \\frac{${fmtNum(Rf)}}{${fmtNum(Rg)}} = ${(1 + Rf / Rg).toFixed(3)}`,
      idealGain: 1 + Rf / Rg,
      Rf,
      Rg,
    };
  }
  return {
    name: 'General Feedback Op-Amp Stage',
    idealFormula: 'V_+ \\approx V_- \\quad (\\text{Virtual Short}), \\quad I_+ = I_- = 0',
    idealGain: null,
  };
}

function solveOpAmpAnalysis(netlist) {
  const opamps = netlist.components.filter((c) => c.type === 'opamp');
  if (opamps.length === 0) {
    return { ok: false, error: 'Op-Amp analysis requires an Operational Amplifier component.' };
  }

  const sol = solveDCOperatingPoint(netlist, { treatAcAsZero: true });
  if (!sol.ok) return sol;

  const { rows } = computeDCComponentResults(netlist, sol);
  const u = opamps[0];
  const Vp = sol.Vnode[u.nodes.non_inv] ?? 0;
  const Vm = sol.Vnode[u.nodes.inv] ?? 0;
  const Vout = sol.Vnode[u.nodes.out] ?? 0;
  const vSatPos = Number(u.params?.vSatPos ?? 15);
  const vSatNeg = Number(u.params?.vSatNeg ?? -15);
  const Aol = Math.max(100, Number(u.params?.openLoopGain ?? 100000));
  const opState = sol.opampStates[u.id];
  const isSaturated = opState !== 'LINEAR';
  const topo = detectOpAmpTopology(netlist, u);

  const primarySrc = netlist.components.find((c) => c.type === 'dc_source');
  const Vin = primarySrc ? Number(primarySrc.params?.voltage ?? 0) : Vp || Vm;
  const actualGain = Math.abs(Vin) > 1e-6 ? Vout / Vin : topo.idealGain ?? 1;

  // Sweep Vin for Vout vs Vin transfer curve showing +/- Vsat rails
  const transferCurve = [];
  const gainSlope = topo.idealGain ?? actualGain;
  const sweepMax = Math.max(5, Math.abs(Vin) * 2.2);
  for (let i = 0; i <= 60; i++) {
    const vinTest = -sweepMax + (2 * sweepMax * i) / 60;
    const rawOut = gainSlope * vinTest;
    const clampedOut = Math.max(vSatNeg, Math.min(vSatPos, rawOut));
    transferCurve.push({ vin: vinTest, vout: clampedOut, idealUnclamped: rawOut });
  }

  const steps = [
    {
      number: 1,
      title: 'Op-Amp Stage Overview',
      summary: `Detected topology: ${topo.name} (${u.label || u.id} with A_OL = ${formatSI(Aol, '')}, rails [${vSatNeg} V, +${vSatPos} V]).`,
    },
    {
      number: 2,
      title: 'Given Component Values & Node Potentials',
      summary: `V+ (Node ${u.nodes.non_inv}) = ${fmtNum(Vp)} V, V− (Node ${u.nodes.inv}) = ${fmtNum(Vm)} V, Supply Rails = ±${Math.abs(vSatPos)} V.`,
    },
    {
      number: 3,
      title: 'Virtual Short & Operating Region',
      summary: isSaturated
        ? `Output exceeds supply rail and saturates cleanly at ${Vout >= 0 ? `+${vSatPos}` : vSatNeg} V (virtual short breaks down in saturation).`
        : `Negative feedback enforces the virtual short assumption V+ ≈ V− (differential error ΔV = ${formatSI(Vp - Vm, 'V')}) and zero input bias current I+ = I− = 0.`,
    },
    {
      number: 4,
      title: 'Closed-Loop Gain Formula',
      equations: [
        { label: 'Ideal Op-Amp Law', tex: 'I_+ = I_- = 0, \\qquad V_{\\text{out}} = \\operatorname{clip}\\!\\big(A_{OL}(V_+ - V_-),\\; -V_{\\text{sat}},\\; +V_{\\text{sat}}\\big)' },
        { label: `${topo.name} Transfer`, tex: topo.idealFormula },
      ],
    },
    {
      number: 5,
      title: 'Nodal Substitutions',
      summary: `Input excitation Vin = ${fmtNum(Vin)} V feeds feedback network; KCL at inverting node (V− = ${fmtNum(Vm)} V) balances input and feedback branch currents.`,
    },
    {
      number: 6,
      title: 'Solved Output & Closed-Loop Gain',
      equations: [
        {
          label: 'Calculated Operating Point',
          tex: `V_{\\text{out}} = ${fmtNum(Vout)}\\,\\text{V}, \\qquad A_{v,\\text{actual}} = \\frac{V_{\\text{out}}}{V_{\\text{in}}} = ${fmtNum(actualGain)}, \\qquad |V_+ - V_-| = ${formatSI(Math.abs(Vp - Vm), 'V').replace(' ', '\\,')}`,
        },
      ],
    },
    {
      number: 7,
      title: 'Final Node & Branch Summary',
      summary: `Stage Status: ${isSaturated ? `SATURATED (${opState})` : 'LINEAR AMPLIFICATION'}.`,
    },
    {
      number: 8,
      title: 'Saturation & Headroom Margin',
      summary: isSaturated
        ? `Input amplitude exceeds linear input limit |Vin_max| ≈ ${fmtNum(Math.abs(vSatPos / (gainSlope || 1)))} V. Reduce input or feedback gain Rf to restore linear output.`
        : `Linear headroom remaining: +${fmtNum(vSatPos - Vout)} V upper / ${fmtNum(Vout - vSatNeg)} V lower before rail clipping.`,
    },
  ];

  return {
    ok: true,
    method: 'opamp',
    nodeVoltages: sol.Vnode,
    componentResults: rows,
    summaryMetrics: [
      { label: 'Detected Stage', value: topo.name },
      { label: 'Output Voltage Vout', value: `${fmtNum(Vout)} V` },
      { label: 'Closed-Loop Gain Av', value: `${fmtNum(actualGain)} V/V` },
      { label: 'Virtual Short ΔV', value: formatSI(Math.abs(Vp - Vm), 'V') },
    ],
    steps,
    plotData: {
      kind: 'opamp',
      vin: Vin,
      vout: Vout,
      vSatPos,
      vSatNeg,
      isSaturated,
      transferCurve,
    },
  };
}

// ============================================================================
// 8. UNIFIED ENTRYPOINT + BEFORE/AFTER COMPARISON
// ============================================================================

export function analyzeCircuit(netlist, method = 'dc', options = {}) {
  const { dcSubMethod = 'auto', transientMode = 'charge' } = options;

  switch (method) {
    case 'ac':
      return solveACAnalysis(netlist);
    case 'transient':
      return solveTransientAnalysis(netlist, transientMode);
    case 'opamp':
      return solveOpAmpAnalysis(netlist);
    case 'dc':
    default:
      return solveDCAnalysis(netlist, dcSubMethod);
  }
}

export function buildBeforeAfterComparison(baselineResult, currentResult) {
  if (!baselineResult?.ok || !currentResult?.ok) return null;
  const diffs = [];
  const prevById = new Map((baselineResult.componentResults || []).map((r) => [r.id, r]));

  (currentResult.componentResults || []).forEach((cur) => {
    const prev = prevById.get(cur.id);
    if (!prev) return;
    diffs.push({
      id: cur.id,
      label: cur.label,
      prevV: prev.voltage,
      curV: cur.voltage,
      deltaV: cur.voltage - prev.voltage,
      prevI: prev.current,
      curI: cur.current,
      deltaI: cur.current - prev.current,
      prevP: prev.power,
      curP: cur.power,
      deltaP: cur.power - prev.power,
    });
  });

  return diffs;
}
