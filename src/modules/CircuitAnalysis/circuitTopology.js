/**
 * Electrical Netlist Extraction, Topology Validation, Capability Detection,
 * Fundamental Loop Finding, and Series/Parallel Reduction Tree Builder.
 */

import { getComponentPinsWorld, snapToGrid } from './circuitTypes.js';

function pointOnOrthoSegment(px, py, x1, y1, x2, y2) {
  const tol = 2;
  if (Math.abs(x1 - x2) <= tol && Math.abs(px - x1) <= tol) {
    return py >= Math.min(y1, y2) - tol && py <= Math.max(y1, y2) + tol;
  }
  if (Math.abs(y1 - y2) <= tol && Math.abs(py - y1) <= tol) {
    return px >= Math.min(x1, x2) - tol && px <= Math.max(x1, x2) + tol;
  }
  // Diagonal segment projection check
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return Math.hypot(px - x1, py - y1) <= tol;
  const t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (t < -0.001 || t > 1.001) return false;
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY) <= tol;
}

class UnionFind {
  constructor() {
    this.parent = new Map();
  }
  add(k) {
    if (!this.parent.has(k)) this.parent.set(k, k);
  }
  find(k) {
    this.add(k);
    let p = this.parent.get(k);
    if (p !== k) {
      p = this.find(p);
      this.parent.set(k, p);
    }
    return p;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(rb, ra);
  }
}

export function coordKey(x, y) {
  return `${snapToGrid(x)},${snapToGrid(y)}`;
}

/**
 * Extracts electrical nodes, pins-per-node, junction dots, and circuit diagnostics.
 */
export function extractNetlist(components = [], wires = []) {
  const uf = new UnionFind();
  const allPoints = new Set();

  // Register wire endpoints & union each wire
  wires.forEach((w) => {
    const k1 = coordKey(w.x1, w.y1);
    const k2 = coordKey(w.x2, w.y2);
    allPoints.add(k1);
    allPoints.add(k2);
    uf.union(k1, k2);
  });

  // Register component terminal points
  const pinMap = new Map(); // compId -> { [pinId]: { ...pin, coordKey } }
  const pointDegree = new Map(); // coordKey -> count of terminals/wire endpoints touching

  const incDeg = (k) => pointDegree.set(k, (pointDegree.get(k) || 0) + 1);

  wires.forEach((w) => {
    incDeg(coordKey(w.x1, w.y1));
    incDeg(coordKey(w.x2, w.y2));
  });

  components.forEach((comp) => {
    const pins = getComponentPinsWorld(comp);
    const byId = {};
    pins.forEach((pin) => {
      const k = coordKey(pin.x, pin.y);
      allPoints.add(k);
      uf.add(k);
      incDeg(k);
      byId[pin.id] = { ...pin, coordKey: k };
    });
    pinMap.set(comp.id, byId);
  });

  // Support T-junctions: if any registered point lies on a wire segment, union them
  allPoints.forEach((ptKey) => {
    const [px, py] = ptKey.split(',').map(Number);
    wires.forEach((w) => {
      if (pointOnOrthoSegment(px, py, w.x1, w.y1, w.x2, w.y2)) {
        const k1 = coordKey(w.x1, w.y1);
        uf.union(ptKey, k1);
        if (ptKey !== k1 && ptKey !== coordKey(w.x2, w.y2)) {
          pointDegree.set(ptKey, (pointDegree.get(ptKey) || 0) + 2);
        }
      }
    });
  });

  // Identify ground roots
  const groundRoots = new Set();
  components
    .filter((c) => c.type === 'ground')
    .forEach((g) => {
      const gPin = pinMap.get(g.id)?.gnd;
      if (gPin) groundRoots.add(uf.find(gPin.coordKey));
    });

  // Build canonical node IDs: 0 for ground, 1..N-1 for others sorted stably by coordinate
  const rootToNode = new Map();
  const orderedRoots = Array.from(new Set(Array.from(allPoints).map((k) => uf.find(k)))).sort();
  let nextNodeId = 1;
  orderedRoots.forEach((root) => {
    if (groundRoots.has(root)) {
      rootToNode.set(root, 0);
    }
  });
  orderedRoots.forEach((root) => {
    if (!rootToNode.has(root)) {
      rootToNode.set(root, nextNodeId++);
    }
  });

  const nodeCoords = new Map(); // nodeId -> array of { x, y }
  allPoints.forEach((k) => {
    const nid = rootToNode.get(uf.find(k));
    const [x, y] = k.split(',').map(Number);
    if (!nodeCoords.has(nid)) nodeCoords.set(nid, []);
    nodeCoords.get(nid).push({ x, y });
  });

  const compNodes = components.map((comp) => {
    const pins = pinMap.get(comp.id) || {};
    const nodeIds = {};
    Object.entries(pins).forEach(([pid, pin]) => {
      nodeIds[pid] = rootToNode.get(uf.find(pin.coordKey));
    });
    return {
      ...comp,
      pins,
      nodes: nodeIds,
    };
  });

  // Junction dots (where 3+ endpoints/T-junctions touch)
  const junctions = [];
  pointDegree.forEach((deg, k) => {
    if (deg >= 3) {
      const [x, y] = k.split(',').map(Number);
      junctions.push({ x, y, nodeId: rootToNode.get(uf.find(k)) });
    }
  });

  const nodeCount = nextNodeId; // includes 0 if present, or 1..N-1
  const hasGround = groundRoots.size > 0;

  return {
    components: compNodes,
    wires,
    nodeCount,
    hasGround,
    nodeCoords,
    junctions,
    pinDegreeMap: pointDegree,
  };
}

/**
 * Validates topology and classifies which analysis modes are valid for the constructed circuit.
 */
export function evaluateCircuitCapabilities(netlist) {
  const { components, hasGround } = netlist;
  const nonGround = components.filter((c) => c.type !== 'ground');

  const errors = [];
  const warnings = [];

  if (nonGround.length === 0) {
    errors.push('Canvas has no electrical components yet. Drag components from the library onto the grid and connect them with wires.');
    return {
      isEmpty: true,
      hasGround,
      errors,
      warnings,
      availableMethods: {
        dc: { enabled: false, reason: 'Add components and Ground to run DC analysis.' },
        ac: { enabled: false, reason: 'Add an AC Voltage Source to run AC phasor analysis.' },
        transient: { enabled: false, reason: 'Add a Capacitor or Inductor to run Transient analysis.' },
        opamp: { enabled: false, reason: 'Add an Op-Amp component to run Op-Amp analysis.' },
      },
      recommendedMethod: 'dc',
    };
  }

  // Check pin connectivity per node (count active pins per node)
  const nodePinCounts = new Map();
  components.forEach((c) => {
    if (c.type === 'switch' && c.params?.closed === false) return;
    Object.values(c.nodes).forEach((nid) => {
      nodePinCounts.set(nid, (nodePinCounts.get(nid) || 0) + 1);
    });
  });

  const danglingNodes = [];
  nonGround.forEach((c) => {
    if (c.type === 'switch' && c.params?.closed === false) return;
    Object.entries(c.nodes).forEach(([pid, nid]) => {
      if ((nodePinCounts.get(nid) || 0) < 2) {
        danglingNodes.push(`${c.label || c.id} (${pid})`);
      }
    });
  });

  if (!hasGround) {
    errors.push('Missing Ground (GND) reference. Connect a Ground symbol to your reference node (typically the negative source terminal).');
  }

  if (danglingNodes.length > 0) {
    warnings.push(
      `Open / unconnected terminal${danglingNodes.length > 1 ? 's' : ''}: ${danglingNodes.slice(0, 4).join(', ')}${
        danglingNodes.length > 4 ? '…' : ''
      }.`
    );
  }

  // Check shorted ideal voltage sources (same node on both pins)
  const voltageSources = nonGround.filter((c) => c.type === 'dc_source' || c.type === 'ac_source');
  voltageSources.forEach((vs) => {
    if (vs.nodes.pos === vs.nodes.neg) {
      errors.push(`Ideal voltage source ${vs.label || vs.id} has both terminals connected to the same node (dead short circuit).`);
    }
  });

  const hasDcSource = nonGround.some((c) => c.type === 'dc_source' || c.type === 'current_source');
  const hasAcSource = nonGround.some((c) => c.type === 'ac_source');
  const hasCap = nonGround.some((c) => c.type === 'capacitor');
  const hasInd = nonGround.some((c) => c.type === 'inductor');
  const hasOpAmp = nonGround.some((c) => c.type === 'opamp');
  const hasBjt = nonGround.some((c) => c.type === 'npn_bjt');
  const hasDiode = nonGround.some((c) => c.type === 'diode');
  const hasClosedLoop = errors.length === 0 && danglingNodes.length < nonGround.length * 2;

  const dcEnabled = errors.length === 0 && (hasDcSource || hasOpAmp || !hasAcSource) && hasClosedLoop;
  const acEnabled = errors.length === 0 && hasAcSource && hasClosedLoop;
  const transientEnabled = errors.length === 0 && (hasCap || hasInd) && (hasDcSource || hasAcSource || hasCap || hasInd) && hasClosedLoop;
  const opampEnabled = errors.length === 0 && hasOpAmp && hasClosedLoop;

  const availableMethods = {
    dc: {
      enabled: dcEnabled,
      reason: !hasGround
        ? 'Requires Ground (GND) reference'
        : errors[0] || (!dcEnabled ? 'Connect a closed DC circuit' : 'Ohm’s Law, KCL/KVL, Node Voltage, Mesh & Req'),
    },
    ac: {
      enabled: acEnabled,
      reason: !hasAcSource
        ? 'Requires an AC Voltage Source in the circuit'
        : !hasGround
        ? 'Requires Ground (GND) reference'
        : errors[0] || 'Phasor impedance, frequency sweep & phase analysis',
    },
    transient: {
      enabled: transientEnabled,
      reason: !(hasCap || hasInd)
        ? 'Requires at least one Capacitor (C) or Inductor (L)'
        : !hasGround
        ? 'Requires Ground (GND) reference'
        : errors[0] || 'Time-domain V(t) & I(t) charging / discharging response',
    },
    opamp: {
      enabled: opampEnabled,
      reason: !hasOpAmp
        ? 'Requires an Operational Amplifier (Op-Amp)'
        : !hasGround
        ? 'Requires Ground (GND) reference'
        : errors[0] || 'Virtual short, closed-loop gain Av & ±Vsat check',
    },
  };

  let recommendedMethod = 'dc';
  if (opampEnabled) recommendedMethod = 'opamp';
  else if (acEnabled && !hasDcSource) recommendedMethod = 'ac';
  else if (transientEnabled && !hasAcSource && !hasBjt && !hasDiode) recommendedMethod = 'transient';
  else if (dcEnabled) recommendedMethod = 'dc';

  return {
    isEmpty: false,
    hasGround,
    hasDcSource,
    hasAcSource,
    hasCap,
    hasInd,
    hasOpAmp,
    hasBjt,
    hasDiode,
    danglingNodes,
    errors,
    warnings,
    availableMethods,
    recommendedMethod,
  };
}

/**
 * Recursively detects Series and Parallel resistor reductions between node A and node B
 * for pedagogical Equivalent Resistance (Req) explanation.
 */
export function buildResistorReductionTree(resistors, sourceNodePos, sourceNodeNeg) {
  if (!resistors || resistors.length === 0 || sourceNodePos === undefined || sourceNodeNeg === undefined) {
    return null;
  }

  let items = resistors.map((r) => ({
    id: r.label || r.id,
    n1: r.nodes.a,
    n2: r.nodes.b,
    R: Math.max(1e-6, Number(r.params?.resistance ?? 1000)),
  }));

  const steps = [];
  let eqCounter = 1;
  let changed = true;
  let guard = 0;

  while (changed && guard < 30 && items.length > 1) {
    changed = false;
    guard++;

    // 1. Parallel reduction: any two resistors sharing the same unordered pair {n1, n2}
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const A = items[i];
        const B = items[j];
        const samePair =
          (A.n1 === B.n1 && A.n2 === B.n2) || (A.n1 === B.n2 && A.n2 === B.n1);
        if (samePair) {
          const Req = (A.R * B.R) / (A.R + B.R);
          const name = `R_{p${eqCounter++}}`;
          steps.push({
            kind: 'parallel',
            label: name,
            inputs: [A, B],
            Req,
            tex: `${name} = ${A.id} \\parallel ${B.id} = \\frac{${A.R.toPrecision(4)} \\cdot ${B.R.toPrecision(4)}}{${A.R.toPrecision(4)} + ${B.R.toPrecision(4)}} = ${Req.toFixed(2)}\\,\\Omega`,
          });
          items.splice(j, 1);
          items[i] = { id: name, n1: A.n1, n2: A.n2, R: Req };
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
    if (changed) continue;

    // 2. Series reduction: internal node (not sourceNodePos, not sourceNodeNeg) with degree === 2 in resistor graph
    const degMap = new Map();
    items.forEach((it) => {
      if (it.n1 !== it.n2) {
        degMap.set(it.n1, [...(degMap.get(it.n1) || []), it]);
        degMap.set(it.n2, [...(degMap.get(it.n2) || []), it]);
      }
    });

    for (const [nid, adj] of degMap.entries()) {
      if (nid !== sourceNodePos && nid !== sourceNodeNeg && adj.length === 2) {
        const [A, B] = adj;
        if (A === B) continue;
        const otherA = A.n1 === nid ? A.n2 : A.n1;
        const otherB = B.n1 === nid ? B.n2 : B.n1;
        const Req = A.R + B.R;
        const name = `R_{s${eqCounter++}}`;
        steps.push({
          kind: 'series',
          label: name,
          inputs: [A, B],
          Req,
          tex: `${name} = ${A.id} + ${B.id} = ${A.R.toFixed(2)} + ${B.R.toFixed(2)} = ${Req.toFixed(2)}\\,\\Omega`,
        });
        items = items.filter((x) => x !== A && x !== B);
        items.push({ id: name, n1: otherA, n2: otherB, R: Req });
        changed = true;
        break;
      }
    }
  }

  const finalMatched = items.filter(
    (it) =>
      (it.n1 === sourceNodePos && it.n2 === sourceNodeNeg) ||
      (it.n1 === sourceNodeNeg && it.n2 === sourceNodePos)
  );

  if (items.length === 1 && finalMatched.length === 1) {
    return { exact: true, Req: items[0].R, steps };
  }
  return { exact: false, Req: null, steps };
}

/**
 * Finds fundamental independent loops via DFS spanning tree on active two-terminal branches.
 */
export function findFundamentalLoops(twoTermBranches) {
  if (!twoTermBranches || twoTermBranches.length === 0) return [];
  const adj = new Map();
  twoTermBranches.forEach((br, idx) => {
    if (br.n1 === br.n2) return;
    if (!adj.has(br.n1)) adj.set(br.n1, []);
    if (!adj.has(br.n2)) adj.set(br.n2, []);
    adj.get(br.n1).push({ to: br.n2, idx, dir: 1 });
    adj.get(br.n2).push({ to: br.n1, idx, dir: -1 });
  });

  const visited = new Set();
  const inTree = new Set();
  const parentEdge = new Map();

  const dfs = (u) => {
    visited.add(u);
    for (const edge of adj.get(u) || []) {
      if (!visited.has(edge.to)) {
        inTree.add(edge.idx);
        parentEdge.set(edge.to, { from: u, idx: edge.idx, dir: edge.dir });
        dfs(edge.to);
      }
    }
  };

  for (const node of adj.keys()) {
    if (!visited.has(node)) {
      parentEdge.set(node, null);
      dfs(node);
    }
  }

  // Every non-tree chord defines one fundamental cycle
  const loops = [];
  twoTermBranches.forEach((br, idx) => {
    if (inTree.has(idx) || br.n1 === br.n2) return;
    // Find path in tree from br.n2 back to br.n1
    const pathToRoot = (start) => {
      const chain = [];
      let cur = start;
      while (cur !== undefined && parentEdge.get(cur)) {
        const pe = parentEdge.get(cur);
        chain.push({ node: cur, from: pe.from, idx: pe.idx, dir: pe.dir });
        cur = pe.from;
      }
      return chain;
    };
    const c1 = pathToRoot(br.n1);
    const c2 = pathToRoot(br.n2);
    const anc1 = new Set([br.n1, ...c1.map((x) => x.from)]);
    let lca = br.n2;
    for (const step of c2) {
      if (anc1.has(lca)) break;
      lca = step.from;
    }
    if (!anc1.has(lca)) return;

    const cycleEdges = [{ branch: br, sign: 1 }];
    for (const step of c2) {
      if (step.node === lca) break;
      cycleEdges.push({ branch: twoTermBranches[step.idx], sign: step.dir });
    }
    const downEdges = [];
    for (const step of c1) {
      if (step.node === lca) break;
      downEdges.push({ branch: twoTermBranches[step.idx], sign: -step.dir });
    }
    downEdges.reverse().forEach((e) => cycleEdges.push(e));
    loops.push(cycleEdges);
  });

  return loops;
}
